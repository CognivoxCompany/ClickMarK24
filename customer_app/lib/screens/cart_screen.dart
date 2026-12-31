import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/combos.dart';
import '../widgets/common.dart';
import 'checkout_screen.dart';
import 'home_screen.dart';

/// C9 Cart (a tab in the main shell).
class CartScreen extends StatelessWidget {
  const CartScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final lines = app.cartLines;
    final combos = app.comboLines;
    final rows = lines.length + combos.length;
    final inCart = {for (final l in lines) l.product.id};
    final suggestions = [
      for (final p in {...app.recommended, ...app.deals, ...app.popular})
        if (p.available && !inCart.contains(p.id)) p,
    ].take(6).toList();

    void remove(String id, String name, int qty) {
      HapticFeedback.mediumImpact();
      app.setQty(id, 0);
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text('$name removed'),
            duration: const Duration(seconds: 3),
            action: SnackBarAction(label: 'UNDO', textColor: Brand.amber, onPressed: () => app.addToCart(id, qty)),
          ),
        );
    }

    return Column(
      children: [
        const BrandHeader(showBack: false, showCart: false),
        Expanded(
          child: rows == 0
              ? EmptyView(
                  icon: Icons.shopping_cart_outlined,
                  title: 'Your cart is empty',
                  text: 'Add products you like to get started.',
                  action: SizedBox(
                    width: 220,
                    child: GradientButton(label: 'Start Shopping', icon: Icons.storefront, onPressed: () => app.setTab(AppTab.home.index)),
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.only(bottom: 24),
                  children: [
                    PageHeading(
                      icon: Icons.shopping_cart_outlined,
                      title: 'My Cart',
                      count: '($rows ${rows == 1 ? 'Item' : 'Items'})',
                      subtitle: 'Review your items and proceed to checkout',
                      trailing: OutlinedButton.icon(
                        onPressed: () => _confirmClear(context, app),
                        style: OutlinedButton.styleFrom(
                          minimumSize: const Size(0, 40),
                          foregroundColor: Brand.red,
                          side: const BorderSide(color: Color(0xFFFCA5A5)),
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                        ),
                        icon: const Icon(Icons.delete_outline, size: 20),
                        label: const Text('Clear'),
                      ),
                    ),
                    for (final c in combos)
                      Padding(
                        key: ValueKey(c.key),
                        padding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
                        child: ComboCartCard(line: c),
                      ),
                    for (final (idx, l) in lines.indexed)
                      FadeSlideIn(
                        key: ValueKey(l.key),
                        delay: FadeSlideIn.stagger(idx),
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
                          child: Dismissible(
                            key: ValueKey('cart-${l.key}'),
                            direction: DismissDirection.endToStart,
                            onDismissed: (_) => remove(l.key, l.name, l.qty),
                            background: Container(
                              alignment: Alignment.centerRight,
                              padding: const EdgeInsets.only(right: 24),
                              decoration: BoxDecoration(color: Brand.red, borderRadius: BorderRadius.circular(16)),
                              child: const Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(Icons.delete_outline, color: Colors.white, size: 30),
                                  Text(
                                    'Remove',
                                    style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700),
                                  ),
                                ],
                              ),
                            ),
                            child: Card(
                              child: Padding(
                                padding: const EdgeInsets.all(10),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    InkWell(
                                      onTap: () => openProduct(context, l.product),
                                      child: ProductImage(product: l.product, width: 104, height: 104, radius: 12),
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Row(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Expanded(
                                                child: Text(
                                                  l.name,
                                                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                                                ),
                                              ),
                                              InkWell(
                                                onTap: () => remove(l.key, l.name, l.qty),
                                                child: const Icon(Icons.delete_outline, color: Brand.brownMid),
                                              ),
                                            ],
                                          ),
                                          Text(
                                            l.product.description,
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(color: Brand.muted, fontSize: 12.5),
                                          ),
                                          const SizedBox(height: 4),
                                          PriceRow(product: l.product, size: 17, price: l.price),
                                          const SizedBox(height: 4),
                                          StockLine(l.available, left: l.product.stock),
                                          const SizedBox(height: 6),
                                          Row(
                                            children: [
                                              QtyBox(qty: l.qty, min: 0, max: app.maxFor(l.key), onChanged: (v) => app.setQty(l.key, v)),
                                              const Spacer(),
                                              AnimatedAmount(
                                                l.total,
                                                style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    if (rows == 1 && lines.length == 1)
                      const Padding(
                        padding: EdgeInsets.fromLTRB(16, 0, 16, 4),
                        child: Row(
                          children: [
                            Icon(Icons.swipe_left_outlined, size: 16, color: Brand.muted),
                            SizedBox(width: 6),
                            Text('Tip: swipe an item left to remove it', style: TextStyle(color: Brand.muted, fontSize: 12.5)),
                          ],
                        ),
                      ),
                    if (app.belowMinimum > 0)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 6, 16, 0),
                        child: Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFFF4E0),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: Brand.amber),
                          ),
                          child: Row(
                            children: [
                              const Icon(Icons.info_outline, color: Brand.orangeDark),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Minimum order is ${rupees(app.minOrder)}. Add ${rupees(app.belowMinimum)} more to place your order.',
                                  style: const TextStyle(color: Brand.brownDark, fontWeight: FontWeight.w600),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    if (app.cartHasUnavailable)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 6, 16, 0),
                        child: Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(color: const Color(0xFFFFE4E6), borderRadius: BorderRadius.circular(12)),
                          child: const Row(
                            children: [
                              Icon(Icons.warning_amber_rounded, color: Brand.red),
                              SizedBox(width: 8),
                              Expanded(
                                child: Text('Some items are out of stock, or fewer are left than you chose. Change or remove them to continue.', style: TextStyle(color: Brand.red)),
                              ),
                            ],
                          ),
                        ),
                      ),
                    if (suggestions.isNotEmpty) ...[
                      const SectionTitle(icon: Icons.auto_awesome, title: 'You may also like'),
                      ProductRail(products: suggestions),
                    ],
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                      child: PriceSummary(app: app, payOnline: app.payOnlineByDefault),
                    ),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                      child: Row(
                        children: [
                          Expanded(
                            child: OutlinedButton.icon(
                              onPressed: () => app.setTab(AppTab.home.index),
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size.fromHeight(54),
                                foregroundColor: Brand.text,
                                side: const BorderSide(color: Brand.brown),
                              ),
                              icon: const Icon(Icons.arrow_back),
                              label: const Text('Shop More'),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            flex: 2,
                            child: GradientButton(
                              label: 'Proceed to Checkout',
                              fontSize: 16,
                              onPressed: !app.canCheckout
                                  ? null
                                  : () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CheckoutScreen())),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
        ),
      ],
    );
  }

  Future<void> _confirmClear(BuildContext context, AppState app) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Clear cart?'),
        content: const Text('All items will be removed from your cart.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Clear', style: TextStyle(color: Brand.red)),
          ),
        ],
      ),
    );
    if (ok == true) app.clearCart();
  }
}

/// Item total, delivery charge, extra charges and total, used on Cart and Checkout.
class PriceSummary extends StatelessWidget {
  final AppState app;
  final bool payOnline; // some charges depend on the payment method
  const PriceSummary({super.key, required this.app, required this.payOnline});

  @override
  Widget build(BuildContext context) {
    final s = app.settings;
    final deliveryCharge = app.deliveryChargeFor(payOnline: payOnline);
    final saved = app.cartLines.fold(0, (sum, l) => sum + l.saved);
    final remaining = s.freeDeliveryAbove - app.subtotal;
    return SectionCard(
      icon: Icons.receipt_long_outlined,
      title: 'Price Summary',
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
      child: Column(
        children: [
          SummaryRow('Item Total (${app.cartCount} ${app.cartCount == 1 ? 'Item' : 'Items'})', rupees(app.subtotal)),
          const Divider(height: 1, color: Color(0xFFF3E8DC)),
          SummaryRow(
            'Delivery Charge',
            app.deliveryIncluded
                ? 'Included in price'
                : deliveryCharge == 0
                ? 'FREE'
                : rupees(deliveryCharge),
            color: deliveryCharge == 0 ? Brand.green : null,
          ),
          for (final c in s.extraCharges(payOnline: payOnline)) ...[
            const Divider(height: 1, color: Color(0xFFF3E8DC)),
            SummaryRow(c.name, rupees(c.amount)),
          ],
          if (app.discount > 0) ...[
            const Divider(height: 1, color: Color(0xFFF3E8DC)),
            SummaryRow('Coupon (${app.coupon!.code})', '– ${rupees(app.discount)}', color: Brand.green),
          ],
          if (saved > 0) ...[
            const Divider(height: 1, color: Color(0xFFF3E8DC)),
            SummaryRow('You Save (on MRP)', '– ${rupees(saved)}', color: Brand.green),
          ],
          if (s.freeDeliveryAbove > 0 && !app.deliveryIncluded) _FreeDeliveryBar(subtotal: app.subtotal, target: s.freeDeliveryAbove, remaining: remaining),
          const SizedBox(height: 6),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
            decoration: BoxDecoration(color: Brand.peach, borderRadius: BorderRadius.circular(12)),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(
                children: [
                  const Expanded(
                    child: Text('Total Amount', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                  ),
                  AnimatedAmount(app.cartTotalFor(payOnline: payOnline), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900)),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// "Add ₹30 more for FREE delivery" with a filling progress bar; turns green when reached.
class _FreeDeliveryBar extends StatelessWidget {
  final int subtotal;
  final int target;
  final int remaining;
  const _FreeDeliveryBar({required this.subtotal, required this.target, required this.remaining});

  @override
  Widget build(BuildContext context) {
    final done = remaining <= 0;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                done ? Icons.celebration_outlined : Icons.local_shipping_outlined,
                size: 18,
                color: done ? Brand.green : Brand.orangeDark,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  done ? 'Yay! You get FREE delivery' : 'Add ${rupees(remaining)} more for FREE delivery',
                  style: TextStyle(color: done ? Brand.green : Brand.orangeDark, fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: TweenAnimationBuilder<double>(
              tween: Tween(end: (subtotal / target).clamp(0.0, 1.0)),
              duration: const Duration(milliseconds: 600),
              curve: Curves.easeOutCubic,
              builder: (_, v, _) => LinearProgressIndicator(
                value: v,
                minHeight: 8,
                backgroundColor: Brand.creamDeep,
                color: done ? Brand.green : Brand.orange,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
