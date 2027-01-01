import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../data/push.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'notices_screen.dart';
import 'order_details_screen.dart';
import 'orders_screen.dart';
import 'product_form_screen.dart';
import 'products_screen.dart';
import 'profile_screen.dart';
import 'support_screen.dart';

/// Main screen with the bottom bar: Home, Products, Orders, Profile.
class HomeScreen extends StatefulWidget {
  final Vendor vendor;
  const HomeScreen({super.key, required this.vendor});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with WidgetsBindingObserver {
  int _tab = 0;
  late Vendor _vendor = widget.vendor;
  // Bumped after a product is added or changed, so the other tabs reload.
  int _version = 0;

  // Bumped when a notification arrives, so Home and Orders reload.
  int _news = 0;
  Inbox _inbox = (notices: 0, messages: 0, latestId: null, latestTitle: '');
  bool _inboxLoaded = false;
  Timer? _timer;

  void _changed() => setState(() => _version++);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _checkInbox();
    // Push is the fast way; this also works on phones without it.
    _timer = Timer.periodic(const Duration(seconds: 30), (_) {
      if (WidgetsBinding.instance.lifecycleState != AppLifecycleState.paused) _checkInbox();
    });
    PushService.instance
      ..onReceived = _checkInbox
      ..onOpen = _openPush;
    PushService.instance.register().then((_) {
      final data = PushService.instance.takePending();
      if (data != null) _openPush(data);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    PushService.instance
      ..onReceived = null
      ..onOpen = null;
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) _checkInbox();
  }

  Future<void> _checkInbox() async {
    final Inbox now;
    try {
      now = await Api.instance.inbox();
    } catch (_) {
      return; // the next round tries again
    }
    if (!mounted) return;
    final fresh = _inboxLoaded && now.latestId != null && now.latestId != _inbox.latestId;
    setState(() {
      _inbox = now;
      _inboxLoaded = true;
      if (fresh) _news++;
    });
    if (fresh) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(persist: false, duration: const Duration(seconds: 6), content: Text(now.latestTitle), action: SnackBarAction(label: 'Open', onPressed: () => _open(const NoticesScreen()))));
    }
  }

  Future<void> _open(Widget page) async {
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => page));
    _checkInbox();
  }

  void _openPush(Map<String, dynamic> data) {
    if (!mounted) return;
    final type = '${data['type'] ?? ''}';
    if (type == 'support') {
      _open(const SupportScreen());
    } else if (!openNotice(Navigator.of(context), type: type, orderId: data['orderId'] as String?)) {
      _open(const NoticesScreen());
    }
  }

  @override
  Widget build(BuildContext context) {
    final tabs = [
      DashboardTab(
        key: ValueKey('d$_version-$_news'),
        vendor: _vendor,
        unread: _inbox.notices,
        onNotices: () => _open(const NoticesScreen()),
        onOpenTab: (i) => setState(() => _tab = i),
        onChanged: _changed,
      ),
      ProductsTab(key: ValueKey('p$_version'), onChanged: _changed),
      OrdersTab(key: ValueKey('o$_version-$_news')),
      ProfileTab(vendor: _vendor, unreadMessages: _inbox.messages, onSupport: () => _open(const SupportScreen()), onSaved: (v) => setState(() => _vendor = v)),
    ];
    return Scaffold(
      body: IndexedStack(index: _tab, children: tabs),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        onDestinationSelected: (i) => setState(() => _tab = i),
        destinations: [
          const NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
          const NavigationDestination(icon: Icon(Icons.inventory_2_outlined), selectedIcon: Icon(Icons.inventory_2), label: 'Products'),
          const NavigationDestination(icon: Icon(Icons.receipt_long_outlined), selectedIcon: Icon(Icons.receipt_long), label: 'Orders'),
          NavigationDestination(
            icon: Badge(isLabelVisible: _inbox.messages > 0, label: Text('${_inbox.messages}'), child: const Icon(Icons.person_outline)),
            selectedIcon: const Icon(Icons.person),
            label: 'Profile',
          ),
        ],
      ),
    );
  }
}

class DashboardTab extends StatefulWidget {
  final Vendor vendor;
  final int unread; // notifications
  final VoidCallback onNotices;
  final ValueChanged<int> onOpenTab;
  final VoidCallback onChanged;
  const DashboardTab({super.key, required this.vendor, required this.unread, required this.onNotices, required this.onOpenTab, required this.onChanged});
  @override
  State<DashboardTab> createState() => _DashboardTabState();
}

class _DashboardTabState extends State<DashboardTab> {
  Summary? _summary;
  List<VendorOrder> _recent = [];
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final results = await Future.wait([Api.instance.summary(), Api.instance.orders(activeOnly: true)]);
      if (!mounted) return;
      setState(() {
        _summary = results[0] as Summary;
        _recent = (results[1] as ({List<VendorOrder> items, int total})).items;
        _error = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _addProduct() async {
    final saved = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => const ProductFormScreen()));
    if (saved == true) widget.onChanged();
  }

  @override
  Widget build(BuildContext context) {
    final s = _summary;
    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.vendor.shopName.isEmpty ? 'Click Mart 24 Vendor' : widget.vendor.shopName),
            Text('Hello, ${widget.vendor.name.split(' ').first}', style: const TextStyle(fontSize: 13, color: Colors.white70, fontWeight: FontWeight.w500)),
          ],
        ),
        actions: [
          IconButton(
            onPressed: widget.onNotices,
            tooltip: 'Notifications',
            icon: Badge(isLabelVisible: widget.unread > 0, label: Text('${widget.unread}'), child: const Icon(Icons.notifications_outlined)),
          ),
          const SizedBox(width: 6),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: null, // Home and Products are both alive in the IndexedStack
        onPressed: _addProduct,
        backgroundColor: Brand.orangeDark,
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add),
        label: const Text('Add product'),
      ),
      body: _error != null && s == null
          ? MessageView(icon: Icons.wifi_off, title: 'Could not load', text: '$_error', buttonLabel: 'Try again', onButton: _load)
          : s == null
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
                children: [
                  Row(
                    children: [
                      _Stat(label: 'Open orders', value: s.openOrders, icon: Icons.receipt_long, color: Brand.orangeDark, onTap: () => widget.onOpenTab(2)),
                      const SizedBox(width: 12),
                      _Stat(label: 'All orders', value: s.totalOrders, icon: Icons.history, color: Brand.brownMid, onTap: () => widget.onOpenTab(2)),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      _Stat(label: 'Products shown', value: s.activeProducts, icon: Icons.visibility, color: Brand.green, onTap: () => widget.onOpenTab(1)),
                      const SizedBox(width: 12),
                      _Stat(label: 'Out of stock', value: s.outOfStock, icon: Icons.remove_shopping_cart, color: Brand.red, onTap: () => widget.onOpenTab(1)),
                    ],
                  ),
                  const SizedBox(height: 12),
                  _EarningsCard(s),
                  if (s.disabledByAdmin > 0) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(color: Brand.redLight, borderRadius: BorderRadius.circular(14)),
                      child: Text(
                        '${s.disabledByAdmin} product(s) were switched off by Click Mart 24. Contact Click Mart 24 to switch them back on.',
                        style: const TextStyle(color: Brand.red, fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                  if (s.products == 0) ...[
                    const SizedBox(height: 24),
                    const MessageView(
                      icon: Icons.inventory_2_outlined,
                      title: 'Add your first product',
                      text: 'Products you add show up in the Click Mart 24 app for customers.',
                    ),
                  ],
                  SectionTitle('Open orders', trailing: TextButton(onPressed: () => widget.onOpenTab(2), child: const Text('See all'))),
                  if (_recent.isEmpty)
                    const Card(child: Padding(padding: EdgeInsets.all(18), child: Text('No open orders right now.', style: TextStyle(color: Brand.muted))))
                  else
                    for (final o in _recent.take(5)) ...[OrderCard(order: o), const SizedBox(height: 10)],
                ],
              ),
            ),
    );
  }
}

/// Sales, commission and the vendor's share of delivered orders.
class _EarningsCard extends StatelessWidget {
  final Summary s;
  const _EarningsCard(this.s);

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('My earnings', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          const Text('From delivered orders', style: TextStyle(color: Brand.muted, fontSize: 13)),
          const SizedBox(height: 8),
          AmountRow('Sales', rupees(s.sales)),
          AmountRow('Commission (now ${percent(s.commissionPercent)})', '– ${rupees(s.commission)}'),
          const Divider(height: 16),
          AmountRow('You earn', rupees(s.payable), bold: true),
        ],
      ),
    ),
  );
}

class _Stat extends StatelessWidget {
  final String label;
  final int value;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;
  const _Stat({required this.label, required this.value, required this.icon, required this.color, required this.onTap});

  @override
  Widget build(BuildContext context) => Expanded(
    child: Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              CircleAvatar(backgroundColor: color.withValues(alpha: 0.12), child: Icon(icon, color: color)),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('$value', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                    Text(label, style: const TextStyle(color: Brand.muted, fontSize: 13)),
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

/// One order in a list; opens the order details.
class OrderCard extends StatelessWidget {
  final VendorOrder order;
  const OrderCard({super.key, required this.order});

  @override
  Widget build(BuildContext context) => Card(
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => OrderDetailsScreen(orderId: order.id))),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(child: Text('#${order.id}', style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
                StatusPill(order.status),
              ],
            ),
            if (order.cancelAsked) const Padding(padding: EdgeInsets.only(top: 4), child: Text('Customer asked to cancel: wait', style: TextStyle(color: Brand.red, fontWeight: FontWeight.w700))),
            const SizedBox(height: 4),
            Text(dateTime(order.createdAt), style: const TextStyle(color: Brand.muted, fontSize: 13)),
            const SizedBox(height: 8),
            Text(
              order.items.map((i) => '${i.qty} × ${i.name}').join(', '),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 6),
            Text(rupees(order.amount), style: const TextStyle(fontWeight: FontWeight.w800, color: Brand.orangeDark)),
          ],
        ),
      ),
    ),
  );
}
