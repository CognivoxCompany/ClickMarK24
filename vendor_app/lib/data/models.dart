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
  final int? stock; // pieces left, null = not counted
  final bool active;
  final bool disabledByAdmin;
  final num rating; // average of the customers' reviews, 0 = none
  final int ratingCount;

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
      stock = j['stock'] == null ? null : _num(j['stock']).toInt(),
      rating = _num(j['rating']),
      ratingCount = _num(j['ratingCount']).toInt(),
      disabledByAdmin = j['disabledByAdmin'] == true;
}

class OrderItem {
  final String productId;
  final String name;
  final String comboName; // sold in this combo offer; `price` is its share of the combo price
  final num price;
  final int qty;
  OrderItem.fromJson(Map<String, dynamic> j)
    : productId = j['productId'] ?? '',
      name = j['name'] ?? '',
      comboName = j['comboName'] ?? '',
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
  final bool cancelAsked; // the customer asked to cancel and the store has not answered yet
  final String cancelReason;
  final String riderName, riderPhone; // who picks the order up, while it is open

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
      cancelAsked = j['cancelRequest']?['status'] == 'pending',
      cancelReason = j['cancelRequest']?['reason'] ?? '',
      riderName = j['rider']?['name'] ?? '',
      riderPhone = j['rider']?['phone'] ?? '',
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

/// A message in the chat with Click Mart 24.
class ChatMessage {
  final String id;
  final bool mine;
  final String text;
  final String image;
  final bool read;
  final DateTime? at;
  ChatMessage.fromJson(Map<String, dynamic> j)
    : id = j['id'] ?? '',
      mine = j['from'] != 'admin',
      text = j['text'] ?? '',
      image = j['image'] ?? '',
      read = j['read'] == true,
      at = _date(j['createdAt']);
}

/// A new order, a stock warning, a review... or news from Click Mart 24. [type]: order, product, review, account, info, offer, alert.
class Notice {
  final String id, title, message, type;
  final String? orderId;
  final bool read;
  final DateTime? at;
  Notice.fromJson(Map<String, dynamic> j)
    : id = j['id'] ?? '',
      title = j['title'] ?? '',
      message = j['message'] ?? '',
      type = j['type'] ?? 'info',
      orderId = j['orderId'],
      read = j['read'] == true,
      at = _date(j['createdAt']);
}

class Review {
  final String id, productName, name, text;
  final int rating;
  final DateTime? at;
  Review.fromJson(Map<String, dynamic> j)
    : id = j['id'] ?? '',
      productName = j['productName'] ?? '',
      name = j['name'] ?? '',
      text = j['text'] ?? '',
      rating = _num(j['rating']).toInt(),
      at = _date(j['createdAt']);
}

/// Unread notifications and support replies. [latest]: id and title of the newest unread notification.
typedef Inbox = ({int notices, int messages, String? latestId, String latestTitle});

/// 10 -> "10%", 12.5 -> "12.5%"
String percent(num n) => '${n == n.roundToDouble() ? n.toInt() : n}%';

const activeStatuses = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery'];
const orderFlow = ['Placed', 'Accepted', 'Preparing', 'Picked Up', 'Out for Delivery', 'Delivered'];
