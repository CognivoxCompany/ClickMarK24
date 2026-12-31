import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'franchise_screen.dart';
import 'order_details_screen.dart';
import 'orders_screen.dart';

/// One row on the Notifications page.
class AppNotification {
  final IconData icon;
  final Color color;
  final String title;
  final String text;
  final DateTime at;
  final bool unread;
  final VoidCallback? onTap;
  const AppNotification({
    required this.icon,
    required this.color,
    required this.title,
    required this.text,
    required this.at,
    this.unread = false,
    this.onTap,
  });
}

const _statusText = {
  'Placed': ('Order placed', 'We have received your order. The store will confirm it soon.', Icons.receipt_long, Brand.orange),
  'Accepted': ('Order accepted', 'The store has accepted your order.', Icons.thumb_up_alt_outlined, Color(0xFF2563EB)),
  'Preparing': ('Being prepared', 'Your order is being packed.', Icons.inventory_2_outlined, Color(0xFF9333EA)),
  'Picked Up': ('Picked up', 'Your delivery partner has picked up the order.', Icons.shopping_bag_outlined, Color(0xFF0891B2)),
  'Out for Delivery': ('Out for delivery', 'Your order is on the way. Keep your phone nearby.', Icons.delivery_dining, Brand.orangeDark),
  'Delivered': ('Delivered', 'Enjoy your order! Thank you for choosing Click Mart 24.', Icons.check_circle_outline, Brand.green),
  'Rejected': ('Order rejected', 'Sorry, the store could not take this order.', Icons.cancel_outlined, Brand.red),
  'Cancelled': ('Order cancelled', 'Your order has been cancelled.', Icons.cancel_outlined, Brand.red),
};

/// Order updates (from each order's status history) plus store news, newest first.
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  bool _ordersOnly = false;
  late final AppState _app; // read in initState: dispose() can't look it up

  @override
  void dispose() {
    _app.loadInbox(); // the news is read now: the bell's dot goes away
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    _app = context.read<AppState>();
    // Opening the page marks everything as read (the bell's red dot goes away).
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      _app.markNotificationsSeen();
      await _app.loadInbox();
      await _app.markStoreNotificationsRead();
    });
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    void push(Widget w) => Navigator.push(context, MaterialPageRoute(builder: (_) => w));
    final seen = app.notificationsSeenAt;
    final now = DateTime.now();

    final list = <AppNotification>[
      for (final o in app.orders)
        for (final e in o.history)
          if (_statusText[e.status] case (final title, final text, final icon, final color))
            AppNotification(
              icon: icon,
              color: color,
              title: '$title · #${o.id}',
              text: e.status == 'Out for Delivery' && o.deliveryPersonName != null
                  ? '${o.deliveryPersonName} is on the way with your order.'
                  : (e.note?.isNotEmpty ?? false)
                  ? '$text (${e.note})'
                  : text,
              at: e.at,
              unread: seen == null || e.at.isAfter(seen),
              onTap: () => push(OrderDetailsScreen(orderId: o.id)),
            ),
      if (!_ordersOnly) ...[
        for (final n in app.storeNotifications)
          AppNotification(
            icon: switch (n.type) {
              'offer' => Icons.local_offer_outlined,
              'alert' => Icons.warning_amber_rounded,
              _ => Icons.campaign_outlined,
            },
            color: switch (n.type) {
              'offer' => Brand.green,
              'alert' => Brand.red,
              _ => const Color(0xFF2563EB),
            },
            title: n.title,
            text: n.message,
            at: n.at,
            unread: !n.read,
          ),
        if (app.settings.freeDeliveryAbove > 0 && !app.settings.deliveryIncluded)
          AppNotification(
            icon: Icons.local_shipping_outlined,
            color: Brand.green,
            title: 'Free delivery above ${rupees(app.settings.freeDeliveryAbove)}',
            text: 'Add a little more to your cart and skip the delivery charge.',
            at: now.subtract(const Duration(hours: 3)),
          ),
        AppNotification(
          icon: Icons.storefront_outlined,
          color: Brand.brownMid,
          title: 'Become a franchise partner',
          text: 'Start your own Click Mart 24 outlet. Tap to apply.',
          at: now.subtract(const Duration(days: 1, hours: 2)),
          onTap: () => push(const FranchiseScreen()),
        ),
        AppNotification(
          icon: Icons.waving_hand_outlined,
          color: Brand.amber,
          title: 'Welcome to Click Mart 24 🛍️',
          text: 'Everything you need, delivered to your door. Cash on Delivery.',
          at: now.subtract(const Duration(days: 2)),
        ),
      ],
    ]..sort((a, b) => b.at.compareTo(a.at));

    // Group by day: Today / Yesterday / date.
    String dayLabel(DateTime d) {
      final today = DateTime(now.year, now.month, now.day);
      final day = DateTime(d.year, d.month, d.day);
      if (day == today) return 'Today';
      if (day == today.subtract(const Duration(days: 1))) return 'Yesterday';
      return formatDateTime(d).split(',').first;
    }

    final rows = <Widget>[];
    String? lastDay;
    for (final (i, n) in list.indexed) {
      final label = dayLabel(n.at);
      if (label != lastDay) {
        rows.add(
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 14, 20, 6),
            child: Text(
              label,
              style: const TextStyle(fontWeight: FontWeight.w800, color: Brand.muted, letterSpacing: 0.3),
            ),
          ),
        );
        lastDay = label;
      }
      rows.add(FadeSlideIn(key: ValueKey('$_ordersOnly-$i'), delay: FadeSlideIn.stagger(i, stepMs: 50), child: _NotificationTile(n)));
    }

    return Scaffold(
      body: Column(
        children: [
          const BrandHeader(),
          PageHeading(
            icon: Icons.notifications_none_rounded,
            title: 'Notifications',
            subtitle: 'Order updates and offers',
            trailing: SegmentedButton<bool>(
              showSelectedIcon: false,
              style: SegmentedButton.styleFrom(
                visualDensity: VisualDensity.compact,
                selectedBackgroundColor: Brand.orange,
                selectedForegroundColor: Colors.white,
              ),
              segments: const [
                ButtonSegment(value: false, label: Text('All')),
                ButtonSegment(value: true, label: Text('Orders')),
              ],
              selected: {_ordersOnly},
              onSelectionChanged: (s) => setState(() => _ordersOnly = s.first),
            ),
          ),
          Expanded(
            child: list.isEmpty
                ? EmptyView(
                    icon: Icons.notifications_off_outlined,
                    title: 'No notifications yet',
                    text: 'Order updates will show up here.',
                    action: SizedBox(
                      width: 220,
                      child: GradientButton(label: 'Order Now', icon: Icons.storefront, onPressed: () => openTab(context, AppTab.home)),
                    ),
                  )
                : ListView(padding: const EdgeInsets.only(bottom: 24), children: rows),
          ),
        ],
      ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  final AppNotification n;
  const _NotificationTile(this.n);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 4),
      child: Material(
        color: n.unread ? const Color(0xFFFFF4E8) : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: n.unread ? Brand.amber.withValues(alpha: 0.6) : Brand.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: n.onTap,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(color: n.color.withValues(alpha: 0.12), shape: BoxShape.circle),
                  child: Icon(n.icon, color: n.color),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(n.title, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                          ),
                          if (n.unread)
                            Container(
                              width: 9,
                              height: 9,
                              decoration: const BoxDecoration(color: Brand.orange, shape: BoxShape.circle),
                            ),
                        ],
                      ),
                      const SizedBox(height: 2),
                      Text(n.text, style: const TextStyle(color: Brand.muted, fontSize: 13)),
                      const SizedBox(height: 4),
                      Text(
                        formatTime(n.at),
                        style: const TextStyle(color: Brand.muted, fontSize: 11.5, fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
