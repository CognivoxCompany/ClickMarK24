import 'dart:ui' show ImageFilter;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/models.dart';
import '../screens/product_details_screen.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'animations.dart';
import 'reviews.dart' show RatingPill;

/// A product or category picture: a web link (images uploaded in the admin panel) or a bundled asset.
Widget appImage(String src, {BoxFit fit = BoxFit.cover, FilterQuality filterQuality = FilterQuality.medium}) {
  if (!src.startsWith('http')) return Image.asset(src, fit: fit, filterQuality: filterQuality);
  return Image.network(
    src,
    fit: fit,
    filterQuality: filterQuality,
    loadingBuilder: (_, child, progress) => progress == null ? child : const ColoredBox(color: Brand.cream),
    errorBuilder: (_, _, _) => const ColoredBox(
      color: Brand.cream,
      child: Center(child: Icon(Icons.image_not_supported_outlined, color: Brand.muted)),
    ),
  );
}

// ---------------------------------------------------------------------------
// Brand
// ---------------------------------------------------------------------------

/// The line under the brand name.
const brandTagline = 'Daily Needs, Delivered';

/// Shopping-bag logo + "Click Mart 24" + [brandTagline].
class BrandLogo extends StatelessWidget {
  final double size;
  final bool vertical;
  const BrandLogo({super.key, this.size = 1, this.vertical = false});

  @override
  Widget build(BuildContext context) {
    final title = Text.rich(
      TextSpan(
        children: [
          const TextSpan(
            text: 'Click Mart ',
            style: TextStyle(color: Colors.white),
          ),
          const TextSpan(
            text: '24',
            style: TextStyle(color: Brand.amber),
          ),
        ],
      ),
      style: TextStyle(fontSize: 24 * size, fontWeight: FontWeight.w900, fontStyle: vertical ? FontStyle.italic : null, height: 1.1),
    );
    final sub = Text(
      brandTagline,
      style: TextStyle(color: Colors.white.withValues(alpha: 0.92), fontSize: 12.5 * size, fontStyle: vertical ? FontStyle.italic : null),
    );
    final markSize = (vertical ? 84 : 40) * size;
    final mark = ClipRRect(
      borderRadius: BorderRadius.circular(markSize * 0.24),
      child: Image.asset('assets/logo-mark.png', width: markSize, height: markSize, filterQuality: FilterQuality.medium),
    );

    if (vertical) {
      return Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          FadeSlideIn(scale: true, child: mark),
          const SizedBox(height: 12),
          FadeSlideIn(
            delay: const Duration(milliseconds: 150),
            child: Shimmer(child: title),
          ),
          const SizedBox(height: 4),
          TypewriterText(brandTagline, style: sub.style, delay: const Duration(milliseconds: 450)),
          const SizedBox(height: 8),
          TweenAnimationBuilder<double>(
            tween: Tween(begin: 0, end: 110 * size),
            duration: const Duration(milliseconds: 900),
            curve: Curves.easeOutCubic,
            builder: (_, w, _) => Container(
              width: w,
              height: 3,
              decoration: BoxDecoration(color: Brand.orange, borderRadius: BorderRadius.circular(2)),
            ),
          ),
        ],
      );
    }
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        mark,
        const SizedBox(width: 8),
        Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [title, sub]),
      ],
    );
  }
}

/// Brown header with rounded bottom corners, like the mockups.
/// [bottom] goes under the logo row (search bar, checkout steps, category banner).
class BrandHeader extends StatelessWidget {
  final bool showBack;
  final Widget? leading;
  final Widget? trailing;
  final bool showCart;
  final Widget? bottom;
  final Color color;
  const BrandHeader({
    super.key,
    this.showBack = true,
    this.leading,
    this.trailing,
    this.showCart = true,
    this.bottom,
    this.color = Brand.brown,
  });

  @override
  Widget build(BuildContext context) {
    final canPop = Navigator.of(context).canPop();
    return Container(
      width: double.infinity, // fill the screen width even inside a Column
      decoration: BoxDecoration(
        color: color,
        borderRadius: const BorderRadius.vertical(bottom: Radius.circular(26)),
      ),
      padding: EdgeInsets.only(top: MediaQuery.paddingOf(context).top + 6, bottom: bottom == null ? 14 : 16),
      child: Column(
        children: [
          SizedBox(
            width: double.infinity,
            height: 52,
            child: Stack(
              alignment: Alignment.center,
              children: [
                // Leave room for the back and cart buttons; shrink the logo on narrow phones.
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 56),
                  child: FittedBox(fit: BoxFit.scaleDown, child: BrandLogo(size: 0.95)),
                ),
                Positioned(
                  left: 4,
                  child:
                      leading ??
                      (showBack && canPop
                          ? IconButton(
                              icon: const Icon(Icons.arrow_back, color: Colors.white, size: 28),
                              onPressed: () => Navigator.pop(context),
                            )
                          : const SizedBox()),
                ),
                Positioned(right: 4, child: trailing ?? (showCart ? const CartIconButton() : const SizedBox())),
              ],
            ),
          ),
          if (bottom != null) Padding(padding: const EdgeInsets.fromLTRB(16, 10, 16, 0), child: bottom!),
        ],
      ),
    );
  }
}

class CartIconButton extends StatelessWidget {
  const CartIconButton({super.key});

  @override
  Widget build(BuildContext context) {
    final count = context.select<AppState, int>((a) => a.cartCount);
    return IconButton(
      onPressed: () => openTab(context, AppTab.cart),
      icon: CountBadge(
        count: count,
        child: const Icon(Icons.shopping_cart_outlined, color: Colors.white, size: 30),
      ),
    );
  }
}

class CountBadge extends StatelessWidget {
  final int count;
  final Widget child;
  const CountBadge({super.key, required this.count, required this.child});

  @override
  Widget build(BuildContext context) {
    return PopOnChange(
      trigger: count,
      child: Badge(
        isLabelVisible: count > 0,
        backgroundColor: Brand.red,
        label: Text('$count', style: const TextStyle(fontWeight: FontWeight.w700)),
        child: child,
      ),
    );
  }
}

/// Tabs of the bottom bar in the main shell.
enum AppTab { home, categories, orders, cart, profile }

/// Goes back to the main shell and switches to [tab].
void openTab(BuildContext context, AppTab tab) {
  context.read<AppState>().setTab(tab.index);
  Navigator.of(context).popUntil((r) => r.isFirst);
}

/// Brown screen with the logo at the top and a cream card, used by login, OTP and profile setup.
class AuthScaffold extends StatelessWidget {
  final Widget card;
  final Widget? topLeft;
  final Widget? topRight;
  const AuthScaffold({super.key, required this.card, this.topLeft, this.topRight});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Brand.brownDark,
      body: Stack(
        children: [
          const StoreBackdrop(),
          SafeArea(
            child: Stack(
              children: [
                LayoutBuilder(
                  builder: (context, box) => SingleChildScrollView(
                    physics: const ClampingScrollPhysics(),
                    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                    padding: const EdgeInsets.fromLTRB(22, 24, 22, 24),
                    child: ConstrainedBox(
                      constraints: BoxConstraints(minHeight: box.maxHeight - 48),
                      child: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const BrandLogo(vertical: true, size: 1.2),
                          const SizedBox(height: 28),
                          FadeSlideIn(
                            delay: const Duration(milliseconds: 250),
                            duration: const Duration(milliseconds: 600),
                            offset: const Offset(0, 0.2),
                            child: Container(
                              width: double.infinity,
                              padding: const EdgeInsets.fromLTRB(22, 26, 22, 24),
                              decoration: BoxDecoration(
                                color: const Color(0xFFFFF8F1),
                                borderRadius: BorderRadius.circular(28),
                                boxShadow: [BoxShadow(color: Brand.orange.withValues(alpha: 0.25), blurRadius: 30, spreadRadius: 2)],
                              ),
                              child: card,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                if (topLeft != null) Positioned(left: 4, top: 4, child: topLeft!),
                if (topRight != null) Positioned(right: 12, top: 10, child: topRight!),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Dark brown gradient with faint store doodles and a shopping picture at the bottom.
class StoreBackdrop extends StatelessWidget {
  const StoreBackdrop({super.key});

  @override
  Widget build(BuildContext context) {
    final faint = Colors.white.withValues(alpha: 0.07);
    return Positioned.fill(
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF3C1908), Color(0xFF5C2809)]),
        ),
        child: Stack(
          children: [
            Positioned(
              left: -20,
              top: 60,
              child: Transform.rotate(angle: -0.5, child: Icon(Icons.shopping_bag_outlined, size: 140, color: faint)),
            ),
            Positioned(right: -30, top: 90, child: Icon(Icons.storefront_outlined, size: 150, color: faint)),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: 200,
              child: ClipPath(
                clipper: _WaveClipper(),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Image.asset('assets/shopping.jpg', fit: BoxFit.cover, alignment: Alignment.bottomCenter),
                    const DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.topCenter,
                          end: Alignment.bottomCenter,
                          colors: [Color(0xCC5C2809), Colors.transparent],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _WaveClipper extends CustomClipper<Path> {
  @override
  Path getClip(Size s) => Path()
    ..moveTo(0, 30)
    ..quadraticBezierTo(s.width * 0.25, 0, s.width * 0.5, 22)
    ..quadraticBezierTo(s.width * 0.75, 44, s.width, 14)
    ..lineTo(s.width, s.height)
    ..lineTo(0, s.height)
    ..close();

  @override
  bool shouldReclip(covariant CustomClipper<Path> oldClipper) => false;
}

// ---------------------------------------------------------------------------
// Buttons and inputs
// ---------------------------------------------------------------------------

/// Orange gradient pill button.
class GradientButton extends StatelessWidget {
  final String label;
  final IconData? icon;
  final VoidCallback? onPressed;
  final bool loading;
  final double height;
  final double fontSize;
  const GradientButton({
    super.key,
    required this.label,
    this.icon,
    this.onPressed,
    this.loading = false,
    this.height = 54,
    this.fontSize = 17,
  });

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !loading;
    return PressScale(
      child: Opacity(
        opacity: enabled || loading ? 1 : 0.5,
        child: DecoratedBox(
          decoration: BoxDecoration(
            gradient: Brand.orangeGradient,
            borderRadius: BorderRadius.circular(height / 2),
            boxShadow: [BoxShadow(color: Brand.orangeDark.withValues(alpha: 0.3), blurRadius: 10, offset: const Offset(0, 4))],
          ),
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              borderRadius: BorderRadius.circular(height / 2),
              onTap: enabled ? onPressed : null,
              child: SizedBox(
                height: height,
                child: Center(
                  child: loading
                      ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                      : Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            if (icon != null) ...[Icon(icon, color: Colors.white, size: fontSize + 5), const SizedBox(width: 8)],
                            Flexible(
                              child: Text(
                                label,
                                overflow: TextOverflow.ellipsis,
                                style: TextStyle(color: Colors.white, fontSize: fontSize, fontWeight: FontWeight.w700),
                              ),
                            ),
                          ],
                        ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Outlined "- 1 +" box.
class QtyBox extends StatelessWidget {
  final int qty;
  final ValueChanged<int> onChanged;
  final int min;
  final int max;
  final bool large;
  const QtyBox({super.key, required this.qty, required this.onChanged, this.min = 1, this.max = AppState.maxQty, this.large = false});

  @override
  Widget build(BuildContext context) {
    final h = large ? 52.0 : 34.0;
    Widget btn(IconData icon, VoidCallback? onTap) => InkWell(
      onTap: onTap,
      child: SizedBox(
        width: large ? 52 : 32,
        height: h,
        child: Icon(icon, size: large ? 24 : 18, color: onTap == null ? Brand.border : Brand.text),
      ),
    );
    return Container(
      height: h,
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: Brand.border, width: 1.5),
        borderRadius: BorderRadius.circular(h / 2),
      ),
      clipBehavior: Clip.antiAlias,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          btn(Icons.remove, qty > min ? () => onChanged(qty - 1) : null),
          Container(
            width: large ? 46 : 30,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              border: Border.symmetric(vertical: BorderSide(color: Brand.border)),
            ),
            child: Text(
              '$qty',
              style: TextStyle(fontWeight: FontWeight.w700, fontSize: large ? 22 : 15),
            ),
          ),
          btn(Icons.add, qty < max ? () => onChanged(qty + 1) : null),
        ],
      ),
    );
  }
}

/// "Add to Cart" button, or a "- qty +" stepper once the item is in the cart.
class CartControl extends StatelessWidget {
  final Product product;
  final double height;
  const CartControl({super.key, required this.product, this.height = 40});

  @override
  Widget build(BuildContext context) {
    final qty = context.select<AppState, int>((a) => a.qtyOfProduct(product.id));
    if (product.available && product.hasSizes) {
      return GradientButton(
        label: qty == 0 ? 'Add to Cart' : '$qty in Cart  ·  Add',
        icon: Icons.shopping_cart_outlined,
        height: height,
        fontSize: 14,
        onPressed: () => showSizePicker(context, product),
      );
    }
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 250),
      transitionBuilder: (c, a) => FadeTransition(
        opacity: a,
        child: ScaleTransition(scale: Tween(begin: 0.9, end: 1.0).animate(a), child: c),
      ),
      child: KeyedSubtree(key: ValueKey(qty == 0), child: _build(context, qty)),
    );
  }

  Widget _build(BuildContext context, int qty) {
    final app = context.read<AppState>();
    if (!product.available) {
      return Container(
        height: height,
        alignment: Alignment.center,
        decoration: BoxDecoration(color: const Color(0xFFB8AFA8), borderRadius: BorderRadius.circular(height / 2)),
        child: const Text(
          'Out of Stock',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
        ),
      );
    }
    if (qty == 0) {
      return GradientButton(
        label: 'Add to Cart',
        icon: Icons.shopping_cart_outlined,
        height: height,
        fontSize: 14,
        onPressed: () {
          HapticFeedback.lightImpact();
          final added = app.addToCart(product.id);
          showToast(context, added > 0 ? '${product.name} added to cart' : 'No more ${product.name} in stock');
        },
      );
    }
    return Container(
      height: height,
      decoration: BoxDecoration(gradient: Brand.orangeGradient, borderRadius: BorderRadius.circular(height / 2)),
      child: Row(
        children: [
          _StepBtn(icon: Icons.remove, onTap: () => app.setQty(product.id, qty - 1)),
          Expanded(
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 200),
              transitionBuilder: (c, a) => SlideTransition(
                position: Tween(begin: const Offset(0, 0.5), end: Offset.zero).animate(a),
                child: FadeTransition(opacity: a, child: c),
              ),
              child: Text(
                '$qty',
                key: ValueKey(qty),
                textAlign: TextAlign.center,
                style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 16),
              ),
            ),
          ),
          _StepBtn(
            icon: Icons.add,
            onTap: () {
              if (app.addToCart(product.id) == 0) showToast(context, "You can't add more of this item");
            },
          ),
        ],
      ),
    );
  }
}

/// Bottom sheet to put one or more sizes of [product] in the cart.
void showSizePicker(BuildContext context, Product product) {
  HapticFeedback.lightImpact();
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
    builder: (_) => _SizeSheet(product: product, page: context),
  );
}

class _SizeSheet extends StatelessWidget {
  final Product product;
  final BuildContext page; // the screen under the sheet
  const _SizeSheet({required this.product, required this.page});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final count = app.qtyOfProduct(product.id);
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.8),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  ProductImage(product: product, width: 56, height: 56, radius: 10),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          product.name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                        ),
                        const Text('Choose a size', style: TextStyle(color: Brand.muted)),
                      ],
                    ),
                  ),
                  IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close), tooltip: 'Close'),
                ],
              ),
              const SizedBox(height: 8),
              Flexible(
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: product.sizes.length,
                  separatorBuilder: (_, _) => const Divider(height: 1, color: Color(0xFFF3E8DC)),
                  itemBuilder: (_, i) {
                    final s = product.sizes[i];
                    final key = CartLine.keyOf(product.id, s.name);
                    final qty = app.qtyOf(key);
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 10),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              s.name,
                              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: s.available ? Brand.text : Brand.muted),
                            ),
                          ),
                          Text(rupees(product.priceOf(s)), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                          const SizedBox(width: 14),
                          SizedBox(
                            width: 104,
                            child: !s.available
                                ? const Text('Out of stock', textAlign: TextAlign.center, style: TextStyle(color: Brand.red, fontWeight: FontWeight.w600))
                                : qty > 0
                                ? Center(child: QtyBox(qty: qty, min: 0, max: app.maxFor(key), onChanged: (v) => app.setQty(key, v)))
                                : GradientButton(label: 'Add', height: 36, fontSize: 14, onPressed: app.maxFor(key) == 0 ? null : () => app.addToCart(key)),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
              if (count > 0) ...[
                const SizedBox(height: 10),
                GradientButton(
                  label: 'View Cart ($count)',
                  icon: Icons.shopping_cart_outlined,
                  height: 48,
                  onPressed: () {
                    Navigator.pop(context);
                    openTab(page, AppTab.cart);
                  },
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _StepBtn extends StatelessWidget {
  final IconData icon;
  final VoidCallback onTap;
  const _StepBtn({required this.icon, required this.onTap});

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    customBorder: const CircleBorder(),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12),
      child: Icon(icon, size: 20, color: Colors.white),
    ),
  );
}

/// White rounded search field. Read-only with [onTap] when it only opens the search screen.
class SearchField extends StatelessWidget {
  final String hint;
  final VoidCallback? onTap;
  final TextEditingController? controller;
  final ValueChanged<String>? onChanged;
  final ValueChanged<String>? onSubmitted;
  final bool autofocus;
  final Widget? trailing;
  const SearchField({
    super.key,
    this.hint = 'Search for products and categories',
    this.onTap,
    this.controller,
    this.onChanged,
    this.onSubmitted,
    this.autofocus = false,
    this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 54,
      padding: const EdgeInsets.only(left: 14, right: 6),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.08), blurRadius: 8, offset: const Offset(0, 2))],
      ),
      child: Row(
        children: [
          const Icon(Icons.search, color: Brand.text, size: 26),
          const SizedBox(width: 10),
          Expanded(
            child: TextField(
              controller: controller,
              readOnly: onTap != null,
              onTap: onTap,
              autofocus: autofocus,
              onChanged: onChanged,
              onSubmitted: onSubmitted,
              textInputAction: TextInputAction.search,
              style: const TextStyle(fontSize: 16),
              decoration: InputDecoration(
                hintText: hint,
                filled: false,
                isCollapsed: true,
                border: InputBorder.none,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
              ),
            ),
          ),
          ?trailing,
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

/// Product photo; the category emoji when there is no photo yet. Greyed out when out of stock.
class ProductImage extends StatelessWidget {
  final Product product;
  final double? width;
  final double? height;
  final double radius;

  /// Space kept clear around the photo itself (the blurred fill still covers it), e.g. under a header.
  final EdgeInsets photoPadding;

  /// One of [Product.images]; the main photo when null.
  final String? photo;
  const ProductImage({super.key, this.photo, required this.product, this.width, this.height, this.radius = 14, this.photoPadding = EdgeInsets.zero});

  @override
  Widget build(BuildContext context) {
    final emoji = context.read<AppState>().categoryById(product.categoryId)?.emoji ?? '🛍️';
    final asset = photo ?? product.image;
    Widget img = asset != null
        ? _WholePhoto(asset: asset, width: width, height: height, padding: photoPadding)
        : Container(
            width: width,
            height: height,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                colors: [Color(0xFF7A3A12), Color(0xFF3C1908)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
            ),
            child: LayoutBuilder(
              builder: (_, c) => Text(emoji, style: TextStyle(fontSize: (c.maxHeight.isFinite ? c.maxHeight : 80) * 0.45)),
            ),
          );
    if (!product.available) {
      img = ColorFiltered(colorFilter: const ColorFilter.matrix(_greyscale), child: img);
    }
    return ClipRRect(borderRadius: BorderRadius.circular(radius), child: img);
  }
}

/// Shows the whole photo (no cropping) over a blurred, zoomed copy of itself that fills the box,
/// so photos of any shape fit any card without black bars or cut-off edges.
class _WholePhoto extends StatelessWidget {
  final String asset;
  final double? width;
  final double? height;
  final EdgeInsets padding;
  const _WholePhoto({required this.asset, this.width, this.height, this.padding = EdgeInsets.zero});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: width,
      height: height,
      child: Stack(
        fit: StackFit.expand,
        children: [
          ImageFiltered(
            imageFilter: ImageFilter.blur(sigmaX: 14, sigmaY: 14, tileMode: TileMode.mirror),
            child: appImage(asset, fit: BoxFit.cover, filterQuality: FilterQuality.low),
          ),
          ColoredBox(color: Colors.black.withValues(alpha: 0.06)),
          Padding(
            padding: padding,
            child: appImage(asset, fit: BoxFit.contain),
          ),
        ],
      ),
    );
  }
}

const _greyscale = <double>[
  0.2126, 0.7152, 0.0722, 0, 0, //
  0.2126, 0.7152, 0.0722, 0, 0,
  0.2126, 0.7152, 0.0722, 0, 0,
  0, 0, 0, 1, 0,
];

/// "₹240  ₹280  14% OFF"
class PriceRow extends StatelessWidget {
  final Product product;
  final double size;

  /// Price of the chosen size. Without it, a product whose sizes differ shows "From" and the lowest one.
  final int? price;
  const PriceRow({super.key, required this.product, this.size = 18, this.price});

  @override
  Widget build(BuildContext context) {
    final shown = price ?? product.lowestPrice;
    final mrp = product.mrp ?? 0;
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 8,
      runSpacing: 4,
      children: [
        if (price == null && product.priceVaries) Text('From', style: TextStyle(fontSize: size * 0.72, color: Brand.muted)),
        Text(
          rupees(shown),
          style: TextStyle(fontSize: size, fontWeight: FontWeight.w800),
        ),
        if (mrp > shown) ...[
          Text(
            rupees(mrp),
            style: TextStyle(fontSize: size * 0.72, color: Brand.muted, decoration: TextDecoration.lineThrough),
          ),
          Pill(text: '${((mrp - shown) * 100 / mrp).round()}% OFF', bg: Brand.greenLight, fg: Brand.green, fontSize: size * 0.62),
        ],
      ],
    );
  }
}

class Pill extends StatelessWidget {
  final String text;
  final Color bg;
  final Color fg;
  final IconData? icon;
  final double fontSize;
  const Pill({super.key, required this.text, required this.bg, required this.fg, this.icon, this.fontSize = 12});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: fontSize * 0.7, vertical: fontSize * 0.3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20)),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[Icon(icon, size: fontSize + 3, color: fg), const SizedBox(width: 4)],
          Text(
            text,
            style: TextStyle(color: fg, fontSize: fontSize, fontWeight: FontWeight.w700),
          ),
        ],
      ),
    );
  }
}

/// Top-left badge on product photos: Sponsored, Bestseller, New Arrival, % OFF or Out of Stock.
class ProductBadge extends StatelessWidget {
  final Product product;
  const ProductBadge({super.key, required this.product});

  @override
  Widget build(BuildContext context) {
    if (!product.available) {
      return const Pill(text: 'Out of Stock', icon: Icons.block, bg: Color(0xCC4B4B4B), fg: Colors.white);
    }
    if (product.sponsored) {
      return const Pill(text: 'Sponsored', icon: Icons.campaign_outlined, bg: Color(0xDD2B2B2B), fg: Colors.white);
    }
    switch (product.tag) {
      case 'Bestseller':
        return const Pill(text: 'Bestseller', icon: Icons.workspace_premium, bg: Color(0xFFFBBF24), fg: Brand.brownDark);
      case 'New Arrival':
        return const Pill(text: 'New Arrival', icon: Icons.eco, bg: Brand.green, fg: Colors.white);
    }
    if (product.hasDiscount) {
      return Pill(text: '${product.discountPercent}% OFF', icon: Icons.local_offer, bg: Brand.red, fg: Colors.white);
    }
    return const SizedBox();
  }
}

/// "In Stock", "Only 3 left" (when the store counts the pieces) or "Out of Stock".
class StockLine extends StatelessWidget {
  final bool available;
  final int? left;
  const StockLine(this.available, {super.key, this.left});

  @override
  Widget build(BuildContext context) {
    final few = available && left != null && left! <= 5;
    final color = few
        ? Brand.orangeDark
        : available
        ? Brand.green
        : Brand.red;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(available ? Icons.check_circle : Icons.cancel, size: 18, color: color),
        const SizedBox(width: 5),
        Text(
          few
              ? 'Only $left left'
              : available
              ? 'In Stock'
              : 'Out of Stock',
          style: TextStyle(color: color, fontWeight: FontWeight.w600, fontSize: 13),
        ),
      ],
    );
  }
}

/// Opens product details. With [heroTag] the photo flies from the card into the details page.
void openProduct(BuildContext context, Product p, {String? heroTag}) => Navigator.push(
  context,
  MaterialPageRoute(
    builder: (_) => ProductDetailsScreen(productId: p.id, heroTag: heroTag),
  ),
);

/// A Hero tag unique to one card on screen (the same product can show in two rails at once).
String heroTagFor(Object card, Product p) => 'product-${p.id}-${identityHashCode(card)}';

/// Heart button that saves a product to Favourites, with a little pop.
class FavouriteButton extends StatelessWidget {
  final Product product;
  final double size;
  const FavouriteButton({super.key, required this.product, this.size = 20});

  @override
  Widget build(BuildContext context) {
    final fav = context.select<AppState, bool>((a) => a.isFavourite(product.id));
    return GestureDetector(
      onTap: () {
        HapticFeedback.lightImpact();
        context.read<AppState>().toggleFavourite(product.id);
        showToast(context, fav ? 'Removed from favourites' : 'Saved to favourites ♥');
      },
      child: Container(
        padding: EdgeInsets.all(size * 0.3),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.92),
          shape: BoxShape.circle,
          boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.12), blurRadius: 6)],
        ),
        child: PopOnChange(
          trigger: fav,
          child: Icon(fav ? Icons.favorite_rounded : Icons.favorite_border_rounded, size: size, color: fav ? Brand.red : Brand.brownMid),
        ),
      ),
    );
  }
}

/// Vertical card used in grids and horizontal rails.
class ProductCard extends StatelessWidget {
  final Product product;
  final bool showDescription;
  const ProductCard({super.key, required this.product, this.showDescription = true});

  @override
  Widget build(BuildContext context) {
    return PressScale(
      child: Card(
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => openProduct(context, product, heroTag: heroTagFor(this, product)),
          child: Padding(
            padding: const EdgeInsets.all(8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Stack(
                    children: [
                      Positioned.fill(
                        child: Hero(
                          tag: heroTagFor(this, product),
                          child: ProductImage(product: product, radius: 12),
                        ),
                      ),
                      Positioned(left: 6, top: 6, child: ProductBadge(product: product)),
                      Positioned(right: 6, top: 6, child: FavouriteButton(product: product, size: 18)),
                      Positioned(left: 6, bottom: 6, child: RatingPill(product: product)),
                    ],
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  product.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                ),
                if (showDescription)
                  Text(
                    product.description,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: Brand.muted),
                  ),
                const SizedBox(height: 4),
                PriceRow(product: product, size: 16),
                const SizedBox(height: 8),
                CartControl(product: product, height: 38),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Horizontal card used in list view and search results.
class ProductListTile extends StatelessWidget {
  final Product product;
  const ProductListTile({super.key, required this.product});

  @override
  Widget build(BuildContext context) {
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => openProduct(context, product, heroTag: heroTagFor(this, product)),
        child: Padding(
          padding: const EdgeInsets.all(10),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 130,
                height: 130,
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: Hero(
                        tag: heroTagFor(this, product),
                        child: ProductImage(product: product, radius: 12),
                      ),
                    ),
                    Positioned(right: 6, bottom: 6, child: FavouriteButton(product: product, size: 18)),
                    Positioned(left: 6, bottom: 6, child: RatingPill(product: product)),
                    Positioned(
                      left: 6,
                      top: 6,
                      child: Transform.scale(
                        scale: 0.85,
                        alignment: Alignment.topLeft,
                        child: ProductBadge(product: product),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(product.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                    const SizedBox(height: 2),
                    Text(
                      product.description,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12.5, color: Brand.muted),
                    ),
                    const SizedBox(height: 6),
                    PriceRow(product: product, size: 17),
                    const SizedBox(height: 4),
                    StockLine(product.available, left: product.stock),
                    const SizedBox(height: 8),
                    CartControl(product: product, height: 38),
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

/// Section title row: icon + title + optional "View All →".
class SectionTitle extends StatelessWidget {
  final IconData icon;
  final Color iconColor;
  final String title;
  final String? trailingLabel;
  final VoidCallback? onTrailing;
  const SectionTitle({
    super.key,
    required this.icon,
    required this.title,
    this.iconColor = Brand.brownMid,
    this.trailingLabel,
    this.onTrailing,
  });

  @override
  Widget build(BuildContext context) => FadeSlideIn(offset: const Offset(0, 0.3), child: _body());

  Widget _body() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 20, 8, 10),
      child: Row(
        children: [
          Icon(icon, color: iconColor, size: 26),
          const SizedBox(width: 8),
          Expanded(
            child: Text(title, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
          ),
          if (trailingLabel != null)
            TextButton(
              onPressed: onTrailing,
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [Text(trailingLabel!), const SizedBox(width: 4), const Icon(Icons.arrow_forward, size: 18)],
              ),
            ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------

/// Round orange icon + title + subtitle, at the top of Cart and Checkout.
class PageHeading extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? count;
  final String subtitle;
  final Widget? trailing;
  const PageHeading({super.key, required this.icon, required this.title, required this.subtitle, this.count, this.trailing});

  @override
  Widget build(BuildContext context) {
    return FadeSlideIn(
      offset: const Offset(-0.08, 0),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
        child: Row(
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: const BoxDecoration(gradient: Brand.orangeGradient, shape: BoxShape.circle),
              child: Icon(icon, color: Colors.white, size: 28),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(
                          text: title,
                          style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
                        ),
                        if (count != null)
                          TextSpan(
                            text: '  $count',
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500),
                          ),
                      ],
                    ),
                  ),
                  Text(subtitle, style: const TextStyle(color: Brand.muted)),
                ],
              ),
            ),
            ?trailing,
          ],
        ),
      ),
    );
  }
}

/// White card with an icon + title header.
class SectionCard extends StatelessWidget {
  final IconData? icon;
  final String? title;
  final String? titleSuffix;
  final Widget? action;
  final Widget child;
  final EdgeInsets padding;
  const SectionCard({
    super.key,
    this.icon,
    this.title,
    this.titleSuffix,
    this.action,
    required this.child,
    this.padding = const EdgeInsets.all(16),
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: padding,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (title != null) ...[
              Row(
                children: [
                  if (icon != null) ...[Icon(icon, color: Brand.brown, size: 24), const SizedBox(width: 10)],
                  Expanded(
                    child: Text.rich(
                      TextSpan(
                        children: [
                          TextSpan(
                            text: title,
                            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17),
                          ),
                          if (titleSuffix != null)
                            TextSpan(
                              text: ' $titleSuffix',
                              style: const TextStyle(fontSize: 14, color: Brand.muted),
                            ),
                        ],
                      ),
                    ),
                  ),
                  ?action,
                ],
              ),
              const SizedBox(height: 12),
            ],
            child,
          ],
        ),
      ),
    );
  }
}

/// "Label ......... ₹value" row for price summaries.
class SummaryRow extends StatelessWidget {
  final String label;
  final String value;
  final Color? color;
  final bool bold;
  const SummaryRow(this.label, this.value, {super.key, this.color, this.bold = false});

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(fontSize: bold ? 20 : 15, fontWeight: bold ? FontWeight.w800 : FontWeight.w500, color: color);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(child: Text(label, style: style)),
          Text(value, style: style.copyWith(fontWeight: FontWeight.w700)),
        ],
      ),
    );
  }
}

const statusColors = {
  'Placed': (Color(0xFFFEF3C7), Color(0xFF92400E)),
  'Accepted': (Color(0xFFE0F2FE), Color(0xFF075985)),
  'Preparing': (Color(0xFFEDE9FE), Color(0xFF5B21B6)),
  'Picked Up': (Color(0xFFFFEDD5), Color(0xFF9A3412)),
  'Out for Delivery': (Color(0xFFFFEDD5), Color(0xFF9A3412)),
  'Delivered': (Color(0xFFD1FAE5), Color(0xFF065F46)),
  'Rejected': (Color(0xFFFFE4E6), Color(0xFF9F1239)),
  'Cancelled': (Color(0xFFE7E5E4), Color(0xFF44403C)),
};

class StatusChip extends StatelessWidget {
  final String status;
  const StatusChip(this.status, {super.key});

  @override
  Widget build(BuildContext context) {
    final (bg, fg) = statusColors[status] ?? (const Color(0xFFF1F5F9), Brand.muted);
    return Pill(text: status, bg: bg, fg: fg);
  }
}

class EmptyView extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? text;
  final Widget? action;
  const EmptyView({super.key, required this.icon, required this.title, this.text, this.action});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: FadeSlideIn(
        scale: true,
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(22),
                decoration: const BoxDecoration(color: Brand.creamDeep, shape: BoxShape.circle),
                child: Icon(icon, size: 56, color: Brand.brownMid),
              ),
              const SizedBox(height: 16),
              Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
              if (text != null) ...[
                const SizedBox(height: 6),
                Text(
                  text!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Brand.muted),
                ),
              ],
              if (action != null) ...[const SizedBox(height: 20), action!],
            ],
          ),
        ),
      ),
    );
  }
}

void showError(BuildContext context, Object e) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(e.toString()), backgroundColor: Brand.red));
}

void showToast(BuildContext context, String text) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text), backgroundColor: Brand.brown, duration: const Duration(milliseconds: 1400)));
}

void copyText(BuildContext context, String value) {
  Clipboard.setData(ClipboardData(text: value));
  showToast(context, 'Copied $value');
}

class CopyIcon extends StatelessWidget {
  final String value;
  const CopyIcon({super.key, required this.value});

  @override
  Widget build(BuildContext context) => IconButton(
    visualDensity: VisualDensity.compact,
    tooltip: 'Copy',
    icon: const Icon(Icons.copy_rounded, size: 20, color: Brand.brownDark),
    onPressed: () => copyText(context, value),
  );
}

/// Cream pill "Order ID: CM1015 ⧉" that copies the value.
class CopyPill extends StatelessWidget {
  final String label;
  final String value;
  const CopyPill({super.key, this.label = '', required this.value});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: () => copyText(context, value),
      borderRadius: BorderRadius.circular(30),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
        decoration: BoxDecoration(
          color: const Color(0xFFFDEBCF),
          borderRadius: BorderRadius.circular(30),
          border: Border.all(color: Brand.border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              '$label$value',
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: Brand.brownDark),
            ),
            const SizedBox(width: 10),
            const Icon(Icons.copy_rounded, size: 20, color: Brand.brownDark),
          ],
        ),
      ),
    );
  }
}

/// Icon + two-line label strip (Secure Shopping, Fast Delivery...).
class TrustStrip extends StatelessWidget {
  final List<(IconData, String)> items;
  const TrustStrip({
    super.key,
    this.items = const [
      (Icons.verified_user_outlined, 'Secure\nShopping'),
      (Icons.local_shipping_outlined, 'Fast\nDelivery'),
      (Icons.percent, 'Best\nPrices'),
      (Icons.payments_outlined, 'Cash on\nDelivery'),
    ],
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 6),
      decoration: BoxDecoration(color: const Color(0xFFFDF1E4), borderRadius: BorderRadius.circular(18)),
      child: Row(
        children: [
          for (final (icon, label) in items)
            Expanded(
              child: Column(
                children: [
                  Icon(icon, color: Brand.orangeDark, size: 28),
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
