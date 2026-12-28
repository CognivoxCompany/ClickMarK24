// Data from the Click Mart 24 vendor API (/api/vendor/*).

num _num(Object? v) => v is num ? v : num.tryParse('$v') ?? 0;
DateTime? _date(Object? v) => v == null ? null : DateTime.tryParse('$v');

class Vendor {
  final String id;
  final String name;
  final String shopName;
  final String phone;
  final String email;
  final String area;
  final num commissionPercent; // the store's share of each sale
  final String approval; // pending | approved | rejected
  final bool active;

  Vendor.fromJson(Map<String, dynamic> j)
    : id = j['id'] ?? '',
      name = j['name'] ?? '',
      shopName = j['shopName'] ?? '',
      phone = j['phone'] ?? '',
      email = j['email'] ?? '',
      area = j['area'] ?? '',
      commissionPercent = _num(j['commissionPercent']),
      approval = j['approval'] ?? 'pending',
      active = j['active'] != false;

  bool get approved => approval == 'approved';
}

class Category {
  final String id;
  final String name;
  final String emoji;
  Category.fromJson(Map<String, dynamic> j) : id = j['id'], name = j['name'] ?? '', emoji = j['emoji'] ?? '';
}

/// One size customers can choose (S, M, L, 1, 2, 250 g...). [price] null = the product's price.
class ProductSize {
  final String name;
  final num? price;
  final bool available;
  const ProductSize(this.name, {this.price, this.available = true});
  ProductSize.fromJson(Map<String, dynamic> j)
    : name = '${j['name'] ?? ''}',
      price = j['price'] == null ? null : _num(j['price']),
      available = j['available'] != false;

  Map<String, dynamic> toJson() => {'name': name, 'price': price, 'available': available};
}

class Product {
  final String id;
  final String name;
  final String? categoryId;
  final num price;
  final num? mrp;
  final String description;
  final String image; // main photo
  final List<String> images; // all photos, the main one first
  final List<ProductSize> sizes;
  final bool available;
  final bool active;
  final bool disabledByAdmin;

  Product.fromJson(Map<String, dynamic> j)
    : id = j['id'],
      name = j['name'] ?? '',
      categoryId = j['categoryId'],
      price = _num(j['price']),
      mrp = j['mrp'] == null ? null : _num(j['mrp']),
      description = j['description'] ?? '',
      image = j['image'] ?? '',
      images = [
        for (final i in (j['images'] as List?)?.isNotEmpty == true ? j['images'] : [j['image']])
          if ('${i ?? ''}'.isNotEmpty) '$i',
      ],
      sizes = [for (final s in (j['sizes'] as List? ?? [])) ProductSize.fromJson(s)],
      available = j['available'] != false,
      active = j['active'] != false,
      disabledByAdmin = j['disabledByAdmin'] == true;
}

class OrderItem {
  final String productId;
  final String name;
  final num price;
  final int qty;
  OrderItem.fromJson(Map<String, dynamic> j)
    : productId = j['productId'] ?? '',
      name = j['name'] ?? '',
      price = _num(j['price']),
      qty = _num(j['qty']).toInt();
}

class StatusStep {
  final String status;
  final DateTime? at;
  StatusStep.fromJson(Map<String, dynamic> j) : status = j['status'] ?? '', at = _date(j['at']);
}

/// An order as a vendor sees it: only this vendor's items.
class VendorOrder {
  final String id;
  final String status;
  final DateTime? createdAt;
  final String customerName;
  final String paymentMethod;
  final String notes;
  final List<OrderItem> items;
  final int itemCount;
  final num amount;
  final num commission;
  final num payable; // amount - commission
  final List<StatusStep> history;

  VendorOrder.fromJson(Map<String, dynamic> j)
    : id = j['id'] ?? '',
      status = j['status'] ?? '',
      createdAt = _date(j['createdAt']),
      customerName = j['customerName'] ?? '',
      paymentMethod = j['paymentMethod'] ?? 'COD',
      notes = j['notes'] ?? '',
      items = [for (final i in (j['items'] as List? ?? [])) OrderItem.fromJson(i)],
      itemCount = _num(j['itemCount']).toInt(),
      amount = _num(j['amount']),
      commission = _num(j['commission']),
      payable = _num(j['payable'] ?? j['amount']),
      history = [for (final h in (j['history'] as List? ?? [])) StatusStep.fromJson(h)];
}

class Summary {
  final int products, activeProducts, outOfStock, disabledByAdmin, openOrders, totalOrders;

  /// Delivered orders: items sold, the store's commission on them, and what is left for the vendor.
  final num sales, commission, payable, commissionPercent;
  Summary.fromJson(Map<String, dynamic> j)
    : products = _num(j['products']?['total']).toInt(),
      activeProducts = _num(j['products']?['active']).toInt(),
      outOfStock = _num(j['products']?['outOfStock']).toInt(),
      disabledByAdmin = _num(j['products']?['disabledByAdmin']).toInt(),
      openOrders = _num(j['orders']?['open']).toInt(),
      totalOrders = _num(j['orders']?['total']).toInt(),
      sales = _num(j['earnings']?['sales']),
      commission = _num(j['earnings']?['commission']),
      payable = _num(j['earnings']?['payable']),
      commissionPercent = _num(j['earnings']?['commissionPercent']);
}

/// 10 -> "10%", 12.5 -> "12.5%"
String percent(num n) => '${n == n.roundToDouble() ? n.toInt() : n}%';

const activeStatuses = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery'];
const orderFlow = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered'];
