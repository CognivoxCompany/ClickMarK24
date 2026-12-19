import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../widgets/common.dart';
import 'home_screen.dart';

/// Orders that include this vendor's products: Open and All tabs.
class OrdersTab extends StatelessWidget {
  const OrdersTab({super.key});

  @override
  Widget build(BuildContext context) => DefaultTabController(
    length: 2,
    child: Scaffold(
      appBar: AppBar(
        title: const Text('Orders'),
        bottom: const TabBar(
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          indicatorColor: Colors.white,
          tabs: [Tab(text: 'Open'), Tab(text: 'All orders')],
        ),
      ),
      body: const TabBarView(children: [_OrderList(activeOnly: true), _OrderList(activeOnly: false)]),
    ),
  );
}

class _OrderList extends StatefulWidget {
  final bool activeOnly;
  const _OrderList({required this.activeOnly});
  @override
  State<_OrderList> createState() => _OrderListState();
}

class _OrderListState extends State<_OrderList> with AutomaticKeepAliveClientMixin {
  final _orders = <VendorOrder>[];
  int _total = 0;
  int _page = 1;
  bool _loading = true;
  Object? _error;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    _load(reset: true);
  }

  Future<void> _load({bool reset = false}) async {
    if (reset) _page = 1;
    setState(() => _loading = true);
    try {
      final r = await Api.instance.orders(activeOnly: widget.activeOnly, page: _page);
      if (!mounted) return;
      setState(() {
        if (reset) _orders.clear();
        _orders.addAll(r.items);
        _total = r.total;
        _error = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    if (_orders.isEmpty && _loading) return const Center(child: CircularProgressIndicator());
    if (_orders.isEmpty && _error != null) {
      return MessageView(icon: Icons.wifi_off, title: 'Could not load orders', text: '$_error', buttonLabel: 'Try again', onButton: () => _load(reset: true));
    }
    return RefreshIndicator(
      onRefresh: () => _load(reset: true),
      child: _orders.isEmpty
          ? ListView(
              children: [
                SizedBox(height: MediaQuery.of(context).size.height * 0.15),
                MessageView(
                  icon: Icons.receipt_long_outlined,
                  title: widget.activeOnly ? 'No open orders' : 'No orders yet',
                  text: 'Orders with your products show up here.',
                ),
              ],
            )
          : ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: _orders.length + (_orders.length < _total ? 1 : 0),
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                if (i == _orders.length) {
                  return Center(
                    child: _loading
                        ? const CircularProgressIndicator()
                        : TextButton(
                            onPressed: () {
                              _page++;
                              _load();
                            },
                            child: const Text('Load more'),
                          ),
                  );
                }
                return OrderCard(order: _orders[i]);
              },
            ),
    );
  }
}
