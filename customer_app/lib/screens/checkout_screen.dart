import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:razorpay_flutter/razorpay_flutter.dart';

import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/coupon_box.dart';
import 'address_form_screen.dart';
import 'addresses_screen.dart' show AddressCard;
import 'cart_screen.dart';
import 'order_placed_screen.dart';
import 'profile_setup_screen.dart';

/// C10 Checkout: contact, address, items, note, payment method (Cash on Delivery or Pay online with Razorpay), Place Order.
class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

enum PayMethod { cod, online }

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _note = TextEditingController();
  final _razorpay = Razorpay();
  bool _placing = false;
  PayMethod? _picked; // null until the customer taps an option
  String? _razorpayOrderId; // the payment in progress

  /// The chosen method, or the one that is available when the store switched the other off.
  bool _payOnlineSelected(AppState app) {
    final s = app.settings;
    if (!s.onlinePaymentAvailable) return false;
    return !s.codAvailable || _picked == PayMethod.online;
  }

  @override
  void initState() {
    super.initState();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _onPaymentSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _onPaymentError);
    _razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, _onExternalWallet);
  }

  @override
  void dispose() {
    _razorpay.clear();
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
    if (_payOnlineSelected(app)) return _payOnline(app, address);
    setState(() => _placing = true);
    try {
      final id = await app.placeOrder(customerName: address.name, phoneNo: address.phone, address: address, notes: _note.text.trim());
      if (!mounted) return;
      _openPlaced(id);
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _placing = false);
    }
  }

  void _openPlaced(String id) =>
      Navigator.pushAndRemoveUntil(context, MaterialPageRoute(builder: (_) => OrderPlacedScreen(orderId: id)), (r) => r.isFirst);

  /// Online: the server prices the cart and opens a Razorpay order; Razorpay Checkout takes the payment;
  /// the server verifies the signature and only then places the order.
  Future<void> _payOnline(AppState app, Address address) async {
    setState(() => _placing = true);
    try {
      final p = await app.startOnlinePayment(address: address, notes: _note.text.trim());
      if (!mounted) return;
      _razorpayOrderId = '${p['razorpayOrderId']}';
      _razorpay.open({
        'key': '${p['keyId']}',
        'order_id': _razorpayOrderId,
        'amount': p['amount'],
        'currency': p['currency'] ?? 'INR',
        'name': app.settings.storeName,
        'description': 'Food order',
        'prefill': {
          'contact': '${p['phone'] ?? app.phone ?? ''}',
          if ('${p['email'] ?? ''}'.isNotEmpty) 'email': '${p['email']}',
          if ('${p['name'] ?? ''}'.isNotEmpty) 'name': '${p['name']}',
        },
        'theme': {'color': '#E07B2C'},
        'retry': {'enabled': true, 'max_count': 3},
      });
      // _placing stays on until Razorpay calls back.
    } catch (e) {
      if (mounted) {
        setState(() => _placing = false);
        showError(context, e);
      }
    }
  }

  Future<void> _onPaymentSuccess(PaymentSuccessResponse r) async {
    final app = context.read<AppState>();
    final orderId = r.orderId ?? _razorpayOrderId;
    if (orderId == null || r.paymentId == null || r.signature == null) {
      _paymentNotConfirmed(app);
      return;
    }
    try {
      final id = await app.verifyOnlinePayment(razorpayOrderId: orderId, paymentId: r.paymentId!, signature: r.signature!);
      if (!mounted) return;
      _openPlaced(id);
    } catch (e) {
      _paymentNotConfirmed(app);
    } finally {
      _razorpayOrderId = null;
      if (mounted) setState(() => _placing = false);
    }
  }

  /// Razorpay took the money but the app couldn't confirm it with the server (network, timeout...).
  /// The server's webhook still places the order, so don't let the customer pay twice.
  void _paymentNotConfirmed(AppState app) {
    app.clearCart();
    if (!mounted) return;
    setState(() => _placing = false);
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        title: const Text('Payment received'),
        content: const Text(
          'We are confirming your payment. Your order will appear in My Orders in a minute. '
          'If it doesn\'t, any amount deducted is refunded automatically.',
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.pop(ctx);
              app.loadOrders().catchError((_) {});
              Navigator.popUntil(context, (r) => r.isFirst);
            },
            child: const Text('OK'),
          ),
        ],
      ),
    );
  }

  void _onPaymentError(PaymentFailureResponse r) {
    final app = context.read<AppState>();
    final cancelled = r.code == Razorpay.PAYMENT_CANCELLED;
    final id = _razorpayOrderId;
    if (id != null) app.reportPaymentFailed(id, cancelled ? 'Cancelled by customer' : (r.message ?? 'Payment failed'));
    _razorpayOrderId = null;
    if (!mounted) return;
    setState(() => _placing = false);
    showError(
      context,
      cancelled
          ? 'Payment cancelled. Your cart is saved; you can try again or choose Cash on Delivery.'
          : 'Payment failed${_failureText(r)}. No order was placed; you can try again or choose Cash on Delivery.',
    );
  }

  String _failureText(PaymentFailureResponse r) {
    final m = r.message ?? '';
    // Razorpay sometimes sends a JSON string as the message.
    if (m.isEmpty || m.trimLeft().startsWith('{')) return '';
    return ': $m';
  }

  void _onExternalWallet(ExternalWalletResponse r) {
    if (!mounted) return;
    setState(() => _placing = false);
    showError(context, 'Please complete the payment in ${r.walletName ?? 'the wallet app'}, or choose another payment option.');
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final lines = app.cartLines;
    final combos = app.comboLines;
    final rows = lines.length + combos.length;
    final phone = app.phone ?? '';
    final online = _payOnlineSelected(app);
    final canPay = app.settings.codAvailable || app.settings.onlinePaymentAvailable;
    final total = rupees(app.cartTotalFor(payOnline: online));

    if (rows == 0 && !_placing) {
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
              titleSuffix: '($rows ${rows == 1 ? 'Item' : 'Items'})',
              action: TextButton.icon(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.shopping_cart_outlined, size: 20),
                label: const Text('Edit Cart'),
              ),
              child: Column(
                children: [
                  for (final c in combos)
                    Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        children: [
                          const SizedBox(width: 64, child: Icon(Icons.redeem_outlined, color: Brand.orangeDark, size: 34)),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(c.title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                                Text(c.items.map((i) => i.name).join(', '), style: const TextStyle(color: Brand.muted)),
                                Text('Qty: ${c.qty} × ${rupees(c.entry.price)}', style: const TextStyle(color: Brand.muted)),
                              ],
                            ),
                          ),
                          Text(rupees(c.total), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                        ],
                      ),
                    ),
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
                                Text(l.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                                Text('Qty: ${l.qty} × ${rupees(l.price)}', style: const TextStyle(color: Brand.muted)),
                              ],
                            ),
                          ),
                          Text(rupees(l.total), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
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
              child: Column(
                children: [
                  if (!canPay) const Text('No payment method is available right now. Please call the store.', style: TextStyle(color: Brand.red)),
                  if (app.settings.codAvailable)
                    _PayOption(
                      icon: Icons.payments_outlined,
                      title: 'Cash on Delivery (COD)',
                      subtitle: 'Pay when you receive your order',
                      selected: !online,
                      onTap: _placing ? null : () => setState(() => _picked = PayMethod.cod),
                    ),
                  if (app.settings.onlinePaymentAvailable) ...[
                    if (app.settings.codAvailable) const SizedBox(height: 10),
                    _PayOption(
                      icon: Icons.account_balance_outlined,
                      title: 'Pay Online',
                      subtitle: 'UPI, cards, netbanking, wallets (Razorpay)',
                      selected: online,
                      onTap: _placing ? null : () => setState(() => _picked = PayMethod.online),
                    ),
                  ],
                ],
              ),
            ),
          ),
          _pad(const CouponBox()),
          _pad(PriceSummary(app: app, payOnline: online)),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
            child: Pulse(
              scale: 1.03,
              child: GradientButton(
                label: online ? 'Pay $total  &  Place Order' : 'Place Order (COD)  ·  $total',
                icon: Icons.check_circle_outline,
                height: 58,
                loading: _placing,
                onPressed: app.addresses.isEmpty || !app.canCheckout || !canPay ? null : () => _place(app),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _pad(Widget child) => Padding(padding: const EdgeInsets.fromLTRB(16, 6, 16, 6), child: child);
}

/// One selectable payment option card.
class _PayOption extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback? onTap;
  const _PayOption({required this.icon, required this.title, required this.subtitle, required this.selected, this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: selected ? Brand.peach.withValues(alpha: 0.6) : Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: selected ? Brand.orange : Brand.creamDeep),
        ),
        child: Row(
          children: [
            Icon(selected ? Icons.radio_button_checked : Icons.radio_button_off, color: selected ? Brand.orange : Brand.muted),
            const SizedBox(width: 12),
            Icon(icon, color: Brand.brown, size: 30),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                  Text(subtitle, style: const TextStyle(color: Brand.muted)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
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
