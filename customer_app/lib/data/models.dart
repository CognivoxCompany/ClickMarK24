// Data models for the customer app. They match the JSON of the backend's /api/customer endpoints.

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
  });

  factory Product.fromJson(Map j) {
    final tag = _str(j['tag']).trim();
    return Product(
      id: _str(j['id']),
      name: _str(j['name']),
      categoryId: _str(j['categoryId']),
      price: _int(j['price']),
      description: _str(j['description']),
      image: Api.imageFrom(j['image']),
      available: j['available'] != false,
      mrp: j['mrp'] == null ? null : _int(j['mrp']),
      tag: tag.isEmpty ? null : tag,
    );
  }

  bool get hasDiscount => mrp != null && mrp! > price;
  int get discountPercent => hasDiscount ? ((mrp! - price) * 100 / mrp!).round() : 0;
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

  const OrderItem({required this.productId, required this.name, required this.price, required this.qty});

  factory OrderItem.fromJson(Map j) => OrderItem(productId: _str(j['productId']), name: _str(j['name']), price: _int(j['price']), qty: _int(j['qty']));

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

class Order {
  final String id;
  final String customerName;
  final String phone;
  final Address address;
  final String notes;
  final List<OrderItem> items;
  final int subtotal;
  final int deliveryCharge;
  final DateTime createdAt;
  String status;
  String? deliveryPersonName;
  String? deliveryPersonPhone;
  final List<StatusEvent> history;
  final String paymentMethod; // COD | Online
  final String paymentStatus; // pending | paid | failed | refunded

  Order({
    required this.id,
    required this.customerName,
    required this.phone,
    required this.address,
    required this.notes,
    required this.items,
    required this.subtotal,
    required this.deliveryCharge,
    required this.createdAt,
    required this.status,
    required this.history,
    this.deliveryPersonName,
    this.deliveryPersonPhone,
    this.paymentMethod = 'COD',
    this.paymentStatus = 'pending',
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
      createdAt: _date(j['createdAt']),
      status: _str(j['status']),
      history: [for (final h in (j['history'] as List? ?? const [])) StatusEvent.fromJson(h as Map)],
      deliveryPersonName: rider == null ? null : _str(rider['name']),
      deliveryPersonPhone: rider == null ? null : _str(rider['phone']),
      paymentMethod: _str(j['paymentMethod']).isEmpty ? 'COD' : _str(j['paymentMethod']),
      paymentStatus: _str(j['paymentStatus']).isEmpty ? 'pending' : _str(j['paymentStatus']),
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

  int get total => subtotal + deliveryCharge;
  bool get canCancel => status == 'Placed';
  int get itemCount => items.fold(0, (s, i) => s + i.qty);
  bool get isClosed => status == 'Rejected' || status == 'Cancelled';
  bool get isActive => !isClosed && status != 'Delivered';
}

class StoreSettings {
  final String storeName;
  final String phone;
  final int deliveryCharge;
  final int freeDeliveryAbove;
  final bool isOpen; // the admin's "Store is Open" switch (GET /api/customer/store)
  final int minOrderValue; // the server refuses orders with a smaller item total
  final List<String> paymentMethods; // ["COD"] or ["COD", "Online"] (Online only when Razorpay is set up)

  const StoreSettings({
    required this.storeName,
    required this.phone,
    required this.deliveryCharge,
    required this.freeDeliveryAbove,
    this.isOpen = true,
    this.minOrderValue = 0,
    this.paymentMethods = const ['COD'],
  });

  bool get onlinePaymentAvailable => paymentMethods.contains('Online');

  factory StoreSettings.fromJson(Map j) => StoreSettings(
    storeName: _str(j['storeName']).isEmpty ? 'Click Mart 24' : _str(j['storeName']),
    phone: _str(j['phone']),
    deliveryCharge: _int(j['deliveryCharge']),
    freeDeliveryAbove: _int(j['freeDeliveryAbove']),
    isOpen: j['isOpen'] != false,
    minOrderValue: _int(j['minOrderValue']),
    paymentMethods: j['paymentMethods'] is List ? [for (final m in j['paymentMethods'] as List) '$m'] : const ['COD'],
  );
}
