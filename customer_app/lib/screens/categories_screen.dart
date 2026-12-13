import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/cart_bar.dart';
import '../widgets/common.dart';
import 'category_products_screen.dart';
import 'home_screen.dart';
import 'search_screen.dart';

/// Soft background + accent colour for each category card (cycles when there are more categories).
const _palette = [
  (bg: Color(0xFFFFF1E0), accent: Color(0xFFC25A10)), // chai: orange
  (bg: Color(0xFFEAF6EC), accent: Color(0xFF2E7D32)), // tea: green
  (bg: Color(0xFFF3EAE3), accent: Color(0xFF6D3B1F)), // coffee: brown
  (bg: Color(0xFFFFF7D6), accent: Color(0xFFB7791F)), // snacks: yellow
  (bg: Color(0xFFFDEBEC), accent: Color(0xFFB4344A)), // others: rose
  (bg: Color(0xFFE8F1FB), accent: Color(0xFF2563A8)),
];

/// Categories tab: a 2-column grid of category cards, then bestsellers.
class CategoriesScreen extends StatelessWidget {
  const CategoriesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final cats = app.categories;
    final total = app.products.length;
    final bestsellers = app.popular;

    return WithCartBar(
      child: Column(
        children: [
          BrandHeader(
            showBack: false,
            bottom: SearchField(onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SearchScreen()))),
          ),
          Expanded(
            child: CustomScrollView(
              slivers: [
                SliverToBoxAdapter(
                  child: FadeSlideIn(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(18, 18, 18, 4),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('Shop by Category', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
                                Text(
                                  '$total items in ${cats.length} categories',
                                  style: const TextStyle(color: Brand.muted, fontWeight: FontWeight.w600),
                                ),
                              ],
                            ),
                          ),
                          TextButton.icon(
                            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SearchScreen(showAll: true))),
                            icon: const Icon(Icons.grid_view_rounded, size: 18),
                            label: const Text('View all'),
                            style: TextButton.styleFrom(foregroundColor: Brand.orangeDark),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                  sliver: SliverGrid.builder(
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 2,
                      mainAxisExtent: 236,
                      crossAxisSpacing: 12,
                      mainAxisSpacing: 12,
                    ),
                    itemCount: cats.length,
                    itemBuilder: (_, i) => FadeSlideIn(
                      delay: FadeSlideIn.stagger(i, stepMs: 80),
                      offset: const Offset(0, 0.15),
                      scale: true,
                      child: _CategoryCard(category: cats[i], products: app.productsIn(cats[i].id), colors: _palette[i % _palette.length]),
                    ),
                  ),
                ),
                if (bestsellers.isNotEmpty) ...[
                  const SliverToBoxAdapter(
                    child: SectionTitle(icon: Icons.local_fire_department, iconColor: Brand.orange, title: 'Bestsellers'),
                  ),
                  SliverToBoxAdapter(child: ProductRail(products: bestsellers)),
                ],
                const SliverToBoxAdapter(child: SizedBox(height: 110)), // room for the floating cart bar
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CategoryCard extends StatelessWidget {
  final Category category;
  final List<Product> products;
  final ({Color bg, Color accent}) colors;
  const _CategoryCard({required this.category, required this.products, required this.colors});

  @override
  Widget build(BuildContext context) {
    final inStock = products.where((p) => p.available).length;
    final thumbs = products.where((p) => p.image != null).take(3).toList();
    final more = products.length - thumbs.length;

    return PressScale(
      child: Material(
        color: colors.bg,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(color: colors.accent.withValues(alpha: 0.18)),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => CategoryProductsScreen(categoryId: category.id))),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Photo, kept small so the low-resolution images stay sharp.
              SizedBox(
                height: 104,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (category.image != null)
                      Image.asset(category.image!, fit: BoxFit.cover, filterQuality: FilterQuality.medium)
                    else
                      DecoratedBox(decoration: BoxDecoration(color: colors.accent.withValues(alpha: 0.15))),
                    DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [Colors.transparent, colors.bg.withValues(alpha: 0.95)],
                          stops: const [0.55, 1],
                        ),
                      ),
                    ),
                    Positioned(
                      left: 10,
                      bottom: 6,
                      child: Container(
                        width: 44,
                        height: 44,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          shape: BoxShape.circle,
                          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.12), blurRadius: 8)],
                        ),
                        child: Text(category.emoji, style: const TextStyle(fontSize: 24)),
                      ),
                    ),
                    Positioned(
                      right: 8,
                      top: 8,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(color: colors.accent, borderRadius: BorderRadius.circular(12)),
                        child: Text(
                          '${products.length} items',
                          style: const TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w800),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      category.name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                    ),
                    Text(
                      category.description,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: Brand.muted, fontSize: 12, height: 1.25),
                    ),
                  ],
                ),
              ),
              const Spacer(),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 10, 10),
                child: Row(
                  children: [
                    // Overlapping mini photos of the products inside.
                    SizedBox(
                      width: thumbs.isEmpty ? 0 : 24.0 + (thumbs.length - 1) * 16 + (more > 0 ? 16 : 0),
                      height: 26,
                      child: Stack(
                        children: [
                          for (final (i, p) in thumbs.indexed)
                            Positioned(
                              left: i * 16.0,
                              child: Container(
                                width: 26,
                                height: 26,
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(color: Colors.white, width: 2),
                                ),
                                child: ClipOval(child: Image.asset(p.image!, fit: BoxFit.cover)),
                              ),
                            ),
                          if (more > 0)
                            Positioned(
                              left: thumbs.length * 16.0,
                              child: Container(
                                width: 26,
                                height: 26,
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  color: colors.accent,
                                  shape: BoxShape.circle,
                                  border: Border.all(color: Colors.white, width: 2),
                                ),
                                child: Text(
                                  '+$more',
                                  style: const TextStyle(color: Colors.white, fontSize: 9.5, fontWeight: FontWeight.w800),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        '$inStock in stock',
                        maxLines: 1,
                        style: TextStyle(color: colors.accent, fontSize: 11.5, fontWeight: FontWeight.w700),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(color: colors.accent, shape: BoxShape.circle),
                      child: const Icon(Icons.arrow_forward_rounded, color: Colors.white, size: 16),
                    ),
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
