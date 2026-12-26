import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';

/// C8 Product details: big photo, price, quantity, Add to Cart, info and related products.
class ProductDetailsScreen extends StatefulWidget {
  final String productId;
  final String? heroTag; // set when opened from a product card, so the photo flies in
  const ProductDetailsScreen({super.key, required this.productId, this.heroTag});

  @override
  State<ProductDetailsScreen> createState() => _ProductDetailsScreenState();
}

class _ProductDetailsScreenState extends State<ProductDetailsScreen> {
  int _qty = 1;
  bool _infoOpen = true;

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final p = app.productById(widget.productId);
    if (p == null) {
      return const Scaffold(
        body: EmptyView(icon: Icons.search_off, title: 'Product not found'),
      );
    }
    final cat = app.categoryById(p.categoryId);
    final inCart = app.qtyOf(p.id);
    final related = app.productsIn(p.categoryId).where((x) => x.id != p.id).toList();
    final top = MediaQuery.paddingOf(context).top;

    return Scaffold(
      bottomNavigationBar: _StickyAddBar(
        product: p,
        qty: _qty,
        inCart: inCart,
        onQty: (v) => setState(() => _qty = v),
        onAdd: () {
          HapticFeedback.mediumImpact();
          app.addToCart(p.id, _qty);
          showToast(context, '$_qty × ${p.name} added to cart');
          setState(() => _qty = 1);
        },
      ),
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          // Photo with the header on top.
          ClipRRect(
            borderRadius: const BorderRadius.vertical(bottom: Radius.circular(28)),
            child: SizedBox(
              height: MediaQuery.sizeOf(context).width * 0.78 + top + 56,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  if (widget.heroTag != null)
                    Hero(
                      tag: widget.heroTag!,
                      child: ProductImage(product: p, radius: 0, photoPadding: EdgeInsets.fromLTRB(12, top + 60, 12, 14)),
                    )
                  else
                    TweenAnimationBuilder<double>(
                      tween: Tween(begin: 1.15, end: 1),
                      duration: const Duration(milliseconds: 900),
                      curve: Curves.easeOutCubic,
                      builder: (_, s, child) => Transform.scale(scale: s, child: child),
                      child: ProductImage(product: p, radius: 0, photoPadding: EdgeInsets.fromLTRB(12, top + 60, 12, 14)),
                    ),
                  const DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [Color(0xEE3C1908), Color(0x003C1908)],
                        stops: [0, 0.4],
                      ),
                    ),
                  ),
                  Positioned(top: 0, left: 0, right: 0, child: BrandHeader(color: Colors.transparent)),
                  Positioned(left: 16, bottom: 16, child: ProductBadge(product: p)),
                  Positioned(right: 16, bottom: 14, child: FavouriteButton(product: p, size: 26)),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
            child: FadeSlideIn(
              duration: const Duration(milliseconds: 550),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(p.name, style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: p.available ? Brand.greenLight : const Color(0xFFFFE4E6),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: p.available ? const Color(0xFF86EFAC) : const Color(0xFFFDA4AF)),
                        ),
                        child: StockLine(p.available),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(p.description, style: const TextStyle(fontSize: 15, color: Brand.muted)),
                  const SizedBox(height: 12),
                  PriceRow(product: p, size: 32),
                  const SizedBox(height: 16),
                  const SizedBox(height: 16),
                  const _Features(),
                  const SizedBox(height: 14),
                  Card(
                    clipBehavior: Clip.antiAlias,
                    child: Column(
                      children: [
                        InkWell(
                          onTap: () => setState(() => _infoOpen = !_infoOpen),
                          child: Container(
                            color: Brand.cream,
                            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                            child: Row(
                              children: [
                                const Icon(Icons.info_outline, color: Brand.brownMid),
                                const SizedBox(width: 10),
                                const Expanded(
                                  child: Text(
                                    'Product Information',
                                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Brand.brownDark),
                                  ),
                                ),
                                Icon(_infoOpen ? Icons.keyboard_arrow_up : Icons.keyboard_arrow_down),
                              ],
                            ),
                          ),
                        ),
                        if (_infoOpen)
                          Padding(
                            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                            child: Column(
                              children: [
                                _InfoRow('Brand', 'Click Mart 24'),
                                _InfoRow('Category', cat?.name ?? '-'),
                                _InfoRow('Price', '${rupees(p.price)} per item'),
                                _InfoRow('Payment', 'Cash on Delivery'),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (related.isNotEmpty) ...[
            const SectionTitle(icon: Icons.shopping_basket_outlined, title: 'Related Products'),
            SizedBox(
              height: 262,
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                itemCount: related.length,
                separatorBuilder: (_, _) => const SizedBox(width: 10),
                itemBuilder: (_, i) => FadeSlideIn(
                  delay: FadeSlideIn.stagger(i, stepMs: 80),
                  offset: const Offset(0.25, 0),
                  child: SizedBox(width: 168, child: ProductCard(product: related[i], showDescription: false)),
                ),
              ),
            ),
          ],
          const SizedBox(height: 28),
        ],
      ),
    );
  }
}

class _Features extends StatelessWidget {
  const _Features();

  static const _items = [
    (Icons.eco_outlined, 'Authentic\nTaste'),
    (Icons.bolt_outlined, 'Freshly\nPrepared'),
    (Icons.verified_user_outlined, 'Hygienic\n& Safe'),
    (Icons.local_shipping_outlined, 'Fast\nDelivery'),
  ];

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Brand.border),
      ),
      child: Row(
        children: [
          for (final (icon, label) in _items)
            Expanded(
              child: Column(
                children: [
                  Icon(icon, color: Brand.brownMid, size: 26),
                  const SizedBox(height: 4),
                  Text(
                    label,
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, height: 1.2),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  const _InfoRow(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Color(0xFFF3E8DC))),
      ),
      child: Row(
        children: [
          SizedBox(
            width: 110,
            child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
          ),
          const Text(':  '),
          Expanded(child: Text(value)),
        ],
      ),
    );
  }
}

/// Price, quantity and Add to Cart, fixed at the bottom of the product page.
class _StickyAddBar extends StatelessWidget {
  final Product product;
  final int qty;
  final int inCart;
  final ValueChanged<int> onQty;
  final VoidCallback onAdd;
  const _StickyAddBar({required this.product, required this.qty, required this.inCart, required this.onQty, required this.onAdd});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.fromLTRB(14, 10, 14, 10 + MediaQuery.paddingOf(context).bottom),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(22)),
        boxShadow: [BoxShadow(color: Brand.brownDark.withValues(alpha: 0.12), blurRadius: 16, offset: const Offset(0, -4))],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (inCart > 0)
            InkWell(
              onTap: () => openTab(context, AppTab.cart),
              child: Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(
                  children: [
                    const Icon(Icons.check_circle, color: Brand.green, size: 18),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        '$inCart already in your cart',
                        style: const TextStyle(color: Brand.green, fontWeight: FontWeight.w700),
                      ),
                    ),
                    const Text(
                      'View Cart →',
                      style: TextStyle(color: Brand.orangeDark, fontWeight: FontWeight.w800),
                    ),
                  ],
                ),
              ),
            ),
          if (!product.available)
            Container(
              height: 54,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: const Color(0xFFB8AFA8), borderRadius: BorderRadius.circular(27)),
              child: const Text(
                'Currently out of stock',
                style: TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w700),
              ),
            )
          else
            Row(
              children: [
                QtyBox(qty: qty, onChanged: onQty),
                const SizedBox(width: 12),
                Expanded(
                  child: GradientButton(
                    label: 'Add  ·  ${rupees(product.price * qty)}',
                    icon: Icons.shopping_cart_outlined,
                    height: 52,
                    onPressed: onAdd,
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }
}
