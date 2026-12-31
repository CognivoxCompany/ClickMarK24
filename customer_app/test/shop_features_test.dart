import 'dart:convert';
import 'dart:io';

import 'package:clickmark24/data/extras.dart';
import 'package:clickmark24/screens/cart_screen.dart';
import 'package:clickmark24/screens/checkout_screen.dart';
import 'package:clickmark24/screens/coupons_screen.dart';
import 'package:clickmark24/screens/home_screen.dart';
import 'package:clickmark24/screens/notifications_screen.dart';
import 'package:clickmark24/screens/order_details_screen.dart';
import 'package:clickmark24/screens/product_details_screen.dart';
import 'package:clickmark24/screens/support_chat_screen.dart';
import 'package:clickmark24/state/app_state.dart';
import 'package:clickmark24/theme.dart';
import 'package:clickmark24/widgets/common.dart';
import 'package:clickmark24/widgets/reviews.dart';
import 'package:flutter/services.dart' show FontLoader;
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Combos, coupons, stock, reviews, support chat and notifications, against a pretend server.
void main() {
  late List<(String, Object?)> sent; // "POST /path" and its JSON body

  Map<String, Object?> product(String id, int price, {int? stock, List sizes = const []}) => {
    'id': id,
    'name': 'Item $id',
    'categoryId': 'cat-1',
    'price': price,
    'description': 'Nice',
    'available': stock != 0,
    'stock': stock,
    'sizes': sizes,
    'rating': id == 'p-1' ? 4.5 : 0,
    'ratingCount': id == 'p-1' ? 2 : 0,
  };

  Map<String, Object?> order(String status) => {
    'id': 'CM1',
    'customerName': 'Asha',
    'phone': '9876543210',
    'address': {'house': 'House 12', 'area': 'Sector 62', 'city': 'Noida', 'state': 'UP', 'pincode': '201309'},
    'items': [
      {'productId': 'p-1', 'name': 'Item p-1', 'price': 50, 'qty': 1, 'comboName': 'Any 2'},
    ],
    'subtotal': 50,
    'couponCode': 'SAVE10',
    'discount': 5,
    'total': 45,
    'status': status,
    'createdAt': '2026-12-31T10:00:00.000Z',
    'canRequestCancel': status == 'Accepted',
    'history': [],
  };

  Object? answer(http.Request r) => switch ('${r.method} ${r.url.path.replaceFirst('/api/customer', '')}') {
    'GET /api/health' => {'devAuthBypass': true},
    'GET /store' => {'storeName': 'Click Mart 24', 'phone': '9000000000', 'deliveryCharge': 10, 'freeDeliveryAbove': 0},
    'GET /categories' => [
      {'id': 'cat-1', 'name': 'Tea', 'emoji': '🍵', 'sortOrder': 1},
    ],
    'GET /products' => [
      product('p-1', 50, stock: 3),
      product('p-2', 40),
      product(
        'p-3',
        60,
        sizes: [
          {'name': 'S'},
          {'name': 'L', 'price': 80},
        ],
      ),
    ],
    'GET /banners' => [
      {'id': 'b-1', 'image': '/categories/tea.jpg', 'categoryId': 'cat-1'},
    ],
    'GET /combos' => [
      {
        'id': 'cb-1',
        'title': 'Any 2',
        'price': 70,
        'pickCount': 2,
        'endDate': '2027-01-31',
        'productIds': ['p-1', 'p-2', 'p-3'],
      },
    ],
    'GET /me' => {
      'name': 'Asha',
      'phone': '9876543210',
      'birthDate': '2000-01-01',
      'addresses': [
        {'id': 'a-1', 'isDefault': true, 'house': 'House 12', 'area': 'Sector 62', 'city': 'Noida', 'state': 'UP', 'pincode': '201309'},
      ],
    },
    'GET /orders' => {
      'orders': [order('Accepted')],
    },
    'GET /orders/CM1' => order('Accepted'),
    'GET /notifications' => [
      {'id': 'n-1', 'title': 'Weekend sale', 'message': '20% off', 'type': 'offer', 'createdAt': '2026-12-31T09:00:00.000Z', 'read': false},
    ],
    'GET /support/unread' => {'unread': 2},
    'GET /support' => [
      {'id': 'm-1', 'from': 'admin', 'text': 'Hello Asha', 'createdAt': '2026-12-31T09:00:00.000Z'},
    ],
    'POST /support' => {'id': 'm-2', 'from': 'customer', 'text': 'Hi', 'createdAt': '2026-12-31T09:01:00.000Z'},
    'GET /coupons' || 'POST /coupons/check' when r.body.contains('NOPE') => null,
    'GET /coupons' => [
      {'code': 'SAVE10', 'title': 'New year', 'discountType': 'percentage', 'discountValue': 10, 'minimumOrder': 100, 'expiryDate': '2027-01-31'},
    ],
    'POST /coupons/check' => {'code': 'SAVE10', 'title': 'New year', 'discountType': 'percentage', 'discountValue': 10, 'minimumOrder': 100, 'discount': 12},
    'GET /coupons/referral' => {'enabled': true, 'code': 'REFABC123', 'friendGets': 50, 'youGet': 30},
    'GET /products/p-1/reviews' => [
      {'id': 'r-1', 'name': 'Ravi', 'rating': 5, 'text': 'Very fresh', 'createdAt': '2026-12-30T09:00:00.000Z'},
    ],
    'GET /reviews' => [],
    'POST /reviews' => {'id': 'r-2', 'productId': 'p-1', 'rating': 4, 'text': 'Good', 'createdAt': '2026-12-31T09:00:00.000Z'},
    'POST /orders' => order('Placed'),
    _ => const <String, Object?>{},
  };

  final client = MockClient((r) async {
    if (r.method != 'GET') sent.add(('${r.method} ${r.url.path}', r.body.isEmpty ? null : jsonDecode(r.body)));
    final a = answer(r);
    final body = a ?? {'error': {'message': 'This coupon is not valid.'}};
    return http.Response.bytes(utf8.encode(jsonEncode(body)), a == null ? 400 : 200);
  });

  Future<T> online<T>(Future<T> Function() f) => http.runWithClient(f, () => client);

  Future<AppState> start([Map<String, List<String>> prefs = const {}]) async {
    sent = [];
    final saved = await SharedPreferences.getInstance(); // the app keeps this one object
    await saved.clear();
    await saved.setString('devPhone', '9876543210');
    for (final e in prefs.entries) {
      await saved.setStringList(e.key, e.value);
    }
    final app = AppState();
    await app.init();
    await pumpEventQueue();
    return app;
  }

  CartCombo combo({int qty = 1}) =>
      CartCombo(comboId: 'cb-1', title: 'Any 2', price: 70, qty: qty, picks: const [ComboPick('p-1'), ComboPick('p-3', 'L')]);

  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    SharedPreferences.setMockInitialValues({});
    // The phone's font: the test font is much wider, so everything would overflow.
    final font = FontLoader('Roboto');
    for (final w in ['Regular', 'Medium', 'Bold', 'Black']) {
      final file = File('${Platform.environment['FLUTTER_ROOT']}/bin/cache/artifacts/material_fonts/Roboto-$w.ttf');
      font.addFont(file.readAsBytes().then((b) => b.buffer.asByteData()));
    }
    await font.load();
  });

  group('cart', () {
    test('combos count in the total, the stock and the order', () => online(() async {
      final app = await start();
      app.addToCart('p-2');
      app.addCombo(combo());
      app.addCombo(combo()); // the same picks: one row
      expect(app.cartCombos.single.qty, 2);
      expect(app.cartCount, 3);
      expect(app.subtotal, 40 + 140);

      expect(app.addToCart('p-1', 5), 1, reason: '3 in stock, 2 of them in the combos');
      expect(app.maxFor('p-1'), 1);
      expect(app.canCheckout, isTrue);

      await app.applyCoupon('save10');
      expect(app.discount, 23); // 10% of 230
      expect(app.cartTotalFor(payOnline: false), 230 - 23 + 10);

      await app.placeOrder(customerName: 'Asha', phoneNo: '9876543210', address: app.selectedAddress!);
      final body = sent.lastWhere((s) => s.$1 == 'POST /api/customer/orders').$2 as Map;
      expect(body['couponCode'], 'SAVE10');
      expect(body['combos'], [
        {
          'comboId': 'cb-1',
          'qty': 2,
          'picks': [
            {'productId': 'p-1'},
            {'productId': 'p-3', 'size': 'L'},
          ],
        },
      ]);
      expect((app.cartIsEmpty, app.coupon), (true, null));
      await pumpEventQueue(); // the catalog is loaded again
      app.dispose();
    }));

    test('is kept on the phone; an ended combo or too many pieces stop the checkout', () => online(() async {
      final app = await start({
        'cart': ['p-1=5'],
        'cartCombos': [combo().encode(), 'broken'],
      });
      expect(app.cartCombos.length, 1);
      expect(app.overStock('p-1'), isTrue);
      expect(app.canCheckout, isFalse);
      app.setQty('p-1', 2);
      expect(app.canCheckout, isTrue);
      app.combos = [];
      expect(app.comboLines.single.available, isFalse);
      expect(app.canCheckout, isFalse);
      app.dispose();
    }));

    test('a coupon stops while the cart is below its minimum', () => online(() async {
      final app = await start();
      app.addToCart('p-2', 3);
      await app.applyCoupon('SAVE10');
      expect(app.discount, 12);
      app.setQty('p-2', 1);
      expect(app.discount, 0);
      await expectLater(app.applyCoupon('NOPE'), throwsA(predicate((e) => '$e' == 'This coupon is not valid.')));
      app.dispose();
    }));
  });

  // A phone screen; overflowing text or rows fail the test.
  Future<AppState> show(WidgetTester t, Widget page, {void Function(AppState)? before}) async {
    t.view.physicalSize = const Size(360 * 3, 760 * 3);
    t.view.devicePixelRatio = 3;
    addTearDown(t.view.reset);
    final app = (await t.runAsync(start))!;
    before?.call(app);
    await t.pumpWidget(
      ChangeNotifierProvider.value(value: app, child: MaterialApp(
          theme: buildTheme(),
          builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context).copyWith(textScaler: const TextScaler.linear(0.88)), // as in main.dart
            child: child!,
          ),
          home: Scaffold(body: page),
        )),
    );
    for (var i = 0; i < 8; i++) {
      await t.pump(const Duration(milliseconds: 300));
    }
    addTearDown(app.dispose);
    return app;
  }

  /// Ends the page's timers and animations.
  Future<void> close(WidgetTester t) async {
    await t.pumpWidget(const SizedBox());
    await t.pump(const Duration(seconds: 5));
  }

  void page(String name, Future<void> Function(WidgetTester t) body) => testWidgets(name, (t) => online(() async {
    await body(t);
    await close(t);
  }));

  page('Home: a combo goes from the offer card to the cart', (t) async {
    final app = await show(t, const HomeScreen());
    expect(app.hasUnreadNotifications, isTrue);
    await t.scrollUntilVisible(find.text('Combo Offers'), 200, scrollable: find.byType(Scrollable).first);
    await t.pump(const Duration(seconds: 1));
    await t.ensureVisible(find.text('Any 2'));
    await t.pump(const Duration(seconds: 1));
    await t.tap(find.text('Any 2'));
    await t.pump(const Duration(seconds: 1));
    await t.pump(const Duration(seconds: 1));
    final sheet = find.byType(BottomSheet);
    Finder inSheet(String s) => find.descendant(of: sheet, matching: find.text(s));
    await t.tap(inSheet('Item p-1'));
    await t.pump();
    expect(inSheet('Pick 1 more'), findsOneWidget);
    await t.tap(inSheet('Item p-3'));
    await t.pump();
    expect(inSheet('Choose a size'), findsOneWidget);
    await t.tap(inSheet('L'));
    await t.pump();
    await t.tap(inSheet('Add to Cart  ·  ₹70'));
    await t.pump(const Duration(seconds: 1));
    expect(app.cartCombos.single.key, combo().key);
  });

  page('Cart and checkout show the combo and the coupon', (t) async {
    await show(t, const CartScreen(), before: (a) => a..addCombo(combo())..addToCart('p-1', 2));
    expect(find.text('Any 2'), findsOneWidget);
    expect(find.text('Only 3 left'), findsOneWidget);
    await close(t);

    final app = await show(t, const CheckoutScreen(), before: (a) => a..addCombo(combo())..addToCart('p-1', 2));
    await t.scrollUntilVisible(find.text('SAVE10'), 200, scrollable: find.byType(Scrollable).first);
    await t.ensureVisible(find.text('Apply').last);
    await t.pump(const Duration(seconds: 1));
    await t.tap(find.text('Apply').last);
    await t.pump(const Duration(seconds: 1));
    expect(app.discount, 17);
    expect(find.text('You save ₹17'), findsOneWidget);
    await t.scrollUntilVisible(find.text('Coupon (SAVE10)'), 200, scrollable: find.byType(Scrollable).first);
  });

  page('Order details: coupon, combo name and the request to cancel', (t) async {
    await show(t, const OrderDetailsScreen(orderId: 'CM1'));
    await t.scrollUntilVisible(find.text('Coupon (SAVE10)'), 200, scrollable: find.byType(Scrollable).first);
    await t.scrollUntilVisible(find.text('Ask to Cancel'), 200, scrollable: find.byType(Scrollable).first);
    await t.pump(const Duration(seconds: 1));
    await t.tap(find.text('Ask to Cancel'));
    await t.pump(const Duration(seconds: 1));
    await t.enterText(find.byType(TextField), 'By mistake');
    await t.tap(find.text('Send Request'));
    await t.pump(const Duration(seconds: 1));
    expect(jsonEncode(sent.last.$2), '{"reason":"By mistake"}');
    expect(sent.last.$1, 'POST /api/customer/orders/CM1/cancel-request');
  });

  page('Rating an item of an order', (t) async {
    late AppState app;
    await show(
      t,
      Builder(builder: (c) => SingleChildScrollView(child: RateItems(order: (app = c.read<AppState>()).orders.first))),
    );
    expect(app.orders, isNotEmpty);
    await t.tap(find.bySemanticsLabel('4 stars'));
    await t.pump(const Duration(seconds: 1));
    await t.pump(const Duration(seconds: 1)); // the sheet has slid in
    await t.enterText(find.byType(TextField), 'Good');
    await t.tap(find.text('Submit'));
    await t.pump(const Duration(seconds: 1));
    await t.pump(const Duration(seconds: 1));
    expect(sent.last.$2, {'orderId': 'CM1', 'productId': 'p-1', 'rating': 4, 'text': 'Good'});
    expect(find.text('Good'), findsOneWidget);
  });

  page('Product page shows the stock, rating and reviews', (t) async {
    await show(t, const ProductDetailsScreen(productId: 'p-1'));
    expect(find.text('4.5 (2)'), findsOneWidget);
    expect(find.text('Only 3 left'), findsOneWidget);
    await t.scrollUntilVisible(find.text('Very fresh'), 200, scrollable: find.byType(Scrollable).first);
  });

  page('Support chat: reads the reply and sends a message', (t) async {
    final app = await show(t, const SupportChatScreen());
    expect(find.text('Hello Asha'), findsOneWidget);
    expect(app.supportUnread, 0);
    await t.enterText(find.byType(TextField), 'Hi');
    await t.tap(find.byTooltip('Send'));
    await t.pump(const Duration(seconds: 1));
    expect(find.text('Hi'), findsOneWidget);
    expect(sent.where((s) => s.$1 == 'POST /api/customer/support').single.$2, {'text': 'Hi'});
  });

  page('Notifications and coupons pages', (t) async {
    await show(t, const NotificationsScreen());
    expect(find.text('Weekend sale'), findsOneWidget);
    expect(sent.map((s) => s.$1), contains('POST /api/customer/notifications/read'));
    await close(t);
    await show(t, const CouponsScreen());
    expect(find.text('REFABC123'), findsOneWidget);
    expect(find.byType(CopyIcon), findsOneWidget);
  });
}
