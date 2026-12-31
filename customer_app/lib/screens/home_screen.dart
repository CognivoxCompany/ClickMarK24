import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/cart_bar.dart';
import '../widgets/combos.dart';
import '../widgets/common.dart';
import '../widgets/offer_carousel.dart';
import 'addresses_screen.dart';
import 'category_products_screen.dart';
import 'franchise_screen.dart';
import 'notifications_screen.dart';
import 'product_details_screen.dart';
import 'search_screen.dart';

/// C5 Home: deliver-to, search, categories, franchise banner, popular and recommended items.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final address = app.selectedAddress;
    final again = app.orderAgain;
    final firstName = app.name.trim().split(' ').first;
    void push(Widget w) => Navigator.push(context, MaterialPageRoute(builder: (_) => w));
    final s = app.settings;
    final topDeal = app.deals.firstOrNull;
    void shopAll() => push(const SearchScreen(showAll: true));
    final offers = [
      for (final b in app.banners)
        Offer.picture(
          image: b.image,
          onTap: () => b.categoryId != null && app.categoryById(b.categoryId!) != null ? push(CategoryProductsScreen(categoryId: b.categoryId!)) : shopAll(),
        ),
      Offer(
        title: 'Shop Online',
        highlight: 'Everything You Need',
        text: 'Browse all products and order in a few taps.',
        cta: 'Shop Now',
        image: 'assets/shopping.jpg',
        icon: Icons.shopping_bag_outlined,
        onTap: shopAll,
      ),
      if (topDeal != null)
        Offer(
          title: 'Top Deals',
          highlight: 'Up to ${topDeal.discountPercent}% OFF',
          text: 'Save on ${topDeal.name} and more.',
          cta: 'View Deal',
          image: 'assets/shopping.jpg',
          icon: Icons.local_offer_outlined,
          onTap: () => push(ProductDetailsScreen(productId: topDeal.id)),
        ),
      if (s.deliveryIncluded || s.freeDeliveryAbove > 0)
        Offer(
          title: 'Free Delivery',
          highlight: s.deliveryIncluded ? 'On Every Order' : 'Above ${rupees(s.freeDeliveryAbove)}',
          text: s.deliveryIncluded ? 'The price you see already includes delivery.' : 'Fill your cart and skip the delivery charge.',
          cta: 'Shop Now',
          image: 'assets/shopping.jpg',
          icon: Icons.local_shipping_outlined,
          onTap: shopAll,
        ),
      Offer(
        title: 'Become a',
        highlight: 'Franchise Partner',
        text: 'Start your own Click Mart 24 outlet and grow with a trusted brand.',
        cta: 'Apply Now',
        image: 'assets/franchise.jpg',
        icon: Icons.storefront_outlined,
        onTap: () => push(const FranchiseScreen()),
      ),
    ];
    return WithCartBar(
      child: RefreshIndicator(
        color: Brand.orangeDark,
        onRefresh: app.refresh,
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverToBoxAdapter(
              child: BrandHeader(
                showBack: false,
                showCart: false,
                trailing: IconButton(
                  icon: Badge(
                    isLabelVisible: app.hasUnreadNotifications,
                    smallSize: 10,
                    backgroundColor: Brand.red,
                    child: const Icon(Icons.notifications_none_rounded, color: Colors.white, size: 30),
                  ),
                  onPressed: () => push(const NotificationsScreen()),
                ),
                bottom: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    FadeSlideIn(
                      offset: const Offset(-0.1, 0),
                      child: Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Text.rich(
                          TextSpan(
                            children: [
                              TextSpan(text: '${greeting()}${firstName.isEmpty ? '' : ', $firstName'} '),
                              const TextSpan(text: '👋'),
                            ],
                          ),
                          style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800),
                        ),
                      ),
                    ),
                    InkWell(
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AddressesScreen())),
                      child: Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Row(
                          children: [
                            Container(
                              padding: const EdgeInsets.all(6),
                              decoration: const BoxDecoration(color: Brand.orange, shape: BoxShape.circle),
                              child: const Icon(Icons.location_on, color: Colors.white, size: 22),
                            ),
                            const SizedBox(width: 10),
                            Flexible(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text('Deliver to', style: TextStyle(color: Colors.white.withValues(alpha: 0.85), fontSize: 13)),
                                  Text(
                                    address == null ? 'Add delivery address' : '${address.label} · ${address.line}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w700),
                                  ),
                                ],
                              ),
                            ),
                            const Icon(Icons.keyboard_arrow_down, color: Colors.white),
                          ],
                        ),
                      ),
                    ),
                    SearchField(onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SearchScreen()))),
                  ],
                ),
              ),
            ),
            SliverToBoxAdapter(child: _PromiseStrip(isOpen: app.settings.isOpen)),
            if (app.catalogError != null && app.products.isEmpty)
              SliverToBoxAdapter(
                child: EmptyView(
                  icon: Icons.wifi_off_rounded,
                  title: "Couldn't load the menu",
                  text: app.catalogError,
                  action: TextButton(onPressed: app.refresh, child: const Text('Try again')),
                ),
              ),
            SliverToBoxAdapter(child: _CategoryStrip(categories: app.categories)),
            SliverToBoxAdapter(
              child: FadeSlideIn(
                delay: const Duration(milliseconds: 250),
                child: Padding(
                  padding: const EdgeInsets.only(top: 14),
                  child: OfferCarousel(offers: offers),
                ),
              ),
            ),
            if (app.openCombos.isNotEmpty) ...[
              const SliverToBoxAdapter(
                child: SectionTitle(icon: Icons.redeem_outlined, iconColor: Brand.orange, title: 'Combo Offers'),
              ),
              SliverToBoxAdapter(child: ComboRail(combos: app.openCombos)),
            ],
            if (app.sponsored.isNotEmpty) ...[
              const SliverToBoxAdapter(
                child: SectionTitle(icon: Icons.campaign_outlined, iconColor: Brand.orange, title: 'Sponsored'),
              ),
              SliverToBoxAdapter(child: ProductRail(products: app.sponsored)),
            ],
            if (app.deals.isNotEmpty) ...[
              const SliverToBoxAdapter(
                child: SectionTitle(icon: Icons.local_offer_outlined, iconColor: Brand.red, title: 'Top Deals'),
              ),
              SliverToBoxAdapter(child: ProductRail(products: app.deals)),
            ],
            if (again.isNotEmpty) ...[
              const SliverToBoxAdapter(
                child: SectionTitle(icon: Icons.replay_rounded, title: 'Order Again'),
              ),
              SliverToBoxAdapter(child: ProductRail(products: again)),
            ],
            SliverToBoxAdapter(
              child: SectionTitle(
                icon: Icons.local_fire_department,
                iconColor: Brand.orange,
                title: 'Popular Items',
                trailingLabel: 'View All',
                onTrailing: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SearchScreen(showAll: true))),
              ),
            ),
            SliverToBoxAdapter(child: ProductRail(products: app.popular)),
            if (app.recommended.isNotEmpty) ...[
              SliverToBoxAdapter(
                child: SectionTitle(
                  icon: Icons.thumb_up_alt_outlined,
                  title: 'Recommended for You',
                  trailingLabel: 'View All',
                  onTrailing: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SearchScreen(showAll: true))),
                ),
              ),
              SliverToBoxAdapter(child: ProductRail(products: app.recommended)),
            ],
            SliverToBoxAdapter(
              child: SectionTitle(
                icon: Icons.grid_view_rounded,
                title: 'All Products',
                trailingLabel: 'Filter & Sort',
                onTrailing: () => push(const SearchScreen(showAll: true)),
              ),
            ),
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              sliver: SliverGrid.builder(
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  mainAxisExtent: 290,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                ),
                itemCount: app.products.length,
                itemBuilder: (_, i) => FadeSlideIn(
                  delay: FadeSlideIn.stagger(i % 4, stepMs: 70),
                  child: ProductCard(product: app.products[i]),
                ),
              ),
            ),
            const SliverToBoxAdapter(child: SizedBox(height: 96)), // room for the floating cart bar
          ],
        ),
      ),
    );
  }
}

class _CategoryStrip extends StatelessWidget {
  final List<Category> categories;
  const _CategoryStrip({required this.categories});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 120,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 18, 16, 6),
        scrollDirection: Axis.horizontal,
        itemCount: categories.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (context, i) {
          final c = categories[i];
          return FadeSlideIn(
            delay: FadeSlideIn.stagger(i, stepMs: 70),
            offset: const Offset(0.3, 0),
            child: CategoryTile(
              category: c,
              highlighted: i == 0,
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => CategoryProductsScreen(categoryId: c.id))),
            ),
          );
        },
      ),
    );
  }
}

class CategoryTile extends StatelessWidget {
  final Category category;
  final bool highlighted;
  final VoidCallback onTap;
  const CategoryTile({super.key, required this.category, required this.onTap, this.highlighted = false});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Container(
        width: 86,
        decoration: BoxDecoration(
          color: highlighted ? Brand.peach : Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: highlighted ? Brand.orange : Brand.border, width: highlighted ? 1.5 : 1),
          boxShadow: [BoxShadow(color: Brand.brown.withValues(alpha: 0.06), blurRadius: 8, offset: const Offset(0, 3))],
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(category.emoji, style: const TextStyle(fontSize: 34)),
            const SizedBox(height: 6),
            Text(category.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
          ],
        ),
      ),
    );
  }
}

/// Horizontal row of product cards.
class ProductRail extends StatelessWidget {
  final List<Product> products;
  const ProductRail({super.key, required this.products});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 262,
      child: ListView.separated(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        scrollDirection: Axis.horizontal,
        itemCount: products.length,
        separatorBuilder: (_, _) => const SizedBox(width: 10),
        itemBuilder: (_, i) => FadeSlideIn(
          delay: FadeSlideIn.stagger(i, stepMs: 80),
          offset: const Offset(0.25, 0),
          child: SizedBox(width: 168, child: ProductCard(product: products[i], showDescription: false)),
        ),
      ),
    );
  }
}

String greeting() {
  final h = DateTime.now().hour;
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/// Small row of service promises under the header (store open, fast delivery, COD, quality).
class _PromiseStrip extends StatelessWidget {
  final bool isOpen;
  const _PromiseStrip({required this.isOpen});

  @override
  Widget build(BuildContext context) {
    final items = [
      (Icons.circle, isOpen ? 'Store Open' : 'Store Closed', isOpen ? Brand.green : Brand.red),
      (Icons.bolt_rounded, 'Fast Delivery', Brand.orangeDark),
      (Icons.payments_outlined, 'Cash on Delivery', Brand.brownMid),
      (Icons.verified_outlined, 'Quality Products', Brand.green),
    ];
    return SizedBox(
      height: 46,
      child: ListView.separated(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
        scrollDirection: Axis.horizontal,
        itemCount: items.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (_, i) {
          final (icon, label, color) = items[i];
          return FadeSlideIn(
            delay: FadeSlideIn.stagger(i, stepMs: 70),
            offset: const Offset(0.3, 0),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: Brand.border),
              ),
              child: Row(
                children: [
                  i == 0 ? Pulse(scale: 1.4, child: Icon(icon, size: 10, color: color)) : Icon(icon, size: 16, color: color),
                  const SizedBox(width: 6),
                  Text(label, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700)),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
