import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/reviews.dart';
import 'orders_screen.dart' show OrderStatusBadge, PaymentStatusPill, formatDateTime, formatTime;
import 'support_chat_screen.dart';

/// C14 Order Details & tracking.
class OrderDetailsScreen extends StatelessWidget {
  final String orderId;
  const OrderDetailsScreen({super.key, required this.orderId});

  Future<void> _cancel(BuildContext context, AppState app, Order o) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Cancel this order?'),
        content: const Text('You can cancel only until the store accepts the order.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Keep Order')),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Cancel Order', style: TextStyle(color: Brand.red)),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await app.cancelOrder(o);
      if (context.mounted) showToast(context, 'Order cancelled');
    } catch (e) {
      if (context.mounted) showError(context, e);
    }
  }

  Future<void> _askToCancel(BuildContext context, AppState app, Order o) async {
    final reason = await showDialog<String>(context: context, builder: (_) => const _CancelReasonDialog());
    if (reason == null) return;
    try {
      await app.requestCancel(o, reason);
      if (context.mounted) showToast(context, 'Request sent to the store');
    } catch (e) {
      if (context.mounted) showError(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final o = app.orderById(orderId);
    if (o == null) {
      return const Scaffold(
        body: EmptyView(icon: Icons.search_off, title: 'Order not found'),
      );
    }
    void help() => Navigator.push(context, MaterialPageRoute(builder: (_) => const SupportChatScreen()));

    return Scaffold(
      body: ListView(
        padding: const EdgeInsets.only(bottom: 28),
        children: [
          BrandHeader(
            trailing: Padding(
              padding: const EdgeInsets.only(right: 8),
              child: OutlinedButton.icon(
                onPressed: help,
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 38),
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white70),
                  padding: const EdgeInsets.symmetric(horizontal: 12),
                ),
                icon: const Icon(Icons.headset_mic_outlined, size: 20),
                label: const Text('Help'),
              ),
            ),
          ),
          const PageHeading(
            icon: Icons.assignment_outlined,
            title: 'Order Details',
            subtitle: 'View order details and track your delivery',
          ),
          _pad(
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Flexible(
                                child: Text('Order ID: ${o.id}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                              ),
                              CopyIcon(value: o.id),
                            ],
                          ),
                          Text('Placed on: ${formatDateTime(o.createdAt)}', style: const TextStyle(color: Brand.muted)),
                        ],
                      ),
                    ),
                    o.isActive ? Pulse(scale: 1.05, child: OrderStatusBadge(o.status)) : OrderStatusBadge(o.status),
                  ],
                ),
              ),
            ),
          ),
          _pad(
            SectionCard(
              icon: Icons.location_on_outlined,
              title: 'Order Tracking',
              child: Column(
                children: [
                  _Stepper(order: o),
                  if (o.cancelRequest != null && o.isActive) ...[const SizedBox(height: 14), _CancelRequestNote(o.cancelRequest!)],
                  if (o.deliveryPersonName != null && o.isActive) ...[
                    const SizedBox(height: 14),
                    _DeliveryPartner(name: o.deliveryPersonName!, phone: o.deliveryPersonPhone ?? ''),
                  ],
                ],
              ),
            ),
          ),
          _pad(
            SectionCard(
              icon: Icons.shopping_cart_outlined,
              title: 'Ordered Items (${o.itemCount})',
              child: Column(
                children: [
                  for (final i in o.items)
                    Container(
                      padding: const EdgeInsets.symmetric(vertical: 8),
                      decoration: const BoxDecoration(
                        border: Border(bottom: BorderSide(color: Color(0xFFF3E8DC))),
                      ),
                      child: Row(
                        children: [
                          if (app.productById(i.productId) case final p?) ...[
                            ProductImage(product: p, width: 72, height: 56, radius: 8),
                            const SizedBox(width: 12),
                          ],
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(i.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                                if (i.comboName != null)
                                  Text(i.comboName!, style: const TextStyle(color: Brand.orangeDark, fontWeight: FontWeight.w600)),
                                Text('Qty: ${i.qty}', style: const TextStyle(color: Brand.muted)),
                              ],
                            ),
                          ),
                          Text(rupees(i.total), style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
                        ],
                      ),
                    ),
                ],
              ),
            ),
          ),
          _pad(
            SectionCard(
              icon: Icons.location_on_outlined,
              title: 'Delivery Address',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(o.customerName, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                  Text(o.address.full),
                  const SizedBox(height: 6),
                  Row(children: [const Icon(Icons.phone_outlined, size: 18), const SizedBox(width: 6), Text('+91 ${o.phone}')]),
                  if (o.notes.isNotEmpty) ...[
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(color: Brand.cream, borderRadius: BorderRadius.circular(10)),
                      child: Text('Note: ${o.notes}', style: const TextStyle(fontStyle: FontStyle.italic)),
                    ),
                  ],
                ],
              ),
            ),
          ),
          _pad(
            SectionCard(
              icon: Icons.receipt_long_outlined,
              title: 'Payment Summary',
              child: Column(
                children: [
                  SummaryRow('Item Total (${o.itemCount} Items)', rupees(o.subtotal)),
                  SummaryRow('Delivery Charge', o.deliveryCharge == 0 ? 'FREE' : rupees(o.deliveryCharge)),
                  for (final c in o.surcharges) SummaryRow(c.name, rupees(c.amount)),
                  if (o.discount > 0) SummaryRow('Coupon (${o.couponCode})', '– ${rupees(o.discount)}', color: Brand.green),
                  const SizedBox(height: 4),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 2),
                    decoration: BoxDecoration(color: Brand.peach, borderRadius: BorderRadius.circular(12)),
                    child: SummaryRow('Total Amount', rupees(o.total), bold: true),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Icon(o.isOnlinePayment ? Icons.account_balance_outlined : Icons.payments_outlined, color: Brand.brown),
                      const SizedBox(width: 8),
                      Expanded(child: Text(o.paymentLabel, style: const TextStyle(fontWeight: FontWeight.w700))),
                      PaymentStatusPill(order: o),
                    ],
                  ),
                  if (o.isOnlinePayment && o.isPaid && o.isClosed)
                    const Padding(
                      padding: EdgeInsets.only(top: 8),
                      child: Text(
                        'This order was cancelled after payment. The store will refund the amount to your original payment method.',
                        style: TextStyle(color: Brand.muted),
                      ),
                    ),
                ],
              ),
            ),
          ),
          if (o.status == 'Delivered')
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
              child: RateItems(order: o),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
            child: Row(
              children: [
                if (o.canCancel || o.canRequestCancel) ...[
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () => o.canCancel ? _cancel(context, app, o) : _askToCancel(context, app, o),
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size.fromHeight(54),
                        foregroundColor: Brand.red,
                        side: const BorderSide(color: Brand.red),
                      ),
                      icon: const Icon(Icons.cancel_outlined),
                      label: Text(o.canCancel ? 'Cancel Order' : 'Ask to Cancel'),
                    ),
                  ),
                  const SizedBox(width: 10),
                ],
                Expanded(
                  child: GradientButton(
                    label: 'Reorder',
                    icon: Icons.refresh,
                    onPressed: () {
                      final n = app.reorder(o);
                      showToast(context, n == 0 ? 'These items are out of stock' : 'Items added to cart');
                      if (n > 0) openTab(context, AppTab.cart);
                    },
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _pad(Widget child) => Padding(padding: const EdgeInsets.fromLTRB(16, 6, 16, 6), child: child);
}

/// Horizontal tracker: Placed → Accepted → Preparing → Picked Up → Out for Delivery → Delivered.
class _Stepper extends StatelessWidget {
  final Order order;
  const _Stepper({required this.order});

  static const _steps = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered'];

  DateTime? _timeOf(String s) => order.history.where((h) => h.status == s).firstOrNull?.at;

  @override
  Widget build(BuildContext context) {
    if (order.isClosed) {
      return Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: const Color(0xFFFFE4E6), borderRadius: BorderRadius.circular(12)),
        child: Row(
          children: [
            const Icon(Icons.cancel, color: Brand.red, size: 28),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                'This order was ${order.status.toLowerCase()}. Contact the store if you have any questions.',
                style: const TextStyle(color: Brand.red, fontWeight: FontWeight.w600),
              ),
            ),
          ],
        ),
      );
    }
    final reached = _steps.indexOf(order.status);
    final done = order.status == 'Delivered';
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < _steps.length; i++)
          Expanded(
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(child: Container(height: 3, color: i == 0 ? Colors.transparent : (i <= reached ? Brand.green : Brand.border))),
                    _dot(i, reached, done),
                    Expanded(
                      child: Container(
                        height: 3,
                        color: i == _steps.length - 1 ? Colors.transparent : (i < reached ? Brand.green : Brand.border),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  _steps[i],
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 11.5,
                    height: 1.15,
                    fontWeight: FontWeight.w700,
                    color: i == reached && !done ? Brand.orangeDark : (i <= reached ? Brand.text : Brand.muted),
                  ),
                ),
                if (_timeOf(_steps[i]) case final t?)
                  Text(
                    formatTime(t),
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 10.5, color: Brand.muted),
                  ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _dot(int i, int reached, bool done) {
    final current = i == reached && !done;
    if (current) {
      return RippleRing(
        size: 34,
        child: Container(
          width: 34,
          height: 34,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: Brand.orangeGradient,
            boxShadow: [BoxShadow(color: Brand.orange.withValues(alpha: 0.4), blurRadius: 8)],
          ),
          child: const Icon(Icons.local_shipping, color: Colors.white, size: 18),
        ),
      );
    }
    final ok = i <= reached;
    return Container(
      width: 28,
      height: 28,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: ok ? Brand.green : Colors.white,
        border: Border.all(color: ok ? Brand.green : Brand.border, width: 2),
      ),
      child: ok ? const Icon(Icons.check, color: Colors.white, size: 18) : null,
    );
  }
}

class _DeliveryPartner extends StatelessWidget {
  final String name;
  final String phone;
  const _DeliveryPartner({required this.name, required this.phone});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFFDEBCF),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Brand.amber),
      ),
      child: Row(
        children: [
          const CircleAvatar(
            radius: 26,
            backgroundColor: Brand.orange,
            child: Icon(Icons.delivery_dining, color: Colors.white, size: 30),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                const Text('Delivery Partner', style: TextStyle(color: Brand.muted)),
              ],
            ),
          ),
          _RoundAction(
            icon: Icons.call_outlined,
            label: 'Call',
            onTap: () => launchUrl(Uri(scheme: 'tel', path: phone)),
          ),
          const SizedBox(width: 8),
          _RoundAction(
            icon: Icons.sms_outlined,
            label: 'SMS',
            onTap: () => launchUrl(Uri(scheme: 'sms', path: phone)),
          ),
        ],
      ),
    );
  }
}

class _RoundAction extends StatelessWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;
  const _RoundAction({required this.icon, required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: Container(
        height: 40,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: Brand.orangeDark),
        ),
        child: Row(
          children: [
            Icon(icon, size: 18, color: Brand.brownDark),
            const SizedBox(width: 4),
            Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
          ],
        ),
      ),
    );
  }
}

/// Asks why the order should be cancelled; returns the reason (may be empty), or null when closed.
class _CancelReasonDialog extends StatefulWidget {
  const _CancelReasonDialog();

  @override
  State<_CancelReasonDialog> createState() => _CancelReasonDialogState();
}

class _CancelReasonDialogState extends State<_CancelReasonDialog> {
  final _reason = TextEditingController();

  @override
  void dispose() {
    _reason.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const Text('Ask to cancel?'),
    content: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('The store has already accepted this order, so it will decide. You will get a notification.'),
        const SizedBox(height: 12),
        TextField(
          controller: _reason,
          maxLength: 200,
          minLines: 1,
          maxLines: 3,
          textCapitalization: TextCapitalization.sentences,
          decoration: const InputDecoration(hintText: 'Reason (optional)'),
        ),
      ],
    ),
    actions: [
      TextButton(onPressed: () => Navigator.pop(context), child: const Text('Keep Order')),
      TextButton(
        onPressed: () => Navigator.pop(context, _reason.text),
        child: const Text('Send Request', style: TextStyle(color: Brand.red)),
      ),
    ],
  );
}

class _CancelRequestNote extends StatelessWidget {
  final CancelRequest request;
  const _CancelRequestNote(this.request);

  @override
  Widget build(BuildContext context) {
    final declined = request.status == 'declined';
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: declined ? const Color(0xFFFFE4E6) : const Color(0xFFFFF4E0),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(declined ? Icons.block : Icons.hourglass_top_rounded, color: declined ? Brand.red : Brand.orangeDark),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              declined
                  ? 'The store could not cancel this order.${request.note.isEmpty ? '' : ' ${request.note}'}'
                  : 'You asked to cancel this order. The store will answer soon.',
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}
