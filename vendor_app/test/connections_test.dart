import 'dart:convert';

import 'package:clickmark24_vendor/data/api.dart';
import 'package:clickmark24_vendor/screens/home_screen.dart';
import 'package:clickmark24_vendor/theme.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// The vendor app against a pretend server: notifications, support chat, stock, reviews, and the order's rider.
class Server {
  final sent = <(String, Object?)>[];
  var unread = 1;
  var latest = 'n-1';
  int? stock = 2;
  var available = true;
  final chat = <Map<String, Object?>>[
    {'id': 'm-1', 'from': 'admin', 'text': 'Hello, how can we help?', 'read': false, 'createdAt': '2027-01-01T05:00:00Z'},
  ];

  Map<String, Object?> get product => {
    'id': 'p-10', 'name': 'Kachori', 'price': 25, 'available': available, 'stock': stock, 'active': true, 'rating': 4.5, 'ratingCount': 2, 'categoryId': 'cat-4',
  };

  final order = {
    'id': 'CM24050', 'status': 'Accepted', 'createdAt': '2027-01-01T05:00:00Z', 'customerName': 'Rohit', 'paymentMethod': 'COD',
    'items': [{'productId': 'p-10', 'name': 'Kachori', 'comboName': 'Snack box', 'price': 20, 'qty': 2}],
    'itemCount': 2, 'amount': 40, 'commission': 4, 'payable': 36,
    'cancelRequest': {'status': 'pending', 'reason': 'Ordered by mistake'},
    'rider': {'name': 'Aman Verma', 'phone': '9876500001'},
    'history': [{'status': 'Placed', 'at': '2027-01-01T05:00:00Z'}],
  };

  Future<http.Response> handle(http.Request r) async {
    final body = r.body.isEmpty ? null : jsonDecode(r.body);
    if (r.method != 'GET') sent.add(('${r.method} ${r.url.path}', body));
    Object? out;
    switch ('${r.method} ${r.url.path.replaceFirst('/api/vendor', '')}') {
      case 'GET /api/health':
        out = {'devAuthBypass': true};
      case 'GET /me':
        out = {'id': 'v-1', 'name': 'Suresh Sharma', 'shopName': 'Sharma Snacks', 'phone': '9876543210', 'email': 'shop@example.test', 'approval': 'approved', 'active': true};
      case 'GET /summary':
        out = {'products': {'total': 1, 'active': 1}, 'orders': {'open': 1, 'total': 1}, 'earnings': {}};
      case 'GET /orders':
        out = {'items': [order], 'total': 1};
      case 'GET /orders/CM24050':
        out = order;
      case 'GET /products':
        out = [product];
      case 'PATCH /products/p-10/stock':
        stock = (body as Map)['stock'] as int?;
        available = stock != 0;
        out = product;
      case 'GET /notifications/unread':
        out = {'unread': unread, 'latest': unread == 0 ? null : {'id': latest, 'title': 'New order #CM24050'}};
      case 'GET /support/unread':
        out = {'unread': chat.where((m) => m['from'] == 'admin' && m['read'] == false).length};
      case 'GET /notifications':
        out = [
          {'id': 'n-1', 'title': 'New order #CM24050', 'message': '2 × Kachori', 'type': 'order', 'orderId': 'CM24050', 'read': unread == 0, 'createdAt': '2027-01-01T05:00:00Z'},
        ];
      case 'POST /notifications/read':
        unread = 0;
      case 'GET /support':
        out = chat;
      case 'POST /support/read':
        for (final m in chat) {
          m['read'] = true;
        }
      case 'POST /support':
        chat.add({'id': 'm-${chat.length + 1}', 'from': 'customer', 'text': (body as Map)['text'], 'read': false, 'createdAt': '2027-01-01T05:01:00Z'});
        out = chat.last;
      case 'GET /reviews':
        out = {
          'items': [{'id': 'r-1', 'productName': 'Kachori', 'name': 'Rohit', 'rating': 4, 'text': 'Very crisp', 'createdAt': '2027-01-01T05:00:00Z'}],
          'total': 1, 'average': 4,
        };
      default:
        return http.Response('{"error":{"message":"Not in the test server: ${r.method} ${r.url.path}"}}', 404);
    }
    return http.Response(out == null ? '' : jsonEncode(out), 200, headers: {'content-type': 'application/json; charset=utf-8'});
  }
}

void main() {
  /// Opens the home screen on a phone-sized screen and runs [body].
  void onHome(String name, Future<void> Function(WidgetTester t, Server s) body) => testWidgets(name, (t) {
    final s = Server();
    return http.runWithClient(() async {
      t.view.physicalSize = const Size(390, 844);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.reset);
      SharedPreferences.setMockInitialValues({'devSignedIn': true});
      await Api.instance.init();
      final me = await Api.instance.me();
      await t.pumpWidget(MaterialApp(theme: buildTheme(), home: HomeScreen(vendor: me)));
      await t.pumpAndSettle();
      await body(t, s);
      await t.pumpWidget(const SizedBox()); // stops the timers
    }, () => MockClient(s.handle));
  });

  onHome('the bell counts, lists and opens notifications', (t, s) async {
    expect(find.descendant(of: find.byType(AppBar), matching: find.text('1')), findsOneWidget);
    await t.tap(find.byTooltip('Notifications'));
    await t.pumpAndSettle();
    await t.tap(find.text('New order #CM24050'));
    await t.pumpAndSettle();
    expect(find.textContaining('asked to cancel this order (“Ordered by mistake”)'), findsOneWidget);
    expect(find.text('Combo: Snack box'), findsOneWidget);
    await t.scrollUntilVisible(find.text('Aman Verma'), 200, scrollable: find.byType(Scrollable).last);
    expect(find.byTooltip('Call Aman Verma'), findsOneWidget);
    expect(s.unread, 0);
  });

  onHome('a new notification while the app is open shows a message, once', (t, s) async {
    expect(find.byType(SnackBar), findsNothing);
    s.latest = 'n-2';
    await t.pump(const Duration(seconds: 31));
    await t.pumpAndSettle();
    expect(find.byType(SnackBar), findsOneWidget);
    await t.pump(const Duration(seconds: 31));
    await t.pumpAndSettle();
    expect(find.byType(SnackBar), findsNothing);
  });

  onHome('the stock can be changed from the product list', (t, s) async {
    await t.tap(find.text('Products'));
    await t.pumpAndSettle();
    expect(find.text('★ 4.5 (2)'), findsOneWidget);
    await t.tap(find.text('2 left'));
    await t.pumpAndSettle();
    await t.enterText(find.widgetWithText(TextField, 'Pieces left'), '0');
    await t.tap(find.text('Save'));
    await t.pumpAndSettle();
    expect(s.stock, 0);
    expect(find.text('0 left'), findsOneWidget);
    await t.tap(find.text('0 left'));
    await t.pumpAndSettle();
    await t.enterText(find.widgetWithText(TextField, 'Pieces left'), '');
    await t.tap(find.text('Save'));
    await t.pumpAndSettle();
    expect(s.stock, null);
    expect(find.text('Stock not counted'), findsOneWidget);
  });

  onHome('support chat and reviews open from the profile', (t, s) async {
    await t.tap(find.text('Profile'));
    await t.pumpAndSettle();
    await t.tap(find.text('Support chat'));
    await t.pumpAndSettle();
    expect(find.text('Hello, how can we help?'), findsOneWidget);
    await t.enterText(find.byType(TextField).last, 'When is my payout?');
    await t.tap(find.byTooltip('Send'));
    await t.pumpAndSettle();
    expect([for (final (what, body) in s.sent) if (what == 'POST /api/vendor/support') (body as Map)['text']], ['When is my payout?']);
    expect(find.text('When is my payout?'), findsOneWidget);
    await t.pageBack();
    await t.pumpAndSettle();
    expect(s.chat.first['read'], true);
    await t.tap(find.text('Reviews'));
    await t.pumpAndSettle();
    expect(find.text('Very crisp'), findsOneWidget);
  });
}
