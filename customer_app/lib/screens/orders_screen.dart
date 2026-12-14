import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'order_details_screen.dart';

enum _Filter { all, active, completed, cancelled }

/// C13 My Orders (a tab in the main shell): filter tabs, search, order cards.
class OrdersScreen extends StatefulWidget {
  const OrdersScreen({super.key});

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  _Filter _filter = _Filter.all;
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final base = switch (_filter) {
      _Filter.all => app.orders,
      _Filter.active => app.activeOrders,
      _Filter.completed => app.completedOrders,
      _Filter.cancelled => app.cancelledOrders,
    };
    final q = _query.trim().toLowerCase();
    final list = q.isEmpty
        ? base
        : base.where((o) => o.id.toLowerCase().contains(q) || o.items.any((i) => i.name.toLowerCase().contains(q))).toList();

    final tabs = [
      (_Filter.all, 'All Orders', Icons.list_alt, app.orders.length),
      (_Filter.active, 'Active', Icons.local_shipping_outlined, app.activeOrders.length),
      (_Filter.completed, 'Completed', Icons.check_circle_outline, app.completedOrders.length),
      (_Filter.cancelled, 'Cancelled', Icons.cancel_outlined, app.cancelledOrders.length),
    ];

    return Column(
      children: [
        const BrandHeader(showBack: false),
        Expanded(
          child: app.orders.isEmpty
              ? EmptyView(
                  icon: Icons.inventory_2_outlined,
                  title: 'No orders yet',
                  text: 'Your orders will show up here.',
                  action: SizedBox(
                    width: 220,
                    child: GradientButton(label: 'Order Now', icon: Icons.storefront, onPressed: () => app.setTab(AppTab.home.index)),
                  ),
                )
              : RefreshIndicator(
                  color: Brand.orangeDark,
                  onRefresh: app.refresh,
                  child: ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.only(bottom: 24),
                    children: [
                      const PageHeading(
                        icon: Icons.inventory_2_outlined,
                        title: 'My Orders',
                        subtitle: 'Track, manage and view your past orders',
                      ),
                      SizedBox(
                        height: 46,
                        child: ListView.separated(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          scrollDirection: Axis.horizontal,
                          itemCount: tabs.length,
                          separatorBuilder: (_, _) => const SizedBox(width: 8),
                          itemBuilder: (_, i) {
                            final (f, label, icon, count) = tabs[i];
                            final sel = f == _filter;
                            return InkWell(
                              onTap: () => setState(() => _filter = f),
                              borderRadius: BorderRadius.circular(14),
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 14),
                                alignment: Alignment.center,
                                decoration: BoxDecoration(
                                  gradient: sel ? Brand.orangeGradient : null,
                                  color: sel ? null : Colors.white,
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(color: sel ? Colors.transparent : Brand.border),
                                ),
                                child: Row(
                                  children: [
                                    if (!sel) ...[Icon(icon, size: 20), const SizedBox(width: 6)],
                                    Text(
                                      '$label ($count)',
                                      style: TextStyle(fontWeight: FontWeight.w700, color: sel ? Colors.white : Brand.text),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
                        child: SearchField(hint: 'Search by Order ID or Product...', onChanged: (v) => setState(() => _query = v)),
                      ),
                      if (list.isEmpty)
                        const Padding(
                          padding: EdgeInsets.only(top: 30),
                          child: EmptyView(icon: Icons.search_off, title: 'No orders here'),
                        )
                      else
                        for (final (i, o) in list.indexed)
                          FadeSlideIn(
                            key: ValueKey('${_filter.name}_${o.id}'),
                            delay: FadeSlideIn.stagger(i, stepMs: 80),
                            child: Padding(
                              padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
                              child: OrderCard(order: o),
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

class OrderCard extends StatelessWidget {
  final Order order;
  const OrderCard({super.key, required this.order});

  @override
  Widget build(BuildContext context) {
    final app = context.read<AppState>();
    void details() => Navigator.push(context, MaterialPageRoute(builder: (_) => OrderDetailsScreen(orderId: order.id)));
    const maxThumbs = 3;
    final extra = order.items.length - maxThumbs;

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: details,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text('Order ID: ${order.id}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                            ),
                            CopyIcon(value: order.id),
                          ],
                        ),
                        Text(formatDateTime(order.createdAt), style: const TextStyle(color: Brand.muted, fontSize: 13)),
                      ],
                    ),
                  ),
                  OrderStatusBadge(order.status),
                ],
              ),
              const Divider(height: 20, color: Brand.border),
              Row(
                children: [
                  for (final i in order.items.take(maxThumbs))
                    if (app.productById(i.productId) case final p?)
                      Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ProductImage(product: p, width: 64, height: 52, radius: 10),
                      ),
                  if (extra > 0)
                    Container(
                      width: 50,
                      height: 52,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(color: Brand.creamDeep, borderRadius: BorderRadius.circular(10)),
                      child: Text(
                        '+$extra\nMore',
                        textAlign: TextAlign.center,
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
                      ),
                    ),
                  const Spacer(),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      const Text('Total Amount', style: TextStyle(fontSize: 13)),
                      Text(rupees(order.total), style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w900)),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  const Icon(Icons.account_balance_wallet_outlined, size: 20, color: Brand.brownMid),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      order.isOnlinePayment ? (order.isPaid ? 'Paid online' : 'Online payment') : 'Cash on Delivery',
                      style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: order.isOnlinePayment && order.isPaid ? Brand.green : null),
                    ),
                  ),
                  if (order.isActive)
                    _SmallBtn(label: 'Track', icon: Icons.person_pin_circle_outlined, filled: true, onTap: details)
                  else if (order.status == 'Delivered')
                    _SmallBtn(
                      label: 'Reorder',
                      icon: Icons.refresh,
                      onTap: () {
                        final n = app.reorder(order);
                        showToast(context, n == 0 ? 'These items are out of stock' : 'Items added to cart');
                        if (n > 0) openTab(context, AppTab.cart);
                      },
                    ),
                  const SizedBox(width: 8),
                  _SmallBtn(label: 'Details', icon: Icons.visibility_outlined, onTap: details),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SmallBtn extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool filled;
  final VoidCallback onTap;
  const _SmallBtn({required this.label, required this.icon, required this.onTap, this.filled = false});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(20),
      child: Container(
        height: 38,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          gradient: filled ? Brand.orangeGradient : null,
          borderRadius: BorderRadius.circular(20),
          border: filled ? null : Border.all(color: Brand.orangeDark),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 18, color: filled ? Colors.white : Brand.brownDark),
            const SizedBox(width: 4),
            Text(
              label,
              style: TextStyle(fontWeight: FontWeight.w700, color: filled ? Colors.white : Brand.brownDark),
            ),
          ],
        ),
      ),
    );
  }
}

/// Status with an icon, as on the My Orders and Order Details mockups.
class OrderStatusBadge extends StatelessWidget {
  final String status;
  const OrderStatusBadge(this.status, {super.key});

  @override
  Widget build(BuildContext context) {
    final (bg, fg, icon) = switch (status) {
      'Delivered' => (Brand.greenLight, Brand.green, Icons.check_circle_outline),
      'Out for Delivery' || 'Picked Up' => (Brand.greenLight, Brand.green, Icons.local_shipping_outlined),
      'Cancelled' || 'Rejected' => (const Color(0xFFFFE4E6), Brand.red, Icons.cancel),
      'Preparing' => (const Color(0xFFFFEDD5), Brand.orangeDark, Icons.coffee_maker_outlined),
      'Accepted' => (const Color(0xFFE0F2FE), const Color(0xFF075985), Icons.storefront_outlined),
      _ => (const Color(0xFFFEF3C7), const Color(0xFF92400E), Icons.schedule),
    };
    return Pill(text: status, icon: icon, bg: bg, fg: fg, fontSize: 13);
  }
}

/// Payment status of an order: Paid / Pending (COD before delivery) / Failed / Refunded.
class PaymentStatusPill extends StatelessWidget {
  final Order order;
  const PaymentStatusPill({super.key, required this.order});

  @override
  Widget build(BuildContext context) {
    final (text, bg, fg) = switch (order.paymentStatus) {
      'paid' => ('Paid', Brand.greenLight, Brand.green),
      'refunded' => ('Refunded', const Color(0xFFE0F2FE), const Color(0xFF075985)),
      'failed' => ('Failed', const Color(0xFFFFE4E6), Brand.red),
      _ => (order.isOnlinePayment ? 'Pending' : 'Pay on delivery', const Color(0xFFFEF3C7), const Color(0xFF92400E)),
    };
    return Pill(text: text, bg: bg, fg: fg, fontSize: 12);
  }
}

String formatDateTime(DateTime d) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return '${d.day.toString().padLeft(2, '0')} ${months[d.month - 1]} ${d.year}, ${formatTime(d)}';
}

String formatTime(DateTime d) {
  final h = d.hour % 12 == 0 ? 12 : d.hour % 12;
  return '${h.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')} ${d.hour < 12 ? 'AM' : 'PM'}';
}
