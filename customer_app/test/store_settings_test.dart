import 'package:clickmark24/data/models.dart';
import 'package:flutter_test/flutter_test.dart';

/// Same cases as backend/tests/charges.test.js: the app must show what the server charges.
void main() {
  Address at(double? lat, double? lng) => Address.fromJson({'house': 'House 12', 'lat': lat, 'lng': lng});
  final near = at(28.6208, 77.3639); // about 1.1 km
  final far = at(28.6315, 77.2167); // about 15 km

  final s = StoreSettings.fromJson({
    'storeLat': 28.6273,
    'storeLng': 77.3725,
    'deliveryCharge': 40,
    'deliveryChargeSlabs': [
      {'upToKm': 10, 'amount': 40, 'cod': true, 'online': false},
      {'upToKm': 50, 'amount': 100, 'cod': true, 'online': true},
    ],
    'minOrderSlabs': [
      {'upToKm': 5, 'minOrder': 50},
      {'upToKm': 12, 'minOrder': 300},
    ],
    'surcharges': [
      {'name': 'Rain charge', 'amount': 15, 'cod': true, 'online': true},
      {'name': 'COD fee', 'amount': 5, 'cod': true, 'online': false},
    ],
    'paymentMethods': ['Online'],
  });

  test('delivery fee by distance and payment method', () {
    expect(s.distanceTo(near), closeTo(1.1, 0.1));
    expect(s.deliveryFee(s.distanceTo(near), payOnline: false), 40);
    expect(s.deliveryFee(s.distanceTo(near), payOnline: true), 100);
    expect(s.deliveryFee(s.distanceTo(far), payOnline: false), 100);
    expect(s.deliveryFee(s.distanceTo(at(null, null)), payOnline: false), 40);
  });

  test('minimum order, extra charges and payment methods', () {
    expect(s.minOrderFor(s.distanceTo(near)), 50);
    expect(s.minOrderFor(s.distanceTo(far)), 300); // past the last row
    expect(s.extraCharges(payOnline: true).map((c) => c.amount), [15]);
    expect(s.extraCharges(payOnline: false).map((c) => c.amount), [15, 5]);
    expect(s.codAvailable, isFalse);
  });

  test('an older server without rows keeps the single values', () {
    final old = StoreSettings.fromJson({'deliveryCharge': 10, 'minOrderValue': 50});
    expect(old.deliveryFee(null, payOnline: false), 10);
    expect(old.minOrderFor(null), 50);
  });
}
