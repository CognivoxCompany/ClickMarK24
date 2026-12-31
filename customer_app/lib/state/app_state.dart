import 'dart:async';

import 'package:flutter/foundation.dart' show ChangeNotifier;

import '../data/api.dart';
import '../data/models.dart';
import '../data/push.dart';

/// App-wide state: login, profile, cart, orders and franchise enquiries.
/// Catalog, profile, addresses and orders come from the backend (/api/customer/*);
/// the cart, favourites, recent searches and ratings are kept on the phone.
class AppState extends ChangeNotifier {
  final Api _api = Api.instance;

  // ---------- Start-up ----------
  bool ready = false;

  /// Set when the catalog could not be loaded (no internet / server down). Pull to refresh retries.
  String? catalogError;

  /// Called once by the splash screen: Firebase, saved session, catalog and (if signed in) profile + orders.
  Future<void> init() async {
    if (ready) return;
    await _api.init();
    await PushService.instance.init();
    // A notification about an order arrived while the app is open: refresh that order.
    PushService.instance.onOrderUpdate = (id) {
      if (_api.isSignedIn) loadOrder(id).catchError((_) {});
    };
    _restoreLocal();
    await Future.wait([
      loadCatalog(),
      if (_api.isSignedIn) _loadAccount(),
    ]);
    ready = true;
    notifyListeners();
  }

  // ---------- Bottom bar ----------
  int tab = 0;

  void setTab(int i) {
    tab = i;
    notifyListeners();
  }

  // ---------- Catalog ----------
  List<Category> _categories = [];
  List<Product> _products = [];
  StoreSettings settings = const StoreSettings(storeName: 'Click Mart 24', phone: '', deliveryCharge: 0, freeDeliveryAbove: 0);

  List<Category> get categories => _categories;
  List<Product> get products => _products;

  Future<void> loadCatalog() async {
    try {
      final results = await Future.wait([
        _api.get('/api/customer/store'),
        _api.get('/api/customer/categories'),
        _api.get('/api/customer/products'),
      ]);
      settings = StoreSettings.fromJson(results[0] as Map);
      _categories = [for (final c in results[1] as List) Category.fromJson(c as Map)]
        ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
      _products = [for (final p in results[2] as List) Product.fromJson(p as Map)];
      catalogError = null;
    } catch (e) {
      catalogError = e.toString();
    }
    notifyListeners();
  }

  Category? categoryById(String id) => _categories.where((c) => c.id == id).firstOrNull;
  Product? productById(String id) => _products.where((p) => p.id == id).firstOrNull;

  /// "Sponsored" on Home: products the store promotes.
  List<Product> get sponsored => _products.where((p) => p.sponsored && p.available).toList();

  /// In stock first, then sponsored ones.
  static int _byStock(Product a, Product b) =>
      a.available != b.available ? (a.available ? -1 : 1) : (b.sponsored ? 1 : 0) - (a.sponsored ? 1 : 0);

  /// "Popular" on Home: tagged products (Bestseller, New Arrival...) first, then other in-stock items.
  List<Product> get popular {
    final tagged = _products.where((p) => p.available && p.tag != null);
    final rest = _products.where((p) => p.available && p.tag == null);
    return [...tagged, ...rest].take(6).toList();
  }

  /// "Top Deals" on Home: in-stock items below their MRP, biggest discount first.
  List<Product> get deals {
    final list = _products.where((p) => p.available && p.hasDiscount).toList()
      ..sort((a, b) => b.discountPercent.compareTo(a.discountPercent));
    return list.take(10).toList();
  }

  /// "Recommended for You": in-stock items not already shown in Popular or Top Deals.
  List<Product> get recommended {
    final shown = {for (final p in [...popular, ...deals]) p.id};
    return _products.where((p) => p.available && !shown.contains(p.id)).take(6).toList();
  }

  List<String> get popularSearches => [for (final c in _categories.take(6)) c.name];

  List<Product> search(String query) {
    final q = query.trim().toLowerCase();
    if (q.isEmpty) return [];
    return products.where((p) {
      final cat = categoryById(p.categoryId)?.name.toLowerCase() ?? '';
      return p.name.toLowerCase().contains(q) || p.description.toLowerCase().contains(q) || cat.contains(q);
    }).toList()..sort(_byStock);
  }

  final List<String> recentSearches = [];

  void addRecentSearch(String q) {
    q = q.trim();
    if (q.isEmpty) return;
    recentSearches
      ..removeWhere((e) => e.toLowerCase() == q.toLowerCase())
      ..insert(0, q);
    if (recentSearches.length > 6) recentSearches.removeLast();
    _saveLocal();
    notifyListeners();
  }

  void clearRecentSearches() {
    recentSearches.clear();
    _saveLocal();
    notifyListeners();
  }

  List<Product> productsIn(String categoryId) =>
      products.where((p) => p.categoryId == categoryId).toList()..sort(_byStock);

  // ---------- Auth & profile ----------
  String? phone;
  String name = '';
  String email = '';
  final List<Address> addresses = [];

  int get defaultAddress {
    final i = addresses.indexWhere((a) => a.isDefault);
    return i < 0 ? 0 : i;
  }

  Address? get selectedAddress => addresses.isEmpty ? null : addresses[defaultAddress];

  bool get isLoggedIn => _api.isSignedIn && phone != null && name.isNotEmpty;

  Future<void> sendOtp(String number) => _api.sendOtp(number);

  /// True when Android read the OTP SMS by itself.
  bool get otpAutoFilled => _api.hasAutoCredential;

  /// Returns true when this is a new customer (needs name).
  Future<bool> verifyOtp(String number, String otp) async {
    await _api.verifyOtp(number, otp);
    await _loadAccount();
    return name.isEmpty;
  }

  Future<void> _loadAccount() async {
    try {
      _applyProfile(await _api.get('/api/customer/me') as Map);
    } on ApiException catch (e) {
      if (e.status == 401 || e.status == 403) {
        await _api.signOut(); // token no longer valid, or account blocked
        _clearAccount();
        notifyListeners();
        if (e.status == 403) rethrow;
        return;
      }
      rethrow;
    }
    unawaited(PushService.instance.register(_api)); // order notifications on this phone
    await loadOrders();
  }

  void _applyProfile(Map j) {
    phone = '${j['phone'] ?? ''}';
    name = '${j['name'] ?? ''}';
    email = '${j['email'] ?? ''}';
    _setAddresses(j['addresses']);
    notifyListeners();
  }

  void _setAddresses(Object? list) {
    addresses
      ..clear()
      ..addAll([for (final a in (list as List? ?? const [])) Address.fromJson(a as Map)]);
  }

  Future<void> saveProfile({required String newName, String newEmail = ''}) async {
    _applyProfile(await _api.put('/api/customer/me', {'name': newName.trim(), 'email': newEmail.trim()}) as Map);
  }

  Future<void> addAddress(Address a, {bool makeDefault = false}) async {
    await _api.post('/api/customer/addresses', a.toJson(makeDefault: makeDefault || addresses.isEmpty));
    await _reloadAddresses();
  }

  Future<void> updateAddress(int index, Address a, {bool makeDefault = false}) async {
    final id = addresses[index].id;
    await _api.put('/api/customer/addresses/$id', a.toJson(makeDefault: makeDefault || addresses[index].isDefault));
    await _reloadAddresses();
  }

  Future<void> removeAddress(int index) async {
    _setAddresses(await _api.delete('/api/customer/addresses/${addresses[index].id}'));
    notifyListeners();
  }

  Future<void> setDefaultAddress(int index) async {
    if (addresses[index].isDefault) return;
    _setAddresses(await _api.patch('/api/customer/addresses/${addresses[index].id}/default'));
    notifyListeners();
  }

  Future<void> _reloadAddresses() async {
    _setAddresses(await _api.get('/api/customer/addresses'));
    notifyListeners();
  }

  /// Deletes the customer's account on the server (name, number, email, addresses, login), then signs out.
  Future<void> deleteAccount() async {
    await _api.delete('/api/customer/me');
    await logout();
  }

  Future<void> logout() async {
    await PushService.instance.unregister(_api); // while still signed in
    await _api.signOut();
    _clearAccount();
    tab = 0;
    cart.clear();
    _saveLocal();
    notifyListeners();
  }

  void _clearAccount() {
    phone = null;
    name = '';
    email = '';
    addresses.clear();
    orders.clear();
    _pollTimer?.cancel();
  }

  // ---------- Notifications ----------
  DateTime? notificationsSeenAt;

  /// Red dot on the bell: an order update arrived since the Notifications page was last opened.
  bool get hasUnreadNotifications =>
      orders.any((o) => o.history.any((e) => notificationsSeenAt == null || e.at.isAfter(notificationsSeenAt!)));

  void markNotificationsSeen() {
    notificationsSeenAt = DateTime.now();
    _saveLocal();
    notifyListeners();
  }

  // ---------- Favourites (kept on the phone) ----------
  final Set<String> favourites = {};

  bool isFavourite(String productId) => favourites.contains(productId);

  void toggleFavourite(String productId) {
    if (!favourites.remove(productId)) favourites.add(productId);
    _saveLocal();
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

  /// Pull-to-refresh: catalog, and orders when signed in.
  Future<void> refresh() async {
    await Future.wait([
      loadCatalog(),
      if (isLoggedIn) loadOrders().catchError((_) {}),
    ]);
  }

  // ---------- Cart ----------
  final Map<String, int> cart = {}; // CartLine.keyOf(productId, size) -> qty

  /// Quantity of one cart row.
  int qtyOf(String key) => cart[key] ?? 0;

  /// Quantity of a product, all its sizes together.
  int qtyOfProduct(String productId) =>
      cart.entries.fold(0, (s, e) => e.key == productId || e.key.startsWith('$productId|') ? s + e.value : s);
  int get cartCount => cart.values.fold(0, (s, q) => s + q);

  void setQty(String key, int qty) {
    if (qty <= 0) {
      cart.remove(key);
    } else {
      cart[key] = qty;
    }
    _saveLocal();
    notifyListeners();
  }

  void addToCart(String key, [int qty = 1]) => setQty(key, qtyOf(key) + qty);

  void clearCart() {
    cart.clear();
    _saveLocal();
    notifyListeners();
  }

  List<CartLine> get cartLines => [
    for (final e in cart.entries)
      if (e.key.indexOf('|') case final cut)
        if (productById(cut < 0 ? e.key : e.key.substring(0, cut)) case final p?)
          CartLine(key: e.key, product: p, sizeName: cut < 0 ? null : e.key.substring(cut + 1), qty: e.value),
  ];

  int get subtotal => cartLines.fold(0, (s, l) => s + l.total);

  /// The prices in the cart already include delivery (store setting, or every product in the cart). Same rule as the server.
  bool get deliveryIncluded => settings.deliveryIncluded || (cart.isNotEmpty && cartLines.every((l) => l.product.deliveryIncluded));

  /// Km from the shop to the selected address, or null when unknown.
  double? get _distanceKm => settings.distanceTo(selectedAddress);

  /// The payment method shown before the customer picks one: Cash on Delivery unless the store switched it off.
  bool get payOnlineByDefault => !settings.codAvailable && settings.onlinePaymentAvailable;

  int deliveryChargeFor({required bool payOnline}) {
    if (cart.isEmpty || deliveryIncluded) return 0;
    if (settings.freeDeliveryAbove > 0 && subtotal >= settings.freeDeliveryAbove) return 0;
    return settings.deliveryFee(_distanceKm, payOnline: payOnline);
  }

  int cartTotalFor({required bool payOnline}) =>
      subtotal +
      deliveryChargeFor(payOnline: payOnline) +
      settings.extraCharges(payOnline: payOnline).fold(0, (s, c) => s + c.amount);
  bool get cartHasUnavailable => cartLines.any((l) => !l.available);

  /// How much more is needed to reach the store's minimum order (0 when reached).
  int get belowMinimum => cart.isEmpty ? 0 : (minOrder - subtotal).clamp(0, minOrder);
  int get minOrder => settings.minOrderFor(_distanceKm);
  bool get canCheckout => cart.isNotEmpty && !cartHasUnavailable && belowMinimum == 0;

  // ---------- Ratings (kept on the phone) ----------
  final Map<String, int> ratings = {};
  void rateOrder(String orderId, int stars) {
    ratings[orderId] = stars;
    _saveLocal();
    notifyListeners();
  }

  // ---------- Orders ----------
  final List<Order> orders = [];
  Timer? _pollTimer;

  List<Order> get activeOrders => orders.where((o) => o.isActive).toList();
  List<Order> get completedOrders => orders.where((o) => o.status == 'Delivered').toList();
  List<Order> get cancelledOrders => orders.where((o) => o.isClosed).toList();

  Future<void> loadOrders() async {
    final res = await _api.get('/api/customer/orders?limit=50') as Map;
    final list = [for (final o in res['orders'] as List) Order.fromJson(o as Map)];
    // The list has no delivery partner details: keep the ones already known, fetch the rest for active orders.
    for (final o in list) {
      final old = orderById(o.id);
      o.deliveryPersonName ??= old?.deliveryPersonName;
      o.deliveryPersonPhone ??= old?.deliveryPersonPhone;
    }
    orders
      ..clear()
      ..addAll(list);
    notifyListeners();
    await Future.wait([for (final o in activeOrders) loadOrder(o.id).catchError((_) {})]);
    _schedulePolling();
  }

  /// Fresh details and tracking for one order (status history + delivery partner).
  Future<void> loadOrder(String id) async {
    final o = Order.fromJson(await _api.get('/api/customer/orders/$id') as Map);
    final i = orders.indexWhere((e) => e.id == id);
    if (i < 0) {
      orders.insert(0, o);
    } else {
      orders[i] = o;
    }
    notifyListeners();
  }

  /// While an order is on its way, check for status updates every 20 seconds.
  void _schedulePolling() {
    _pollTimer?.cancel();
    if (activeOrders.isEmpty || !_api.isSignedIn) return;
    _pollTimer = Timer.periodic(const Duration(seconds: 20), (t) async {
      if (activeOrders.isEmpty || !_api.isSignedIn) {
        t.cancel();
        return;
      }
      try {
        await Future.wait([for (final o in activeOrders) loadOrder(o.id)]);
      } catch (_) {
        // offline for now: try again on the next tick
      }
      if (activeOrders.isEmpty) t.cancel();
    });
  }

  /// Adds the available items of a past order to the cart again.
  int reorder(Order o) {
    var added = 0;
    for (final i in o.items) {
      final p = productById(i.productId);
      if (p == null) continue;
      final line = CartLine(key: CartLine.keyOf(p.id, i.size), product: p, sizeName: i.size, qty: i.qty);
      if (!line.available) continue;
      cart[line.key] = qtyOf(line.key) + i.qty;
      added++;
    }
    _saveLocal();
    notifyListeners();
    return added;
  }

  /// Customer can cancel only before the store accepts.
  Future<void> cancelOrder(Order o) async {
    if (!o.canCancel) return;
    final updated = Order.fromJson(await _api.post('/api/customer/orders/${o.id}/cancel', {'reason': 'Cancelled by customer'}) as Map);
    final i = orders.indexWhere((e) => e.id == o.id);
    if (i >= 0) orders[i] = updated;
    notifyListeners();
  }

  Order? orderById(String id) => orders.where((o) => o.id == id).firstOrNull;

  /// Places a Cash on Delivery order. Prices and the delivery charge are checked by the server.
  Map<String, Object?> _checkoutBody(Address address, String notes) => {
    'items': [for (final l in cartLines) {'productId': l.product.id, 'qty': l.qty, if (l.size != null) 'size': l.size!.name}],
    'notes': notes,
    if (address.id != null) 'addressId': address.id else 'address': address.toJson(),
  };

  String _addPlacedOrder(Map json) {
    final order = Order.fromJson(json);
    orders.removeWhere((o) => o.id == order.id);
    orders.insert(0, order);
    cart.clear();
    _saveLocal();
    notifyListeners();
    _schedulePolling();
    return order.id;
  }

  /// Cash on Delivery. Returns the order ID.
  Future<String> placeOrder({required String customerName, required String phoneNo, required Address address, String notes = ''}) async {
    return _addPlacedOrder(await _api.post('/api/customer/orders', _checkoutBody(address, notes)) as Map);
  }

  /// Online payment, step 1: the server prices the cart and opens a Razorpay order.
  /// Returns { keyId, razorpayOrderId, amount (paise), currency, total, name, phone, email }.
  Future<Map> startOnlinePayment({required Address address, String notes = ''}) async {
    return await _api.post('/api/customer/orders/online', _checkoutBody(address, notes)) as Map;
  }

  /// Online payment, step 2: send Razorpay's success values; the server checks the signature and places the order.
  Future<String> verifyOnlinePayment({required String razorpayOrderId, required String paymentId, required String signature}) async {
    final res = await _api.post('/api/customer/orders/online/verify', {
      'razorpay_order_id': razorpayOrderId,
      'razorpay_payment_id': paymentId,
      'razorpay_signature': signature,
    }) as Map;
    return _addPlacedOrder(res);
  }

  /// Tells the server a payment attempt failed or was cancelled (best effort; nothing is placed).
  Future<void> reportPaymentFailed(String razorpayOrderId, String reason) async {
    try {
      await _api.post('/api/customer/orders/online/failed', {'razorpay_order_id': razorpayOrderId, 'reason': reason});
    } catch (_) {}
  }

  // ---------- Franchise ----------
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
    final res = await _api.post('/api/customer/enquiries', {
      'name': name,
      'phone': phone.replaceAll(RegExp(r'\D'), ''),
      'city': city,
      'email': email,
      'address': address,
      'investment': investment,
      'message': message,
    }) as Map;
    return '${res['referenceId'] ?? res['id']}';
  }

  // ---------- Saved on the phone ----------
  void _restoreLocal() {
    final p = _api.prefs;
    favourites
      ..clear()
      ..addAll(p.getStringList('favourites') ?? const []);
    recentSearches
      ..clear()
      ..addAll(p.getStringList('recentSearches') ?? const []);
    cart.clear();
    for (final e in p.getStringList('cart') ?? const <String>[]) {
      final cut = e.lastIndexOf('='); // a size name may contain "=" too
      final qty = cut < 1 ? null : int.tryParse(e.substring(cut + 1));
      if (qty != null && qty > 0) cart[e.substring(0, cut)] = qty;
    }
    ratings.clear();
    for (final e in p.getStringList('ratings') ?? const <String>[]) {
      final parts = e.split('=');
      final stars = parts.length == 2 ? int.tryParse(parts[1]) : null;
      if (stars != null) ratings[parts[0]] = stars;
    }
    final seen = p.getString('notificationsSeenAt');
    notificationsSeenAt = seen == null ? null : DateTime.tryParse(seen);
  }

  void _saveLocal() {
    final p = _api.prefs;
    p.setStringList('favourites', favourites.toList());
    p.setStringList('recentSearches', recentSearches);
    p.setStringList('cart', [for (final e in cart.entries) '${e.key}=${e.value}']);
    p.setStringList('ratings', [for (final e in ratings.entries) '${e.key}=${e.value}']);
    if (notificationsSeenAt != null) p.setString('notificationsSeenAt', notificationsSeenAt!.toIso8601String());
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }
}
