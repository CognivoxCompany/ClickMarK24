import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// One order: this vendor's items, the amount and the status timeline.
class OrderDetailsScreen extends StatefulWidget {
  final String orderId;
  const OrderDetailsScreen({super.key, required this.orderId});
  @override
  State<OrderDetailsScreen> createState() => _OrderDetailsScreenState();
}

class _OrderDetailsScreenState extends State<OrderDetailsScreen> {
  VendorOrder? _order;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final o = await Api.instance.order(widget.orderId);
      if (mounted) setState(() => (_order = o, _error = null));
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final o = _order;
    return Scaffold(
      appBar: AppBar(title: Text('Order #${widget.orderId}')),
      body: o == null
          ? (_error != null
                ? MessageView(icon: Icons.wifi_off, title: 'Could not load the order', text: '$_error', buttonLabel: 'Try again', onButton: _load)
                : const Center(child: CircularProgressIndicator()))
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(child: Text('#${o.id}', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800))),
                              StatusPill(o.status),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text('Placed ${dateTime(o.createdAt)}', style: const TextStyle(color: Brand.muted)),
                          if (o.customerName.isNotEmpty) Text('Customer: ${o.customerName}', style: const TextStyle(color: Brand.muted)),
                          Text(o.paymentMethod == 'Online' ? 'Paid online' : 'Cash on Delivery', style: const TextStyle(color: Brand.muted)),
                        ],
                      ),
                    ),
                  ),
                  const SectionTitle('Your items'),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                      child: Column(
                        children: [
                          for (final i in o.items)
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              child: Row(
                                children: [
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                    decoration: BoxDecoration(color: Brand.peach, borderRadius: BorderRadius.circular(8)),
                                    child: Text('${i.qty}×', style: const TextStyle(fontWeight: FontWeight.w800, color: Brand.brownMid)),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(child: Text(i.name, style: const TextStyle(fontWeight: FontWeight.w600))),
                                  Text(rupees(i.price * i.qty)),
                                ],
                              ),
                            ),
                          const Divider(),
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6),
                            child: Row(
                              children: [
                                const Expanded(child: Text('Your items total', style: TextStyle(fontWeight: FontWeight.w800))),
                                Text(rupees(o.amount), style: const TextStyle(fontWeight: FontWeight.w800, color: Brand.orangeDark, fontSize: 16)),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  if (o.notes.isNotEmpty) ...[
                    const SectionTitle('Customer note'),
                    Card(child: Padding(padding: const EdgeInsets.all(16), child: Text(o.notes))),
                  ],
                  const SectionTitle('Status'),
                  Card(child: Padding(padding: const EdgeInsets.all(16), child: _Timeline(order: o))),
                  const SizedBox(height: 12),
                  const Text(
                    'Click Mart 24 delivers the order. Customer phone and address are handled by Click Mart 24.',
                    style: TextStyle(color: Brand.muted, fontSize: 12),
                  ),
                ],
              ),
            ),
    );
  }
}

class _Timeline extends StatelessWidget {
  final VendorOrder order;
  const _Timeline({required this.order});

  @override
  Widget build(BuildContext context) {
    final closedEarly = order.status == 'Rejected' || order.status == 'Cancelled';
    final steps = closedEarly ? [...order.history.map((h) => h.status)] : orderFlow;
    final at = {for (final h in order.history) h.status: h.at};
    return Column(
      children: [
        for (var i = 0; i < steps.length; i++)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Column(
                children: [
                  Icon(
                    at.containsKey(steps[i]) ? Icons.check_circle : Icons.radio_button_unchecked,
                    color: at.containsKey(steps[i]) ? (steps[i] == 'Rejected' || steps[i] == 'Cancelled' ? Brand.red : Brand.green) : Brand.border,
                    size: 22,
                  ),
                  if (i < steps.length - 1) Container(width: 2, height: 26, color: at.containsKey(steps[i + 1]) ? Brand.green : Brand.border),
                ],
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(top: 1),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          steps[i],
                          style: TextStyle(fontWeight: FontWeight.w700, color: at.containsKey(steps[i]) ? Brand.text : Brand.muted),
                        ),
                      ),
                      Text(dateTime(at[steps[i]]), style: const TextStyle(color: Brand.muted, fontSize: 12)),
                    ],
                  ),
                ),
              ),
            ],
          ),
      ],
    );
  }
}
