// Data models for the customer app.
// These match the shapes the admin panel uses, so the API can return the same JSON later.

class Category {
  final String id;
  final String name;
  final String emoji;
  final String? image; // asset path
  final String description;
  final int sortOrder;

  const Category({required this.id, required this.name, required this.emoji, required this.sortOrder, this.image, this.description = ''});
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

  bool get hasDiscount => mrp != null && mrp! > price;
  int get discountPercent => hasDiscount ? ((mrp! - price) * 100 / mrp!).round() : 0;
}

class Address {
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

  int get total => price * qty;
}

class StatusEvent {
  final String status;
  final DateTime at;
  final String? note;

  const StatusEvent(this.status, this.at, {this.note});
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
  });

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

  const StoreSettings({
    required this.storeName,
    required this.phone,
    required this.deliveryCharge,
    required this.freeDeliveryAbove,
    this.isOpen = true,
    this.minOrderValue = 0,
  });
}
