// Banners, combo offers, coupons, reviews, store notifications and support chat.
// They match the JSON of the backend's /api/customer endpoints.

import 'dart:convert';

import 'api.dart';
import 'models.dart';

int _int(Object? v) => v is num ? v.round() : int.tryParse('$v') ?? 0;
String _str(Object? v) => v == null ? '' : '$v';
DateTime _date(Object? v) => DateTime.tryParse(_str(v))?.toLocal() ?? DateTime.now();

/// "2026-12-31" → "31 Dec 2026"
String niceDay(String ymd) {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  final d = DateTime.tryParse(ymd);
  return d == null ? ymd : '${d.day} ${months[d.month - 1]} ${d.year}';
}

/// A picture in the Home slider, made by the store. Opens [categoryId] when set.
class StoreBanner {
  final String id;
  final String image;
  final String? categoryId;
  const StoreBanner({required this.id, required this.image, this.categoryId});

  static List<StoreBanner> listFrom(Object? list) => [
    for (final j in (list as List? ?? const []))
      if (Api.imageFrom((j as Map)['image']) case final image?)
        StoreBanner(id: _str(j['id']), image: image, categoryId: _str(j['categoryId']).isEmpty ? null : _str(j['categoryId'])),
  ];
}

/// "Pick any [pickCount] for [price]".
class ComboOffer {
  final String id;
  final String title;
  final int price;
  final int pickCount;
  final String? image;
  final String endDate;
  final List<String> productIds;
  const ComboOffer({
    required this.id,
    required this.title,
    required this.price,
    required this.pickCount,
    this.image,
    this.endDate = '',
    this.productIds = const [],
  });

  factory ComboOffer.fromJson(Map j) => ComboOffer(
    id: _str(j['id']),
    title: _str(j['title']),
    price: _int(j['price']),
    pickCount: _int(j['pickCount']),
    image: Api.imageFrom(j['image']),
    endDate: _str(j['endDate']),
    productIds: [for (final p in (j['productIds'] as List? ?? const [])) '$p'],
  );
}

/// One chosen product of a combo.
class ComboPick {
  final String productId;
  final String? size;
  const ComboPick(this.productId, [this.size]);

  factory ComboPick.fromJson(Map j) => ComboPick(_str(j['productId']), _str(j['size']).isEmpty ? null : _str(j['size']));
  Map<String, Object?> toJson() => {'productId': productId, 'size': ?size};
}

/// A combo in the cart, as saved on the phone. Title and price are kept to show it after the offer has ended.
class CartCombo {
  final String comboId;
  final String title;
  final int price;
  final List<ComboPick> picks;
  final int qty;
  const CartCombo({required this.comboId, required this.title, required this.price, required this.picks, this.qty = 1});

  /// The same offer with the same picks is one row of the cart.
  String get key => '$comboId:${([for (final p in picks) CartLine.keyOf(p.productId, p.size)]..sort()).join(',')}';

  CartCombo copyWith({int? qty, int? price, String? title}) =>
      CartCombo(comboId: comboId, title: title ?? this.title, price: price ?? this.price, picks: picks, qty: qty ?? this.qty);

  String encode() => jsonEncode({
    'comboId': comboId,
    'title': title,
    'price': price,
    'qty': qty,
    'picks': [for (final p in picks) p.toJson()],
  });

  static CartCombo? decode(String s) {
    try {
      final j = jsonDecode(s) as Map;
      final c = CartCombo(
        comboId: _str(j['comboId']),
        title: _str(j['title']),
        price: _int(j['price']),
        qty: _int(j['qty']),
        picks: [for (final p in j['picks'] as List) ComboPick.fromJson(p as Map)],
      );
      return c.qty > 0 && c.picks.isNotEmpty ? c : null;
    } catch (_) {
      return null;
    }
  }
}

/// A combo row ready to show: its products, today's price, and whether it can still be ordered.
class ComboLine {
  final CartCombo entry;
  final List<CartLine> items; // one per pick, with the combo's quantity
  final bool available;
  const ComboLine({required this.entry, required this.items, required this.available});

  String get key => entry.key;
  String get title => entry.title;
  int get qty => entry.qty;
  int get total => entry.price * entry.qty;
}

class Coupon {
  final String code;
  final String title;
  final bool isPercentage;
  final int value;
  final int minimumOrder;
  final String expiryDate;
  const Coupon({required this.code, required this.title, required this.isPercentage, required this.value, this.minimumOrder = 0, this.expiryDate = ''});

  factory Coupon.fromJson(Map j) => Coupon(
    code: _str(j['code']),
    title: _str(j['title']),
    isPercentage: j['discountType'] == 'percentage',
    value: _int(j['discountValue']),
    minimumOrder: _int(j['minimumOrder']),
    expiryDate: _str(j['expiryDate']),
  );

  String get label => isPercentage ? '$value% OFF' : '₹$value OFF';

  /// Same rule as the server (backend/src/services/coupons.js), which decides the final amount.
  int discountOn(int subtotal) {
    if (subtotal < minimumOrder) return 0;
    final d = isPercentage ? (subtotal * value / 100).round() : value;
    return d < subtotal ? d : subtotal;
  }
}

/// "Refer a friend": null when the store has it switched off.
class Referral {
  final String code;
  final int friendGets;
  final int youGet;
  const Referral({required this.code, required this.friendGets, required this.youGet});

  static Referral? fromJson(Map j) =>
      j['enabled'] == true ? Referral(code: _str(j['code']), friendGets: _int(j['friendGets']), youGet: _int(j['youGet'])) : null;
}

class Review {
  final String productId; // set on the customer's own reviews
  final String name; // set on a product's public reviews
  final int rating;
  final String text;
  final DateTime at;
  const Review({this.productId = '', this.name = '', required this.rating, this.text = '', required this.at});

  factory Review.fromJson(Map j) =>
      Review(productId: _str(j['productId']), name: _str(j['name']), rating: _int(j['rating']), text: _str(j['text']), at: _date(j['createdAt']));
}

/// News the store sent to every customer.
class StoreNotification {
  final String id;
  final String title;
  final String message;
  final String type; // info | offer | alert
  final DateTime at;
  final bool read;
  const StoreNotification({required this.id, required this.title, required this.message, required this.type, required this.at, required this.read});

  factory StoreNotification.fromJson(Map j) => StoreNotification(
    id: _str(j['id']),
    title: _str(j['title']),
    message: _str(j['message']),
    type: _str(j['type']),
    at: _date(j['createdAt']),
    read: j['read'] == true,
  );
}

class ChatMessage {
  final String id;
  final bool mine; // written by the customer
  final String text;
  final String? image;
  final DateTime at;
  const ChatMessage({required this.id, required this.mine, required this.text, this.image, required this.at});

  factory ChatMessage.fromJson(Map j) => ChatMessage(
    id: _str(j['id']),
    mine: j['from'] == 'customer',
    text: _str(j['text']),
    image: Api.imageFrom(j['image']),
    at: _date(j['createdAt']),
  );
}
