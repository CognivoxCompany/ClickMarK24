import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'data/push.dart';
import 'screens/coupons_screen.dart';
import 'screens/notifications_screen.dart';
import 'screens/order_details_screen.dart';
import 'screens/splash_screen.dart';
import 'screens/support_chat_screen.dart';
import 'state/app_state.dart';
import 'theme.dart';

/// Lets a tapped push notification open a page from anywhere in the app.
final navigatorKey = GlobalKey<NavigatorState>();

/// Opens what a tapped notification is about: an order, the support chat, the coupons or the store's news.
void openFromNotification(Map<String, dynamic> data) {
  final ctx = navigatorKey.currentContext;
  if (ctx == null) return;
  final app = Provider.of<AppState>(ctx, listen: false);
  if (!app.isLoggedIn) return;
  final orderId = '${data['orderId'] ?? ''}';
  if (orderId.isNotEmpty) app.loadOrder(orderId).catchError((_) {});
  final page = switch (data['type']) {
    _ when orderId.isNotEmpty => OrderDetailsScreen(orderId: orderId),
    'support' => const SupportChatScreen(),
    'coupon' => const CouponsScreen(),
    'notification' => const NotificationsScreen(),
    _ => null,
  };
  if (page != null) navigatorKey.currentState?.push(MaterialPageRoute(builder: (_) => page));
}

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  PushService.instance.onOpen = openFromNotification;
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(statusBarColor: Colors.transparent, statusBarIconBrightness: Brightness.light),
  );
  runApp(ChangeNotifierProvider(create: (_) => AppState(), child: const ClickMarkApp()));
}

class ClickMarkApp extends StatelessWidget {
  const ClickMarkApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Click Mart 24',
      debugShowCheckedModeBanner: false,
      navigatorKey: navigatorKey,
      theme: buildTheme(),
      // All text 12% smaller than the design sizes, still following the phone's own font-size setting
      // (clamped so very large system fonts don't break the layout).
      builder: (context, child) {
        final mq = MediaQuery.of(context);
        final system = mq.textScaler.scale(100) / 100;
        return MediaQuery(
          data: mq.copyWith(textScaler: TextScaler.linear((system * 0.88).clamp(0.8, 1.15))),
          child: child!,
        );
      },
      home: const SplashScreen(),
    );
  }
}
