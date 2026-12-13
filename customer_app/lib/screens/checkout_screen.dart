import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'address_form_screen.dart';
import 'addresses_screen.dart' show AddressCard;
import 'cart_screen.dart';
import 'order_placed_screen.dart';
import 'profile_setup_screen.dart';

/// C10 Checkout: contact, address, items, note, Cash on Delivery, Place Order.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _note = TextEditingController();
  bool _placing = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _place(AppState app) async {
    HapticFeedback.heavyImpact();
    final address = app.selectedAddress;
    if (address == null) {
      showError(context, 'Please add a delivery address');
      return;
    }
    setState(() => _placing = true);
    try {
      final id = await app.placeOrder(customerName: address.name, phoneNo: address.phone, address: address, notes: _note.text.trim());
      if (!mounted) return;
      Navigator.pushAndRemoveUntil(context, MaterialPageRoute(builder: (_) => OrderPlacedScreen(orderId: id)), (r) => r.isFirst);
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _placing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final lines = app.cartLines;
    final phone = app.phone ?? '';

    if (lines.isEmpty && !_placing) {
      return const Scaffold(
        body: EmptyView(icon: Icons.shopping_cart_outlined, title: 'Your cart is empty'),
      );
    }

    return Scaffold(
      body: ListView(
        padding: const EdgeInsets.only(bottom: 24),
        children: [
          const BrandHeader(showCart: false, bottom: CheckoutSteps(step: 1)),
          const PageHeading(icon: Icons.shopping_cart_checkout, title: 'Checkout', subtitle: 'Complete your order details'),
          _pad(
            Card(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                child: Row(
                  children: [
                    const Icon(Icons.person_outline, color: Brand.brown),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        app.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                      ),
                    ),
                    const Icon(Icons.phone_outlined, color: Brand.brown, size: 20),
                    const SizedBox(width: 6),
                    Text('+91 $phone', style: const TextStyle(fontWeight: FontWeight.w600)),
                    TextButton(
                      onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ProfileSetupScreen(editing: true))),
                      child: const Text('Edit'),
                    ),
                  ],
                ),
              ),
            ),
          ),
          _pad(
            SectionCard(
              icon: Icons.location_on_outlined,
              title: 'Delivery Address',
              action: TextButton.icon(
                onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AddressFormScreen())),
                icon: const Icon(Icons.add, size: 20),
                label: const Text('Add New'),
              ),
              child: app.addresses.isEmpty
                  ? InkWell(
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AddressFormScreen())),
                      child: Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          border: Border.all(color: Brand.orange, style: BorderStyle.solid),
                          borderRadius: BorderRadius.circular(14),
                          color: Brand.cream,
                        ),
                        child: const Row(
                          children: [
                            Icon(Icons.add_location_alt_outlined, color: Brand.orangeDark),
                            SizedBox(width: 10),
                            Text(
                              'Add a delivery address',
                              style: TextStyle(color: Brand.orangeDark, fontWeight: FontWeight.w700),
                            ),
                          ],
                        ),
                      ),
                    )
                  : Column(
                      children: [
                        for (var i = 0; i < app.addresses.length; i++)
                          AddressCard(index: i, selected: i == app.defaultAddress, onTap: () => app.setDefaultAddress(i).catchError((Object e) {
                            if (context.mounted) showError(context, e);
                          })),
                      ],
                    ),
            ),
          ),
          _pad(
            SectionCard(
              icon: Icons.shopping_bag_outlined,
              title: 'Order Items',
              titleSuffix: '(${lines.length} ${lines.length == 1 ? 'Item' : 'Items'})',
              action: TextButton.icon(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.shopping_cart_outlined, size: 20),
                label: const Text('Edit Cart'),
              ),
              child: Column(
                children: [
                  for (final l in lines)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        children: [
                          ProductImage(product: l.product, width: 64, height: 54, radius: 8),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(l.product.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                                Text('Qty: ${l.qty} × ${rupees(l.product.price)}', style: const TextStyle(color: Brand.muted)),
                              ],
                            ),
                          ),
                          Text(rupees(l.product.price * l.qty), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
          _pad(
            SectionCard(
              icon: Icons.edit_note,
              title: 'Order Note',
              titleSuffix: '(Optional)',
              child: TextField(
                controller: _note,
                maxLines: 2,
                minLines: 1,
                maxLength: 200,
                decoration: const InputDecoration(hintText: 'Any special instruction (e.g. less sugar, ring the bell)', counterText: ''),
              ),
            ),
          ),
          _pad(
            SectionCard(
              icon: Icons.account_balance_wallet_outlined,
              title: 'Payment Method',
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Brand.peach.withValues(alpha: 0.6),
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: Brand.orange),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.radio_button_checked, color: Brand.orange),
                    SizedBox(width: 12),
                    Icon(Icons.payments_outlined, color: Brand.brown, size: 30),
                    SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Cash on Delivery (COD)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                          Text('Pay when you receive your order', style: TextStyle(color: Brand.muted)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          _pad(PriceSummary(app: app)),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
            child: Pulse(
              scale: 1.03,
              child: GradientButton(
                label: 'Place Order (COD)  ·  ${rupees(app.cartTotal)}',
                icon: Icons.check_circle_outline,
                height: 58,
                loading: _placing,
                onPressed: app.addresses.isEmpty || !app.canCheckout ? null : () => _place(app),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _pad(Widget child) => Padding(padding: const EdgeInsets.fromLTRB(16, 6, 16, 6), child: child);
}

/// Cart → Checkout → Order Placed progress in the header.
class CheckoutSteps extends StatelessWidget {
  final int step; // 0 cart, 1 checkout, 2 placed
  const CheckoutSteps({super.key, required this.step});

  @override
  Widget build(BuildContext context) {
    const labels = ['Cart', 'Checkout', 'Order Placed'];
    Widget dot(int i) {
      final done = i < step;
      final current = i == step;
      return Container(
        width: 26,
        height: 26,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: done ? Brand.amber : (current ? Brand.orange : Colors.white24),
          border: Border.all(color: Colors.white, width: 2),
        ),
        child: Icon(done ? Icons.check : (current ? Icons.location_on : Icons.check), size: 15, color: Colors.white),
      );
    }

    return Column(
      children: [
        Row(
          children: [
            const SizedBox(width: 20),
            dot(0),
            Expanded(child: Container(height: 2, color: step >= 1 ? Brand.amber : Colors.white30)),
            dot(1),
            Expanded(child: Container(height: 2, color: step >= 2 ? Brand.amber : Colors.white30)),
            dot(2),
            const SizedBox(width: 20),
          ],
        ),
        const SizedBox(height: 4),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            for (var i = 0; i < 3; i++)
              Text(
                labels[i],
                style: TextStyle(color: Colors.white, fontWeight: i == step ? FontWeight.w800 : FontWeight.w500),
              ),
          ],
        ),
      ],
    );
  }
}
