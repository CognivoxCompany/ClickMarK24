import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'product_form_screen.dart';

/// The vendor's products: search, show / hide, in stock / out of stock, add and edit.
class ProductsTab extends StatefulWidget {
  final VoidCallback onChanged;
  const ProductsTab({super.key, required this.onChanged});
  @override
  State<ProductsTab> createState() => _ProductsTabState();
}

class _ProductsTabState extends State<ProductsTab> {
  List<Product>? _products;
  Object? _error;
  String _query = '';
  final _busy = <String>{};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await Api.instance.products();
      if (mounted) setState(() => (_products = list, _error = null));
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _open([Product? p]) async {
    final saved = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => ProductFormScreen(product: p)));
    if (saved == true) widget.onChanged();
  }

  Future<void> _toggle(Product p, Future<Product> Function() call) async {
    setState(() => _busy.add(p.id));
    try {
      final updated = await call();
      if (mounted) setState(() => _products = [for (final x in _products!) x.id == p.id ? updated : x]);
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _busy.remove(p.id));
    }
  }

  /// Asks for the number of pieces. Empty stops counting.
  Future<void> _editStock(Product p) async {
    final text = TextEditingController(text: p.stock?.toString() ?? '');
    final typed = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Stock of ${p.name}'),
        content: TextField(
          controller: text,
          autofocus: true,
          keyboardType: TextInputType.number,
          maxLength: 4,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          decoration: const InputDecoration(labelText: 'Pieces left', helperText: "0 = out of stock. Empty = don't count.", counterText: ''),
          onSubmitted: (v) => Navigator.pop(ctx, v),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, text.text), child: const Text('Save')),
        ],
      ),
    );
    if (typed == null || !mounted) return;
    await _toggle(p, () => Api.instance.setProductStock(p.id, int.tryParse(typed.trim())));
  }

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final list = _products?.where((p) => q.isEmpty || p.name.toLowerCase().contains(q)).toList();
    return Scaffold(
      appBar: AppBar(title: const Text('My products')),
      floatingActionButton: FloatingActionButton(
        heroTag: null,
        onPressed: () => _open(),
        backgroundColor: Brand.orangeDark,
        foregroundColor: Colors.white,
        tooltip: 'Add product',
        child: const Icon(Icons.add),
      ),
      body: _error != null && _products == null
          ? MessageView(icon: Icons.wifi_off, title: 'Could not load products', text: '$_error', buttonLabel: 'Try again', onButton: _load)
          : list == null
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 96),
                children: [
                  TextField(
                    decoration: const InputDecoration(hintText: 'Search my products', prefixIcon: Icon(Icons.search)),
                    onChanged: (v) => setState(() => _query = v),
                  ),
                  const SizedBox(height: 12),
                  if (_products!.isEmpty)
                    MessageView(
                      icon: Icons.inventory_2_outlined,
                      title: 'No products yet',
                      text: 'Add the items you sell. Customers see them in the Click Mart 24 app.',
                      buttonLabel: 'Add product',
                      onButton: () => _open(),
                    )
                  else if (list.isEmpty)
                    const Padding(padding: EdgeInsets.all(24), child: Text('No product matches your search.', textAlign: TextAlign.center))
                  else
                    for (final p in list) ...[_tile(p), const SizedBox(height: 10)],
                ],
              ),
            ),
    );
  }

  Widget _tile(Product p) {
    final busy = _busy.contains(p.id);
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => _open(p),
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Column(
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Opacity(opacity: p.active ? 1 : 0.5, child: ProductImage(p.image, size: 68)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(p.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                        const SizedBox(height: 2),
                        Row(
                          children: [
                            Text(rupees(p.price), style: const TextStyle(fontWeight: FontWeight.w700, color: Brand.orangeDark)),
                            if (p.mrp != null && p.mrp! > p.price) ...[
                              const SizedBox(width: 6),
                              Text(
                                rupees(p.mrp!),
                                style: const TextStyle(color: Brand.muted, decoration: TextDecoration.lineThrough, fontSize: 13),
                              ),
                            ],
                          ],
                        ),
                        if (p.sizes.isNotEmpty)
                          Text('Sizes: ${p.sizes.map((s) => s.name).join(', ')}', style: const TextStyle(color: Brand.muted, fontSize: 13)),
                        const SizedBox(height: 4),
                        Wrap(
                          spacing: 6,
                          runSpacing: 4,
                          children: [
                            if (p.disabledByAdmin)
                              _tag('Switched off by Click Mart 24', Brand.redLight, Brand.red)
                            else if (!p.active)
                              _tag('Hidden', Brand.creamDeep, Brand.muted),
                            if (!p.available) _tag('Out of stock', Brand.redLight, Brand.red),
                            if (p.ratingCount > 0) _tag('★ ${p.rating} (${p.ratingCount})', Brand.peach, Brand.brownMid),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const Icon(Icons.chevron_right, color: Brand.muted),
                ],
              ),
              const Divider(height: 18),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  onPressed: busy ? null : () => _editStock(p),
                  icon: const Icon(Icons.edit_outlined, size: 18),
                  label: Text(p.stock == null ? 'Stock not counted' : '${p.stock} left'),
                ),
              ),
              Row(
                children: [
                  Expanded(
                    child: _switch('Shown to customers', p.active, busy || (p.disabledByAdmin && !p.active)
                        ? null
                        : (v) => _toggle(p, () => Api.instance.setProductActive(p.id, v))),
                  ),
                  Expanded(
                    child: _switch('In stock', p.available, busy ? null : (v) => _toggle(p, () => Api.instance.setProductAvailable(p.id, v))),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _tag(String text, Color bg, Color fg) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
    decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
    child: Text(text, style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w700)),
  );

  Widget _switch(String label, bool value, ValueChanged<bool>? onChanged) => Row(
    children: [
      Transform.scale(scale: 0.85, child: Switch(value: value, onChanged: onChanged)),
      Flexible(child: Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600))),
    ],
  );
}
