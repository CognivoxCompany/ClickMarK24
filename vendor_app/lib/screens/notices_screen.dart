import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'order_details_screen.dart';
import 'reviews_screen.dart';

/// Opens what a notification is about. Returns false when there is no page for it.
bool openNotice(NavigatorState nav, {required String type, String? orderId}) {
  final Widget page;
  if (orderId != null && orderId.isNotEmpty) {
    page = OrderDetailsScreen(orderId: orderId);
  } else if (type == 'review') {
    page = const ReviewsScreen();
  } else {
    return false;
  }
  nav.push(MaterialPageRoute<void>(builder: (_) => page));
  return true;
}

/// New and cancelled orders, stock warnings, reviews and news from Click Mart 24.
class NoticesScreen extends StatefulWidget {
  const NoticesScreen({super.key});
  @override
  State<NoticesScreen> createState() => _NoticesScreenState();
}

class _NoticesScreenState extends State<NoticesScreen> {
  List<Notice>? _list;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await Api.instance.notices();
      if (mounted) setState(() => (_list = list, _error = null));
      if (list.any((n) => !n.read)) await Api.instance.markNoticesRead();
    } catch (e) {
      if (mounted && _list == null) setState(() => _error = e);
    }
  }

  static IconData _icon(String type) => switch (type) {
    'order' => Icons.receipt_long,
    'product' => Icons.inventory_2_outlined,
    'review' => Icons.star_outline,
    'account' => Icons.storefront,
    _ => Icons.campaign_outlined,
  };

  @override
  Widget build(BuildContext context) {
    final list = _list;
    return Scaffold(
      appBar: AppBar(title: const Text('Notifications')),
      body: _error != null
          ? MessageView(icon: Icons.wifi_off, title: 'Could not load', text: '$_error', buttonLabel: 'Try again', onButton: _load)
          : list == null
          ? const Center(child: CircularProgressIndicator())
          : list.isEmpty
          ? const MessageView(icon: Icons.notifications_none, title: 'Nothing yet', text: 'New orders, reviews and news from Click Mart 24 show up here.')
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView.separated(
                padding: const EdgeInsets.all(16),
                itemCount: list.length,
                separatorBuilder: (_, _) => const SizedBox(height: 10),
                itemBuilder: (_, i) => _tile(list[i]),
              ),
            ),
    );
  }

  Widget _tile(Notice n) {
    final opens = n.orderId != null || n.type == 'review';
    return Card(
      clipBehavior: Clip.antiAlias,
      color: n.read ? Colors.white : Brand.creamDeep,
      child: ListTile(
        onTap: opens ? () => openNotice(Navigator.of(context), type: n.type, orderId: n.orderId) : null,
        leading: CircleAvatar(backgroundColor: Brand.peach, child: Icon(_icon(n.type), color: Brand.orangeDark)),
        title: Text(n.title, style: const TextStyle(fontWeight: FontWeight.w800)),
        subtitle: Text('${n.message}\n${dateTime(n.at)}'),
        trailing: opens ? const Icon(Icons.chevron_right, color: Brand.muted) : null,
      ),
    );
  }
}
