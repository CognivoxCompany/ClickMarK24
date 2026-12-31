// Data models for the customer app. They match the JSON of the backend's /api/customer endpoints.

import 'dart:math';

import 'api.dart';

int _int(Object? v) => v is num ? v.round() : int.tryParse('$v') ?? 0;
String _str(Object? v) => v == null ? '' : '$v';
DateTime _date(Object? v) => DateTime.tryParse(_str(v))?.toLocal() ?? DateTime.now();

class Category {
  final String id;
  final String name;
  final String emoji;
  final String? image; // asset path
  final String description;
  final int sortOrder;

  const Category({required this.id, required this.name, required this.emoji, required this.sortOrder, this.image, this.description = ''});

  factory Category.fromJson(Map j) => Category(
    id: _str(j['id']),
    name: _str(j['name']),
    emoji: _str(j['emoji']),
    image: Api.imageFrom(j['image']),
    description: _str(j['description']),
    sortOrder: _int(j['sortOrder']),
  );
}

/// One size of a product (S, M, L, 1, 2, 250 g...). [price] is null when it costs the same as the product.
class ProductSize {
  final String name;
  final int? price;
  final bool available;
  const ProductSize({required this.name, this.price, this.available = true});

  factory ProductSize.fromJson(Map j) =>
      ProductSize(name: _str(j['name']), price: j['price'] == null ? null : _int(j['price']), available: j['available'] != false);
}

class Product {
  final String id;
  final String name;
  final String categoryId;
  final int price;
  final String description;
  final String? image; // asset path for now, network URL once the API is ready
  final bool available;

  /// Optional printed price (MRP). When higher than [price], the app shows it struck through with a % OFF badge.
  final int? mrp;

  /// Optional badge such as 'Bestseller' or 'New Arrival'.
  final String? tag;

  /// All photos; the first one is [image].
  final List<String> images;

  /// Sizes to choose from (empty when there is only one).
  final List<ProductSize> sizes;

  /// Promoted by the store: shown first, with a "Sponsored" badge.
  final bool sponsored;

  /// The delivery charge is already in the price.
  final bool deliveryIncluded;

  /// Pieces left, all sizes together. Null when the store doesn't count this product.
  final int? stock;

  /// Average of the customers' reviews (one decimal), and how many there are.
  final double rating;
  final int ratingCount;

  const Product({
    required this.id,
    required this.name,
    required this.categoryId,
    required this.price,
    required this.description,
    this.image,
    this.available = true,
    this.mrp,
    this.tag,
    this.images = const [],
    this.sizes = const [],
    this.sponsored = false,
    this.deliveryIncluded = false,
    this.stock,
    this.rating = 0,
    this.ratingCount = 0,
  });

  factory Product.fromJson(Map j) {
    final tag = _str(j['tag']).trim();
    final image = Api.imageFrom(j['image']);
    final images = [for (final i in (j['images'] as List? ?? const [])) ?Api.imageFrom(i)];
    final sizes = [for (final s in (j['sizes'] as List? ?? const [])) ProductSize.fromJson(s as Map)];
    return Product(
      id: _str(j['id']),
      name: _str(j['name']),
      categoryId: _str(j['categoryId']),
      price: _int(j['price']),
      description: _str(j['description']),
      image: image ?? images.firstOrNull,
      available: j['available'] != false && (sizes.isEmpty || sizes.any((s) => s.available)),
      mrp: j['mrp'] == null ? null : _int(j['mrp']),
      tag: tag.isEmpty ? null : tag,
      images: images.isEmpty ? [?image] : images,
      sizes: sizes,
      sponsored: j['sponsored'] == true,
      deliveryIncluded: j['deliveryIncluded'] == true,
      stock: j['stock'] == null ? null : _int(j['stock']),
      rating: (j['rating'] as num?)?.toDouble() ?? 0,
      ratingCount: _int(j['ratingCount']),
    );
  }

  bool get hasSizes => sizes.isNotEmpty;
  ProductSize? sizeNamed(String? name) => sizes.where((s) => s.name == name).firstOrNull;
  int priceOf(ProductSize? size) => size?.price ?? price;

  /// Lowest price among the sizes, and whether the sizes cost different amounts ("From ₹299").
  int get lowestPrice => hasSizes ? sizes.map(priceOf).reduce((a, b) => a < b ? a : b) : price;
  bool get priceVaries => sizes.map(priceOf).toSet().length > 1;

  bool get hasDiscount => mrp != null && mrp! > price;
  int get discountPercent => hasDiscount ? ((mrp! - price) * 100 / mrp!).round() : 0;
}

/// One row of the cart: a product, or one size of it.
class CartLine {
  final String key; // "productId" or "productId|size"
  final Product product;
  final ProductSize? size;
  final bool available;
  final int qty;

  CartLine({required this.key, required this.product, required this.qty, String? sizeName})
    : size = product.sizeNamed(sizeName),
      available =
          product.available && (product.hasSizes || sizeName != null ? (product.sizeNamed(sizeName)?.available ?? false) : true),
      name = sizeName == null ? product.name : '${product.name} ($sizeName)';

  final String name;
  int get price => product.priceOf(size);
  int get total => price * qty;
  int get saved => (product.mrp ?? 0) > price ? (product.mrp! - price) * qty : 0;

  static String keyOf(String productId, [String? size]) => size == null ? productId : '$productId|$size';
}

class Address {
  /// Server id of a saved address (null for one not saved yet).
  final String? id;
  final bool isDefault;
  final String label; // Home, Office, Other
  final String name; // receiver
  final String phone;
  final String house; // house / flat / building no.
  final String area; // street / area / landmark
  final String city;
  final String state;
  final String pincode;

  /// GPS position when the address was picked with "Use my current location" (helps the delivery partner).
  final double? lat;
  final double? lng;

  const Address({
    this.id,
    this.isDefault = false,
    required this.label,
    required this.name,
    required this.phone,
    required this.house,
    required this.area,
    required this.city,
    required this.state,
    required this.pincode,
    this.lat,
    this.lng,
  });

  factory Address.fromJson(Map j) => Address(
    id: j['id'] == null ? null : _str(j['id']),
    isDefault: j['isDefault'] == true,
    label: _str(j['label']).isEmpty ? 'Home' : _str(j['label']),
    name: _str(j['name']),
    phone: _str(j['phone']),
    house: _str(j['house']).isEmpty ? _str(j['line']) : _str(j['house']),
    area: _str(j['area']),
    city: _str(j['city']),
    state: _str(j['state']),
    pincode: _str(j['pincode']),
    lat: (j['lat'] as num?)?.toDouble(),
    lng: (j['lng'] as num?)?.toDouble(),
  );

  Map<String, Object?> toJson({bool? makeDefault}) => {
    'label': label,
    'name': name,
    'phone': phone,
    'house': house,
    'area': area,
    'city': city,
    'state': state,
    'pincode': pincode,
    'lat': lat,
    'lng': lng,
    'isDefault': makeDefault ?? isDefault,
  };

  bool get hasLocation => lat != null && lng != null;

  String get line => '$house, $area';
  String get full => '$house, $area, $city, $state – $pincode';
}

class OrderItem {
  final String productId;
  final String name;
  final int price;
  final int qty;
  final String? size;
  final String? comboName; // the combo offer it was picked for

  const OrderItem({required this.productId, required this.name, required this.price, required this.qty, this.size, this.comboName});

  factory OrderItem.fromJson(Map j) => OrderItem(
    productId: _str(j['productId']),
    name: _str(j['name']),
    price: _int(j['price']),
    qty: _int(j['qty']),
    size: _str(j['size']).isEmpty ? null : _str(j['size']),
    comboName: _str(j['comboName']).isEmpty ? null : _str(j['comboName']),
  );

  int get total => price * qty;
}

class StatusEvent {
  final String status;
  final DateTime at;
  final String? note;

  const StatusEvent(this.status, this.at, {this.note});

  factory StatusEvent.fromJson(Map j) {
    final note = _str(j['note']).trim();
    return StatusEvent(_str(j['status']), _date(j['at']), note: note.isEmpty ? null : note);
  }
}

/// The customer asked the store to cancel an accepted order.
class CancelRequest {
  final String status; // pending | approved | declined
  final String reason;
  final String note; // the store's answer
  const CancelRequest({required this.status, this.reason = '', this.note = ''});

  static CancelRequest? from(Object? j) =>
      j is Map && _str(j['status']).isNotEmpty ? CancelRequest(status: _str(j['status']), reason: _str(j['reason']), note: _str(j['note'])) : null;
}

class Order {
  final String id;
  final String customerName;
  final String phone;
  final Address address;
  final String notes;
  final List<OrderItem> items;
  final int subtotal;
  final int deliveryCharge;
  final List<ExtraCharge> surcharges; // rain, festival... already in [total]
  final int total;
  final DateTime createdAt;
  String status;
  String? deliveryPersonName;
  String? deliveryPersonPhone;
  final List<StatusEvent> history;
  final String paymentMethod; // COD | Online
  final String paymentStatus; // pending | paid | failed | refunded
  final String couponCode;
  final int discount; // already taken off [total]
  final bool canRequestCancel; // accepted already: the store decides
  final CancelRequest? cancelRequest;

  Order({
    required this.id,
    required this.customerName,
    required this.phone,
    required this.address,
    required this.notes,
    required this.items,
    required this.subtotal,
    required this.deliveryCharge,
    this.surcharges = const [],
    required this.total,
    required this.createdAt,
    required this.status,
    required this.history,
    this.deliveryPersonName,
    this.deliveryPersonPhone,
    this.paymentMethod = 'COD',
    this.paymentStatus = 'pending',
    this.couponCode = '',
    this.discount = 0,
    this.canRequestCancel = false,
    this.cancelRequest,
  });

  factory Order.fromJson(Map j) {
    final rider = j['deliveryPerson'] is Map ? j['deliveryPerson'] as Map : null;
    return Order(
      id: _str(j['id']),
      customerName: _str(j['customerName']),
      phone: _str(j['phone']),
      address: Address.fromJson((j['address'] as Map?) ?? const {}),
      notes: _str(j['notes']),
      items: [for (final i in (j['items'] as List? ?? const [])) OrderItem.fromJson(i as Map)],
      subtotal: _int(j['subtotal']),
      deliveryCharge: _int(j['deliveryCharge']),
      surcharges: [for (final s in (j['surcharges'] as List? ?? const [])) ExtraCharge.fromJson(s as Map)],
      total: _int(j['total']),
      createdAt: _date(j['createdAt']),
      status: _str(j['status']),
      history: [for (final h in (j['history'] as List? ?? const [])) StatusEvent.fromJson(h as Map)],
      deliveryPersonName: rider == null ? null : _str(rider['name']),
      deliveryPersonPhone: rider == null ? null : _str(rider['phone']),
      paymentMethod: _str(j['paymentMethod']).isEmpty ? 'COD' : _str(j['paymentMethod']),
      paymentStatus: _str(j['paymentStatus']).isEmpty ? 'pending' : _str(j['paymentStatus']),
      couponCode: _str(j['couponCode']),
      discount: _int(j['discount']),
      canRequestCancel: j['canRequestCancel'] == true,
      cancelRequest: CancelRequest.from(j['cancelRequest']),
    );
  }

  bool get isOnlinePayment => paymentMethod == 'Online';
  bool get isPaid => paymentStatus == 'paid';

  /// "Cash on Delivery (COD)", "Paid online", "Refunded"...
  String get paymentLabel => isOnlinePayment
      ? switch (paymentStatus) {
          'paid' => 'Paid online',
          'refunded' => 'Paid online · Refunded',
          'failed' => 'Online payment failed',
          _ => 'Online payment pending',
        }
      : (isPaid ? 'Cash on Delivery · Paid' : 'Cash on Delivery (COD)');

  bool get canCancel => status == 'Placed';
  int get itemCount => items.fold(0, (s, i) => s + i.qty);
  bool get isClosed => status == 'Rejected' || status == 'Cancelled';
  bool get isActive => !isClosed && status != 'Delivered';
}

/// A charge added to every order (rain, festival...).
class ExtraCharge {
  final String name;
  final int amount;
  final bool cod;
  final bool online;
  const ExtraCharge({required this.name, required this.amount, this.cod = true, this.online = true});

  factory ExtraCharge.fromJson(Map j) =>
      ExtraCharge(name: _str(j['name']), amount: _int(j['amount']), cod: j['cod'] != false, online: j['online'] != false);
}

/// One distance row of the store's delivery fee or minimum order: applies up to [upToKm] from the shop.
class DistanceRow {
  final double upToKm;
  final int amount;
  final bool cod;
  final bool online;
  const DistanceRow({required this.upToKm, required this.amount, this.cod = true, this.online = true});

  factory DistanceRow.fromJson(Map j, String amountKey) => DistanceRow(
    upToKm: (j['upToKm'] as num?)?.toDouble() ?? 0,
    amount: _int(j[amountKey]),
    cod: j['cod'] != false,
    online: j['online'] != false,
  );

  static List<DistanceRow> listFrom(Object? list, String amountKey) => [
    for (final r in (list as List? ?? const [])) DistanceRow.fromJson(r as Map, amountKey),
  ];
}

/// The delivery fee, minimum order and extra charges follow the same rules as the server (backend/src/lib/charges.js),
/// which decides the final amounts when the order is placed.
class StoreSettings {
  final String storeName;
  final String phone;
  final int deliveryCharge; // used while there are no [deliveryRows]
  final List<DistanceRow> deliveryRows; // nearest first
  final List<DistanceRow> minOrderRows; // nearest first
  final List<ExtraCharge> surcharges;
  final double? lat; // shop position
  final double? lng;
  final int freeDeliveryAbove;
  final bool deliveryIncluded; // the store's prices already include delivery: no charge on any order
  final bool isOpen; // the admin's "Store is Open" switch (GET /api/customer/store)
  final int minOrderValue; // the server refuses orders with a smaller item total (used while there are no [minOrderRows])
  final List<String> paymentMethods; // "COD" and / or "Online" (Online only when Razorpay is set up)

  const StoreSettings({
    required this.storeName,
    required this.phone,
    required this.deliveryCharge,
    required this.freeDeliveryAbove,
    this.deliveryRows = const [],
    this.minOrderRows = const [],
    this.surcharges = const [],
    this.lat,
    this.lng,
    this.deliveryIncluded = false,
    this.isOpen = true,
    this.minOrderValue = 0,
    this.paymentMethods = const ['COD'],
  });

  bool get onlinePaymentAvailable => paymentMethods.contains('Online');
  bool get codAvailable => paymentMethods.contains('COD');

  /// Straight-line km from the shop, or null when either position is unknown.
  double? distanceTo(Address? a) {
    final (aLat, aLng, sLat, sLng) = (a?.lat, a?.lng, lat, lng);
    if (aLat == null || aLng == null || sLat == null || sLng == null) return null;
    double rad(double d) => d * pi / 180;
    final h = pow(sin(rad(aLat - sLat) / 2), 2) + cos(rad(sLat)) * cos(rad(aLat)) * pow(sin(rad(aLng - sLng) / 2), 2);
    return 2 * 6371 * asin(min(1, sqrt(h)));
  }

  /// The first row covering the distance; past the last row, the last one. Unknown distance: the nearest row.
  static DistanceRow? _rowFor(Iterable<DistanceRow> rows, double? km) =>
      rows.isEmpty ? null : (km == null ? rows.first : rows.where((r) => km <= r.upToKm).firstOrNull ?? rows.last);

  int deliveryFee(double? km, {required bool payOnline}) =>
      deliveryRows.isEmpty ? deliveryCharge : _rowFor(deliveryRows.where((r) => payOnline ? r.online : r.cod), km)?.amount ?? 0;

  int minOrderFor(double? km) => _rowFor(minOrderRows, km)?.amount ?? minOrderValue;

  List<ExtraCharge> extraCharges({required bool payOnline}) =>
      [for (final s in surcharges) if (s.amount > 0 && (payOnline ? s.online : s.cod)) s];

  factory StoreSettings.fromJson(Map j) => StoreSettings(
    storeName: _str(j['storeName']).isEmpty ? 'Click Mart 24' : _str(j['storeName']),
    phone: _str(j['phone']),
    deliveryCharge: _int(j['deliveryCharge']),
    deliveryRows: DistanceRow.listFrom(j['deliveryChargeSlabs'], 'amount'),
    minOrderRows: DistanceRow.listFrom(j['minOrderSlabs'], 'minOrder'),
    surcharges: [for (final s in (j['surcharges'] as List? ?? const [])) ExtraCharge.fromJson(s as Map)],
    lat: (j['storeLat'] as num?)?.toDouble(),
    lng: (j['storeLng'] as num?)?.toDouble(),
    freeDeliveryAbove: _int(j['freeDeliveryAbove']),
    deliveryIncluded: j['deliveryChargeMode'] == 'included',
    isOpen: j['isOpen'] != false,
    minOrderValue: _int(j['minOrderValue']),
    paymentMethods: j['paymentMethods'] is List ? [for (final m in j['paymentMethods'] as List) '$m'] : const ['COD'],
  );
}
