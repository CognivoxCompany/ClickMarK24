import 'dart:async';

import 'package:flutter/foundation.dart' show ChangeNotifier;

import '../data/mock_data.dart' as mock;
import '../data/models.dart';

/// App-wide state: login, profile, cart, orders and franchise enquiries.
/// Everything is in memory for now. When the backend is ready, replace the
/// method bodies with API calls (and Firebase phone auth for login).
class AppState extends ChangeNotifier {
  // ---------- Bottom bar ----------
  int tab = 0;

  void setTab(int i) {
    tab = i;
    notifyListeners();
  }

  // ---------- Catalog ----------
  List<Category> get categories => [...mock.categories]..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
  List<Product> get products => mock.products;
  StoreSettings get settings => mock.storeSettings;

  Category? categoryById(String id) => mock.categories.where((c) => c.id == id).firstOrNull;
  Product? productById(String id) => mock.products.where((p) => p.id == id).firstOrNull;
  List<Product> get popular => [for (final id in mock.popularIds) ?productById(id)];
  List<Product> get recommended => [for (final id in mock.recommendedIds) ?productById(id)];
  List<String> get popularSearches => mock.popularSearches;

  List<Product> search(String query) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return [];
    return products.where((p) {
      final cat = categoryById(p.categoryId)?.name.toLowerCase() ?? '';
      return p.name.toLowerCase().contains(q) || p.description.toLowerCase().contains(q) || cat.contains(q);
    }).toList()..sort((a, b) => (b.available ? 1 : 0) - (a.available ? 1 : 0));
  }

  final List<String> recentSearches = [];

  void addRecentSearch(String q) {
    q = q.trim();
    if (q.isEmpty) return;
    recentSearches
      ..removeWhere((e) => e.toLowerCase() == q.toLowerCase())
      ..insert(0, q);
    if (recentSearches.length > 6) recentSearches.removeLast();
    notifyListeners();
  }

  void clearRecentSearches() {
    recentSearches.clear();
    notifyListeners();
  }

  List<Product> productsIn(String categoryId) =>
      products.where((p) => p.categoryId == categoryId).toList()..sort((a, b) => (b.available ? 1 : 0) - (a.available ? 1 : 0));

  // ---------- Auth & profile ----------
  String? phone;
  String name = '';
  String email = '';
  final List<Address> addresses = [];
  int defaultAddress = 0;

  Address? get selectedAddress => addresses.isEmpty ? null : addresses[defaultAddress.clamp(0, addresses.length - 1)];

  bool get isLoggedIn => phone != null && name.isNotEmpty;

  Future<void> sendOtp(String number) async {
    await Future.delayed(const Duration(milliseconds: 600));
    if (!RegExp(r'^\d{10}$').hasMatch(number)) throw 'Enter a valid 10-digit mobile number';
  }

  /// Returns true when this is a new customer (needs name).
  Future<bool> verifyOtp(String number, String otp) async {
    await Future.delayed(const Duration(milliseconds: 500));
    if (otp != mock.demoOtp) throw 'Wrong OTP, please try again';
    phone = number;
    notifyListeners();
    return name.isEmpty;
  }

  void saveProfile({required String newName, String newEmail = ''}) {
    name = newName.trim();
    email = newEmail.trim();
    notifyListeners();
  }

  void addAddress(Address a, {bool makeDefault = false}) {
    addresses.add(a);
    if (makeDefault || addresses.length == 1) defaultAddress = addresses.length - 1;
    _addDemoHistory();
    notifyListeners();
  }

  void updateAddress(int index, Address a) {
    addresses[index] = a;
    notifyListeners();
  }

  void removeAddress(int index) {
    addresses.removeAt(index);
    if (defaultAddress >= addresses.length) defaultAddress = 0;
    notifyListeners();
  }

  void setDefaultAddress(int index) {
    defaultAddress = index;
    notifyListeners();
  }

  void logout() {
    phone = null;
    name = '';
    email = '';
    addresses.clear();
    defaultAddress = 0;
    tab = 0;
    favourites.clear();
    cart.clear();
    notifyListeners();
  }

  // ---------- Notifications ----------
  DateTime? notificationsSeenAt;

  /// Red dot on the bell: an order update arrived since the Notifications page was last opened.
  bool get hasUnreadNotifications =>
      orders.any((o) => o.history.any((e) => notificationsSeenAt == null || e.at.isAfter(notificationsSeenAt!)));

  void markNotificationsSeen() {
    notificationsSeenAt = DateTime.now();
    notifyListeners();
  }

  // ---------- Favourites (kept on the phone for now) ----------
  final Set<String> favourites = {};

  bool isFavourite(String productId) => favourites.contains(productId);

  void toggleFavourite(String productId) {
    if (!favourites.remove(productId)) favourites.add(productId);
    notifyListeners();
  }

  List<Product> get favouriteProducts => [for (final id in favourites) ?productById(id)];

  /// Distinct products from delivered orders, most recent first ("Order Again" on Home).
  List<Product> get orderAgain {
    final seen = <String>{};
    final out = <Product>[];
    for (final o in orders.where((o) => o.status == 'Delivered')) {
      for (final i in o.items) {
        final p = productById(i.productId);
        if (p != null && seen.add(p.id)) out.add(p);
      }
    }
    return out;
  }

  /// Fake refresh until the API exists (pull-to-refresh).
  Future<void> refresh() async {
    await Future.delayed(const Duration(milliseconds: 900));
    notifyListeners();
  }

  // ---------- Cart ----------
  final Map<String, int> cart = {}; // productId -> qty

  int qtyOf(String productId) => cart[productId] ?? 0;
  int get cartCount => cart.values.fold(0, (s, q) => s + q);

  void setQty(String productId, int qty) {
    if (qty <= 0) {
      cart.remove(productId);
    } else {
      cart[productId] = qty;
    }
    notifyListeners();
  }

  void addToCart(String productId, [int qty = 1]) => setQty(productId, qtyOf(productId) + qty);

  void clearCart() {
    cart.clear();
    notifyListeners();
  }

  List<({Product product, int qty})> get cartLines => [
    for (final e in cart.entries)
      if (productById(e.key) case final p?) (product: p, qty: e.value),
  ];

  int get subtotal => cartLines.fold(0, (s, l) => s + l.product.price * l.qty);
  int get deliveryCharge {
    if (cart.isEmpty) return 0;
    if (settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove) return 0;
    return settings.deliveryCharge;
  }

  int get cartTotal => subtotal + deliveryCharge;
  bool get cartHasUnavailable => cartLines.any((l) => !l.product.available);

  /// How much more is needed to reach the store's minimum order (0 when reached).
  int get belowMinimum => cart.isEmpty ? 0 : (settings.minOrderValue - subtotal).clamp(0, settings.minOrderValue);
  bool get canCheckout => cart.isNotEmpty && !cartHasUnavailable && belowMinimum == 0;

  // ---------- Ratings (kept on the phone for now) ----------
  final Map<String, int> ratings = {};
  void rateOrder(String orderId, int stars) {
    ratings[orderId] = stars;
    notifyListeners();
  }

  // ---------- Orders ----------
  final List<Order> orders = [];
  int _nextOrderNo = 1015;

  List<Order> get activeOrders => orders.where((o) => o.isActive).toList();
  List<Order> get completedOrders => orders.where((o) => o.status == 'Delivered').toList();
  List<Order> get cancelledOrders => orders.where((o) => o.isClosed).toList();

  /// DEMO ONLY: two past orders so My Orders is not empty after the first login.
  void _addDemoHistory() {
    if (orders.isNotEmpty || addresses.isEmpty) return;
    final a = addresses.first;
    OrderItem item(String id, int qty) {
      final p = productById(id)!;
      return OrderItem(productId: p.id, name: p.name, price: p.price, qty: qty);
    }

    Order make(String id, int daysAgo, String status, List<OrderItem> items) {
      final at = DateTime.now().subtract(Duration(days: daysAgo, hours: 3));
      final sub = items.fold(0, (s, i) => s + i.total);
      return Order(
        id: id,
        customerName: name,
        phone: phone ?? '',
        address: a,
        notes: '',
        items: items,
        subtotal: sub,
        deliveryCharge: sub >= settings.freeDeliveryAbove ? 0 : settings.deliveryCharge,
        createdAt: at,
        status: status,
        history: [StatusEvent('Placed', at), StatusEvent(status, at.add(const Duration(minutes: 40)))],
        deliveryPersonName: status == 'Delivered' ? 'Ramesh Kumar' : null,
      );
    }

    orders.addAll([
      make('CM1012', 2, 'Delivered', [item('p-1', 2), item('p-9', 2), item('p-12', 1)]),
      make('CM1009', 5, 'Cancelled', [item('p-8', 1)]),
    ]);
  }

  /// Adds the available items of a past order to the cart again.
  int reorder(Order o) {
    var added = 0;
    for (final i in o.items) {
      final p = productById(i.productId);
      if (p != null && p.available) {
        cart[p.id] = (cart[p.id] ?? 0) + i.qty;
        added++;
      }
    }
    notifyListeners();
    return added;
  }

  /// Customer can cancel only before the store accepts. Later: PATCH /api/orders/:id/cancel
  void cancelOrder(Order o) {
    if (!o.canCancel) return;
    o.status = 'Cancelled';
    o.history.add(StatusEvent('Cancelled', DateTime.now(), note: 'Cancelled by customer'));
    notifyListeners();
  }

  Order? orderById(String id) => orders.where((o) => o.id == id).firstOrNull;

  Future<String> placeOrder({required String customerName, required String phoneNo, required Address address, String notes = ''}) async {
    await Future.delayed(const Duration(milliseconds: 700));
    final now = DateTime.now();
    final order = Order(
      id: 'CM${_nextOrderNo++}',
      customerName: customerName,
      phone: phoneNo,
      address: address,
      notes: notes,
      items: [for (final l in cartLines) OrderItem(productId: l.product.id, name: l.product.name, price: l.product.price, qty: l.qty)],
      subtotal: subtotal,
      deliveryCharge: deliveryCharge,
      createdAt: now,
      status: 'Placed',
      history: [StatusEvent('Placed', now)],
    );
    orders.insert(0, order);
    cart.clear();
    notifyListeners();
    _simulateProgress(order);
    return order.id;
  }

  /// DEMO ONLY: moves the order through the statuses so tracking can be seen
  /// without a backend. Remove when real status updates come from the API.
  void _simulateProgress(Order order) {
    const steps = ['Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered'];
    var i = 0;
    Timer.periodic(const Duration(seconds: 8), (t) {
      if (i >= steps.length || order.isClosed) {
        t.cancel();
        return;
      }
      order.status = steps[i++];
      order.history.add(StatusEvent(order.status, DateTime.now()));
      if (order.status == 'Picked Up' || order.status == 'Out for Delivery') {
        order.deliveryPersonName = 'Ramesh Kumar';
        order.deliveryPersonPhone = '9000000001';
      }
      notifyListeners();
    });
  }

  // ---------- Franchise ----------
  int _nextEnquiryNo = 2041;

  /// Returns the enquiry reference ID.
  Future<String> submitFranchiseEnquiry({
    required String name,
    required String phone,
    required String city,
    String email = '',
    String address = '',
    String investment = '',
    String message = '',
  }) async {
    // Later: POST /api/franchise-enquiries
    await Future.delayed(const Duration(milliseconds: 700));
    return 'FRQ${_nextEnquiryNo++}';
  }
}
