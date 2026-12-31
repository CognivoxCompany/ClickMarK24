import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/reviews.dart';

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
  String? _size; // chosen size, for products with sizes
  int _photo = 0;
  final _photos = PageController();

  @override
  void dispose() {
    _photos.dispose();
    super.dispose();
  }

  /// Puts the chosen quantity in the cart. False when a size still has to be chosen.
  bool _add(AppState app, Product p) {
    final size = p.sizeNamed(_size);
    if (p.hasSizes && (size == null || !size.available)) {
      showToast(context, 'Please choose a size');
      return false;
    }
    HapticFeedback.mediumImpact();
    final added = app.addToCart(CartLine.keyOf(p.id, size?.name), _qty);
    if (added < _qty) {
      showToast(context, added == 0 ? "You can't add more of this item" : 'Only $added more could be added');
      setState(() => _qty = 1);
      return false;
    }
    return true;
  }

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
    final inCart = app.qtyOfProduct(p.id);
    final size = p.sizeNamed(_size);
    final related = app.productsIn(p.categoryId).where((x) => x.id != p.id).toList();
    final top = MediaQuery.paddingOf(context).top;

    return Scaffold(
      bottomNavigationBar: _StickyAddBar(
        product: p,
        qty: _qty,
        maxQty: app.roomFor(p.id).clamp(1, AppState.maxQty),
        price: size == null ? p.lowestPrice : p.priceOf(size),
        inCart: inCart,
        onQty: (v) => setState(() => _qty = v),
        onAdd: () {
          if (!_add(app, p)) return;
          showToast(context, '$_qty × ${p.name}${size == null ? '' : ' (${size.name})'} added to cart');
          setState(() => _qty = 1);
        },
        onBuyNow: () {
          if (_add(app, p)) openTab(context, AppTab.cart);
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
                  if (p.images.length > 1)
                    PageView.builder(
                      controller: _photos,
                      itemCount: p.images.length,
                      onPageChanged: (i) => setState(() => _photo = i),
                      itemBuilder: (_, i) {
                        final photo = ProductImage(product: p, photo: p.images[i], radius: 0, photoPadding: EdgeInsets.fromLTRB(12, top + 60, 12, 14));
                        return i == 0 && widget.heroTag != null ? Hero(tag: widget.heroTag!, child: photo) : photo;
                      },
                    )
                  else if (widget.heroTag != null)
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
                  // Lets swipes through to the photos.
                  const IgnorePointer(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [Color(0xEE3C1908), Color(0x003C1908)],
                          stops: [0, 0.4],
                        ),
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
          if (p.images.length > 1)
            SizedBox(
              height: 76,
              child: ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                scrollDirection: Axis.horizontal,
                itemCount: p.images.length,
                separatorBuilder: (_, _) => const SizedBox(width: 8),
                itemBuilder: (_, i) => Semantics(
                  button: true,
                  label: 'Photo ${i + 1}',
                  child: GestureDetector(
                    onTap: () => _photos.animateToPage(i, duration: const Duration(milliseconds: 300), curve: Curves.easeOutCubic),
                    child: Container(
                      width: 60,
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: i == _photo ? Brand.orange : Brand.border, width: 2),
                      ),
                      child: ProductImage(product: p, photo: p.images[i], radius: 10),
                    ),
                  ),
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
                        child: StockLine(p.available, left: p.stock),
                      ),
                    ],
                  ),
                  if (p.ratingCount > 0) Padding(padding: const EdgeInsets.only(top: 6), child: RatingPill(product: p, fontSize: 14)),
                  const SizedBox(height: 4),
                  Text(p.description, style: const TextStyle(fontSize: 15, color: Brand.muted)),
                  const SizedBox(height: 12),
                  PriceRow(product: p, size: 32, price: size == null ? null : p.priceOf(size)),
                  if (p.deliveryIncluded || app.settings.deliveryIncluded)
                    const Padding(
                      padding: EdgeInsets.only(top: 6),
                      child: Text('Delivery included in price', style: TextStyle(color: Brand.green, fontWeight: FontWeight.w700)),
                    ),
                  if (p.hasSizes) ...[
                    const SizedBox(height: 18),
                    Text(
                      size == null ? 'Choose a size' : 'Size: ${size.name}',
                      style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: Brand.brownDark),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        for (final s in p.sizes)
                          _SizeChip(size: s, price: p.priceVaries ? p.priceOf(s) : null, selected: s.name == _size, onTap: () => setState(() => _size = s.name)),
                      ],
                    ),
                  ],
                  const SizedBox(height: 32),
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
                                _InfoRow('Price', '${p.priceVaries && size == null ? 'From ' : ''}${rupees(size == null ? p.lowestPrice : p.priceOf(size))} per item'),
                                if (p.hasSizes) _InfoRow('Sizes', p.sizes.map((s) => s.name).join(', ')),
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
          if (p.ratingCount > 0)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
              child: ProductReviews(product: p),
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

class _SizeChip extends StatelessWidget {
  final ProductSize size;
  final int? price;
  final bool selected;
  final VoidCallback onTap;
  const _SizeChip({required this.size, required this.price, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      child: InkWell(
        onTap: size.available ? onTap : null,
        borderRadius: BorderRadius.circular(12),
        child: Container(
          constraints: const BoxConstraints(minWidth: 54),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          decoration: BoxDecoration(
            color: selected ? Brand.peach : (size.available ? Colors.white : const Color(0xFFF1EDEA)),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: selected ? Brand.orange : Brand.border, width: selected ? 2 : 1.5),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                size.name,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w800,
                  color: size.available ? Brand.text : Brand.muted,
                  decoration: size.available ? null : TextDecoration.lineThrough,
                ),
              ),
              if (price != null) Text(rupees(price!), style: const TextStyle(fontSize: 12, color: Brand.muted)),
            ],
          ),
        ),
      ),
    );
  }
}

class _Features extends StatelessWidget {
  const _Features();

  static const _items = [
    (Icons.verified_outlined, 'Quality\nProducts'),
    (Icons.percent, 'Best\nPrices'),
    (Icons.verified_user_outlined, 'Secure\nShopping'),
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

/// Quantity, total, Add to Cart and Buy Now, fixed at the bottom of the product page.
class _StickyAddBar extends StatelessWidget {
  final Product product;
  final int qty;
  final int maxQty;
  final int price;
  final int inCart;
  final ValueChanged<int> onQty;
  final VoidCallback onAdd;
  final VoidCallback onBuyNow;
  const _StickyAddBar({
    required this.product,
    required this.qty,
    required this.maxQty,
    required this.price,
    required this.inCart,
    required this.onQty,
    required this.onAdd,
    required this.onBuyNow,
  });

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
          else ...[
            Row(
              children: [
                QtyBox(qty: qty, max: maxQty, onChanged: onQty),
                const Spacer(),
                Text(rupees(price * qty), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900)),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: onAdd,
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(52),
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                      foregroundColor: Brand.orangeDark,
                      side: const BorderSide(color: Brand.orange, width: 2),
                      shape: const StadiumBorder(),
                      textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                    ),
                    icon: const Icon(Icons.shopping_cart_outlined, size: 20),
                    label: const Text('Add to Cart'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: GradientButton(label: 'Buy Now', icon: Icons.bolt_rounded, height: 52, fontSize: 16, onPressed: onBuyNow),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
