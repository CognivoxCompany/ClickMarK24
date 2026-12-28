import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/cart_bar.dart';
import '../widgets/common.dart';

enum _Sort { relevance, priceLow, priceHigh, name }

/// C6 Product list for one category: search in category, sort, grid/list view.
class CategoryProductsScreen extends StatefulWidget {
  final String categoryId;
  const CategoryProductsScreen({super.key, required this.categoryId});

  @override
  State<CategoryProductsScreen> createState() => _CategoryProductsScreenState();
}

class _CategoryProductsScreenState extends State<CategoryProductsScreen> {
  String _query = '';
  _Sort _sort = _Sort.relevance;
  bool _grid = true;
  bool _inStockOnly = false;

  List<Product> _filtered(AppState app) {
    final q = _query.trim().toLowerCase();
    final list = app.productsIn(widget.categoryId).where((p) {
      if (_inStockOnly && !p.available) return false;
      return q.isEmpty || p.name.toLowerCase().contains(q) || p.description.toLowerCase().contains(q);
    }).toList();
    switch (_sort) {
      case _Sort.priceLow:
        list.sort((a, b) => a.lowestPrice.compareTo(b.lowestPrice));
      case _Sort.priceHigh:
        list.sort((a, b) => b.lowestPrice.compareTo(a.lowestPrice));
      case _Sort.name:
        list.sort((a, b) => a.name.compareTo(b.name));
      case _Sort.relevance:
        break;
    }
    return list;
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final cat = app.categoryById(widget.categoryId);
    final items = _filtered(app);
    if (cat == null) {
      return const Scaffold(
        body: EmptyView(icon: Icons.search_off, title: 'Category not found'),
      );
    }

    return Scaffold(
      floatingActionButton: const FloatingCartBar(bottom: 0),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
      body: CustomScrollView(
        slivers: [
          SliverToBoxAdapter(child: _CategoryHeader(category: cat)),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
              child: Row(
                children: [
                  Expanded(
                    child: SearchField(hint: 'Search in ${cat.name}...', onChanged: (v) => setState(() => _query = v)),
                  ),
                  const SizedBox(width: 8),
                  PopupMenuButton<_Sort>(
                    initialValue: _sort,
                    onSelected: (s) => setState(() => _sort = s),
                    itemBuilder: (_) => const [
                      PopupMenuItem(value: _Sort.relevance, child: Text('Relevance')),
                      PopupMenuItem(value: _Sort.priceLow, child: Text('Price: Low to High')),
                      PopupMenuItem(value: _Sort.priceHigh, child: Text('Price: High to Low')),
                      PopupMenuItem(value: _Sort.name, child: Text('Name (A–Z)')),
                    ],
                    child: const _ToolButton(icon: Icons.swap_vert, label: 'Sort'),
                  ),
                  const SizedBox(width: 8),
                  InkWell(
                    onTap: () => setState(() => _inStockOnly = !_inStockOnly),
                    borderRadius: BorderRadius.circular(16),
                    child: _ToolButton(icon: Icons.filter_alt_outlined, label: 'In stock', active: _inStockOnly),
                  ),
                ],
              ),
            ),
          ),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
              child: Row(
                children: [
                  Expanded(
                    child: Text('${items.length} Products', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  ),
                  Container(
                    padding: const EdgeInsets.all(3),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: Brand.border),
                    ),
                    child: Row(
                      children: [
                        _ViewToggle(icon: Icons.grid_view_rounded, selected: _grid, onTap: () => setState(() => _grid = true)),
                        _ViewToggle(icon: Icons.view_list_rounded, selected: !_grid, onTap: () => setState(() => _grid = false)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (items.isEmpty)
            const SliverFillRemaining(
              hasScrollBody: false,
              child: EmptyView(icon: Icons.search_off, title: 'No products found', text: 'Try a different search or filter.'),
            )
          else if (_grid)
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 96),
              sliver: SliverGrid.builder(
                gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 240,
                  mainAxisExtent: 300,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                ),
                itemCount: items.length,
                itemBuilder: (_, i) => FadeSlideIn(
                  key: ValueKey('g${items[i].id}'),
                  delay: FadeSlideIn.stagger(i),
                  child: ProductCard(product: items[i]),
                ),
              ),
            )
          else
            SliverPadding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 96),
              sliver: SliverList.separated(
                itemCount: items.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (_, i) => FadeSlideIn(
                  key: ValueKey('l${items[i].id}'),
                  delay: FadeSlideIn.stagger(i),
                  child: ProductListTile(product: items[i]),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _CategoryHeader extends StatelessWidget {
  final Category category;
  const _CategoryHeader({required this.category});

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Positioned.fill(
          child: ClipRRect(
            borderRadius: const BorderRadius.vertical(bottom: Radius.circular(26)),
            child: Stack(
              fit: StackFit.expand,
              children: [
                const ColoredBox(color: Brand.brown),
                if (category.image != null)
                  Align(
                    alignment: Alignment.bottomRight,
                    child: FractionallySizedBox(
                      widthFactor: 0.55,
                      heightFactor: 0.62,
                      child: ShaderMask(
                        shaderCallback: (r) =>
                            const LinearGradient(colors: [Colors.transparent, Colors.black], stops: [0, 0.5]).createShader(r),
                        blendMode: BlendMode.dstIn,
                        child: appImage(category.image!),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        BrandHeader(
          color: Colors.transparent,
          bottom: Padding(
            padding: const EdgeInsets.only(top: 6, bottom: 8),
            child: Row(
              children: [
                Container(
                  width: 76,
                  height: 76,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: Brand.peach, borderRadius: BorderRadius.circular(20)),
                  child: Text(category.emoji, style: const TextStyle(fontSize: 40)),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        category.name,
                        style: const TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.w900),
                      ),
                      Text(category.description, style: const TextStyle(color: Colors.white, fontSize: 14)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _ToolButton extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool active;
  const _ToolButton({required this.icon, required this.label, this.active = false});

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 54,
      padding: const EdgeInsets.symmetric(horizontal: 12),
      decoration: BoxDecoration(
        color: active ? Brand.peach : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: active ? Brand.orange : Brand.border),
      ),
      child: Row(
        children: [
          Icon(icon, size: 22, color: Brand.text),
          const SizedBox(width: 4),
          Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}

class _ViewToggle extends StatelessWidget {
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;
  const _ViewToggle({required this.icon, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(11),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
        decoration: BoxDecoration(gradient: selected ? Brand.orangeGradient : null, borderRadius: BorderRadius.circular(11)),
        child: Icon(icon, color: selected ? Colors.white : Brand.text),
      ),
    );
  }
}
