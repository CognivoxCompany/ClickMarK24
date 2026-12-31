import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/extras.dart';
import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'animations.dart';
import 'common.dart';

/// Horizontal row of "Pick any 3 for ₹99" cards (Home).
class ComboRail extends StatelessWidget {
  final List<ComboOffer> combos;
  const ComboRail({super.key, required this.combos});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 196,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        scrollDirection: Axis.horizontal,
        itemCount: combos.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (_, i) => SizedBox(width: 250, child: _ComboCard(combo: combos[i])),
      ),
    );
  }
}

class _ComboCard extends StatelessWidget {
  final ComboOffer combo;
  const _ComboCard({required this.combo});

  @override
  Widget build(BuildContext context) {
    final products = context.watch<AppState>().comboProducts(combo);
    return PressScale(
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => showComboSheet(context, combo),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: SizedBox(
                  width: double.infinity,
                  child: combo.image != null
                      ? appImage(combo.image!)
                      : Row(
                          children: [
                            for (final p in products.take(3)) Expanded(child: ProductImage(product: p, height: double.infinity, radius: 0)),
                          ],
                        ),
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            combo.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                          ),
                          Text(
                            'Pick any ${combo.pickCount} for ${rupees(combo.price)}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(color: Brand.orangeDark, fontWeight: FontWeight.w700),
                          ),
                        ],
                      ),
                    ),
                    const Icon(Icons.add_circle, color: Brand.orange, size: 30),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Bottom sheet to choose the products of a combo and put it in the cart.
void showComboSheet(BuildContext context, ComboOffer combo) {
  HapticFeedback.lightImpact();
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
    builder: (_) => ComboSheet(combo: combo, page: context),
  );
}

class ComboSheet extends StatefulWidget {
  final ComboOffer combo;
  final BuildContext page; // the screen under the sheet
  const ComboSheet({super.key, required this.combo, required this.page});

  @override
  State<ComboSheet> createState() => _ComboSheetState();
}

class _ComboSheetState extends State<ComboSheet> {
  /// Chosen product → chosen size (null: no sizes, or not chosen yet).
  final Map<String, String?> _picked = {};

  void _toggle(Product p) => setState(() {
    if (_picked.containsKey(p.id)) {
      _picked.remove(p.id);
    } else if (_picked.length < widget.combo.pickCount) {
      final open = p.sizes.where((s) => s.available).toList();
      _picked[p.id] = open.length == 1 ? open.first.name : null;
    }
  });

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final c = widget.combo;
    final products = app.comboProducts(c).where((p) => p.available).toList();
    final left = c.pickCount - _picked.length;
    final needsSize = _picked.entries.where((e) => e.value == null && (app.productById(e.key)?.hasSizes ?? false)).firstOrNull;

    void add() {
      app.addCombo(
        CartCombo(comboId: c.id, title: c.title, price: c.price, picks: [for (final e in _picked.entries) ComboPick(e.key, e.value)]),
      );
      Navigator.pop(context);
      showToast(widget.page, '${c.title} added to cart');
    }

    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.85),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(c.title, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                        Text(
                          'Pick any ${c.pickCount} for ${rupees(c.price)}${c.endDate.isEmpty ? '' : ' · till ${niceDay(c.endDate)}'}',
                          style: const TextStyle(color: Brand.orangeDark, fontWeight: FontWeight.w700),
                        ),
                      ],
                    ),
                  ),
                  IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close), tooltip: 'Close'),
                ],
              ),
              const SizedBox(height: 6),
              Flexible(
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: products.length,
                  separatorBuilder: (_, _) => const Divider(height: 1, color: Color(0xFFF3E8DC)),
                  itemBuilder: (_, i) {
                    final p = products[i];
                    final on = _picked.containsKey(p.id);
                    final full = app.roomFor(p.id) == 0; // the rest of the stock is in the cart already
                    final enabled = on || (left > 0 && !full);
                    return Opacity(
                      opacity: enabled ? 1 : 0.45,
                      child: InkWell(
                        onTap: enabled ? () => _toggle(p) : null,
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  ProductImage(product: p, width: 54, height: 54, radius: 10),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(p.name, style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700)),
                                        Text(
                                          full && !on ? 'No more in stock' : 'Usually ${rupees(p.lowestPrice)}',
                                          style: const TextStyle(color: Brand.muted, fontSize: 13),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Icon(
                                    on ? Icons.check_circle : Icons.radio_button_off,
                                    color: on ? Brand.green : Brand.muted,
                                    size: 28,
                                    semanticLabel: on ? 'Chosen' : 'Not chosen',
                                  ),
                                ],
                              ),
                              if (on && p.hasSizes)
                                Padding(
                                  padding: const EdgeInsets.only(left: 66, top: 6),
                                  child: Wrap(
                                    spacing: 8,
                                    children: [
                                      for (final s in p.sizes)
                                        ChoiceChip(
                                          label: Text(s.name),
                                          selected: _picked[p.id] == s.name,
                                          selectedColor: Brand.peach,
                                          onSelected: s.available ? (_) => setState(() => _picked[p.id] = s.name) : null,
                                        ),
                                    ],
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: 10),
              GradientButton(
                label: left > 0
                    ? 'Pick $left more'
                    : needsSize != null
                    ? 'Choose a size'
                    : 'Add to Cart  ·  ${rupees(c.price)}',
                icon: Icons.shopping_cart_outlined,
                height: 50,
                onPressed: left > 0 || needsSize != null ? null : add,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A combo in the cart: its products, quantity and price.
class ComboCartCard extends StatelessWidget {
  final ComboLine line;
  const ComboCartCard({super.key, required this.line});

  @override
  Widget build(BuildContext context) {
    final app = context.read<AppState>();
    final over = line.items.where((l) => app.overStock(l.product.id)).firstOrNull;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.redeem_outlined, color: Brand.orangeDark),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(line.title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                ),
                IconButton(
                  onPressed: () => app.setComboQty(line.key, 0),
                  icon: const Icon(Icons.delete_outline, color: Brand.brownMid),
                  tooltip: 'Remove ${line.title}',
                ),
              ],
            ),
            for (final l in line.items)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  children: [
                    ProductImage(product: l.product, width: 38, height: 38, radius: 8),
                    const SizedBox(width: 10),
                    Expanded(child: Text(l.name, style: const TextStyle(fontWeight: FontWeight.w600))),
                    if (!l.available) const Text('Out of stock', style: TextStyle(color: Brand.red, fontWeight: FontWeight.w600)),
                  ],
                ),
              ),
            if (!line.available)
              const Padding(
                padding: EdgeInsets.only(bottom: 6),
                child: Text('This combo is not available any more. Please remove it.', style: TextStyle(color: Brand.red)),
              )
            else if (over != null)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Text('Only ${over.product.stock} ${over.product.name} left', style: const TextStyle(color: Brand.red)),
              ),
            Row(
              children: [
                QtyBox(qty: line.qty, min: 0, max: app.comboMax(line.entry), onChanged: (v) => app.setComboQty(line.key, v)),
                const Spacer(),
                AnimatedAmount(line.total, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
