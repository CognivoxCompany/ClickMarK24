import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'order_details_screen.dart';

/// C12 Order Placed Successfully.
class OrderPlacedScreen extends StatelessWidget {
  final String orderId;
  const OrderPlacedScreen({super.key, required this.orderId});

  @override
  Widget build(BuildContext context) {
    final o = context.watch<AppState>().orderById(orderId);
    return Scaffold(
      body: ListView(
        padding: const EdgeInsets.only(bottom: 24),
        children: [
          BrandHeader(
            showCart: false,
            leading: IconButton(
              icon: const Icon(Icons.arrow_back, color: Colors.white, size: 28),
              onPressed: () => openTab(context, AppTab.home),
            ),
          ),
          const SizedBox(height: 20),
          const _SuccessArt(),
          const SizedBox(height: 18),
          const Center(
            child: TypewriterText(
              'Order Placed Successfully!',
              delay: Duration(milliseconds: 500),
              style: TextStyle(fontSize: 27, fontWeight: FontWeight.w900, color: Brand.green),
            ),
          ),
          const SizedBox(height: 4),
          const FadeSlideIn(
            delay: Duration(milliseconds: 1600),
            child: Text('Thank you for shopping with Click Mart 24.', textAlign: TextAlign.center, style: TextStyle(fontSize: 15)),
          ),
          const SizedBox(height: 14),
          FadeSlideIn(
            delay: const Duration(milliseconds: 1800),
            scale: true,
            child: Center(
              child: CopyPill(label: 'Order ID: ', value: orderId),
            ),
          ),
          if (o != null)
            FadeSlideIn(
              delay: const Duration(milliseconds: 2000),
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 0),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                    child: Column(
                      children: [
                        _Line(
                          icon: Icons.shopping_cart_outlined,
                          title: 'Order Amount',
                          trailing: Text(
                            rupees(o.total),
                            style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w900, color: Brand.orangeDark),
                          ),
                        ),
                        const Divider(color: Brand.border, height: 1),
                        const _Line(
                          icon: Icons.local_shipping_outlined,
                          title: 'Estimated Delivery',
                          trailing: Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                'Today',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Brand.green),
                              ),
                              Text('Store will confirm the time', style: TextStyle(fontSize: 12.5, color: Brand.muted)),
                            ],
                          ),
                        ),
                        const Divider(color: Brand.border, height: 1),
                        Padding(
                          padding: const EdgeInsets.symmetric(vertical: 14),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Icon(Icons.location_on_outlined, size: 30),
                              const SizedBox(width: 14),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Text('Delivery Address', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                                    const SizedBox(height: 2),
                                    Text(o.customerName, style: const TextStyle(fontWeight: FontWeight.w700)),
                                    Text(o.address.full),
                                    Text('+91 ${o.phone}'),
                                  ],
                                ),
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
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
            child: GradientButton(
              label: 'Track Order  →',
              icon: Icons.person_pin_circle_outlined,
              height: 58,
              fontSize: 19,
              onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => OrderDetailsScreen(orderId: orderId))),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: OutlinedButton.icon(
              onPressed: () => openTab(context, AppTab.home),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(56),
                foregroundColor: Brand.brownDark,
                side: const BorderSide(color: Brand.brownDark),
                textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              icon: const Icon(Icons.shopping_cart_outlined),
              label: const Text('Continue Shopping'),
            ),
          ),
          const Padding(padding: EdgeInsets.fromLTRB(16, 22, 16, 0), child: TrustStrip()),
        ],
      ),
    );
  }
}

class _SuccessArt extends StatelessWidget {
  const _SuccessArt();

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.5, end: 1),
      duration: const Duration(milliseconds: 700),
      curve: Curves.elasticOut,
      builder: (_, s, child) => Transform.scale(scale: s, child: child),
      child: SizedBox(
        height: 170,
        child: Stack(
          alignment: Alignment.center,
          children: [
            Container(
              width: 170,
              height: 170,
              decoration: BoxDecoration(shape: BoxShape.circle, color: Brand.amber.withValues(alpha: 0.18)),
            ),
            const Icon(Icons.shopping_bag, size: 140, color: Color(0xFFE9A35A)),
            Positioned(
              bottom: 18,
              child: Container(
                width: 70,
                height: 70,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Brand.green,
                  border: Border.all(color: Colors.white, width: 4),
                  boxShadow: [BoxShadow(color: Brand.green.withValues(alpha: 0.4), blurRadius: 16)],
                ),
                child: const Icon(Icons.check_rounded, color: Colors.white, size: 46),
              ),
            ),
            const Positioned(
              left: 40,
              top: 20,
              child: Pulse(scale: 1.3, child: Icon(Icons.auto_awesome, color: Brand.orange, size: 30)),
            ),
            const Positioned(
              right: 40,
              top: 30,
              child: Pulse(
                scale: 1.3,
                period: Duration(milliseconds: 800),
                child: Icon(Icons.auto_awesome, color: Brand.orange, size: 24),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Line extends StatelessWidget {
  final IconData icon;
  final String title;
  final Widget trailing;
  const _Line({required this.icon, required this.title, required this.trailing});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 16),
      child: Row(
        children: [
          Icon(icon, size: 30),
          const SizedBox(width: 14),
          Expanded(
            child: Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
          ),
          trailing,
        ],
      ),
    );
  }
}
