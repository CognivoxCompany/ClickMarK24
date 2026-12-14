import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/push.dart';
import '../main.dart' show openOrderFromNotification;
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'cart_screen.dart';
import 'categories_screen.dart';
import 'home_screen.dart';
import 'orders_screen.dart';
import 'profile_screen.dart';

/// Bottom bar: Home, Categories, Orders, Cart, Profile.
class MainShell extends StatelessWidget {
  const MainShell({super.key});

  static const _pages = [HomeScreen(), CategoriesScreen(), OrdersScreen(), CartScreen(), ProfileScreen()];

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    // The app was opened by tapping an order notification: show that order once the home screen is up.
    final pending = PushService.instance.takePendingOrder();
    if (pending != null) WidgetsBinding.instance.addPostFrameCallback((_) => openOrderFromNotification(pending));
    return PopScope(
      canPop: app.tab == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) app.setTab(0);
      },
      child: Scaffold(
        body: IndexedStack(index: app.tab, children: _pages),
        bottomNavigationBar: _BottomBar(current: app.tab, cartCount: app.cartCount, onTap: app.setTab),
      ),
    );
  }
}

class _BottomBar extends StatelessWidget {
  final int current;
  final int cartCount;
  final ValueChanged<int> onTap;
  const _BottomBar({required this.current, required this.cartCount, required this.onTap});

  static const _items = [
    (Icons.home_outlined, Icons.home_rounded, 'Home'),
    (Icons.grid_view_outlined, Icons.grid_view_rounded, 'Categories'),
    (Icons.assignment_outlined, Icons.assignment_rounded, 'Orders'),
    (Icons.shopping_cart_outlined, Icons.shopping_cart_rounded, 'Cart'),
    (Icons.person_outline, Icons.person_rounded, 'Profile'),
  ];

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: Brand.brown,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: EdgeInsets.fromLTRB(8, 8, 8, MediaQuery.paddingOf(context).bottom + 8),
      child: Row(
        children: [
          for (var i = 0; i < _items.length; i++)
            Expanded(
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => onTap(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  margin: const EdgeInsets.symmetric(horizontal: 3),
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  decoration: BoxDecoration(
                    color: i == current ? Brand.peach : Colors.transparent,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      AnimatedScale(
                        scale: i == current ? 1.15 : 1,
                        duration: const Duration(milliseconds: 250),
                        curve: Curves.easeOutBack,
                        child: CountBadge(
                          count: i == AppTab.cart.index ? cartCount : 0,
                          child: Icon(
                            i == current ? _items[i].$2 : _items[i].$1,
                            color: i == current ? Brand.brown : Colors.white,
                            size: 27,
                          ),
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        _items[i].$3,
                        maxLines: 1,
                        overflow: TextOverflow.fade,
                        softWrap: false,
                        style: TextStyle(color: i == current ? Brand.brown : Colors.white, fontSize: 12.5, fontWeight: FontWeight.w600),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
