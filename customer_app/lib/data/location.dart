import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart';

/// Address parts found from the phone's GPS position.
class DetectedAddress {
  final double lat;
  final double lng;
  final String house;
  final String area;
  final String city;
  final String state;
  final String pincode;

  const DetectedAddress({
    required this.lat,
    required this.lng,
    this.house = '',
    this.area = '',
    this.city = '',
    this.state = '',
    this.pincode = '',
  });
}

/// A problem the user can fix (location off, permission refused).
class LocationProblem implements Exception {
  final String message;
  final bool openSettings; // true when the user must change it in phone settings
  const LocationProblem(this.message, {this.openSettings = false});

  @override
  String toString() => message;
}

/// Gets the current GPS position and turns it into an address using the phone's
/// built-in geocoder (no API key needed).
Future<DetectedAddress> detectCurrentAddress() async {
  if (!await Geolocator.isLocationServiceEnabled()) {
    throw const LocationProblem('Location is turned off. Please turn on location (GPS) and try again.', openSettings: true);
  }
  var permission = await Geolocator.checkPermission();
  if (permission == LocationPermission.denied) {
    permission = await Geolocator.requestPermission();
  }
  if (permission == LocationPermission.denied) {
    throw const LocationProblem('Location permission is needed to find your address.');
  }
  if (permission == LocationPermission.deniedForever) {
    throw const LocationProblem('Location permission is blocked. Allow it in the app settings.', openSettings: true);
  }

  final pos = await Geolocator.getCurrentPosition(
    locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 20)),
  );

  try {
    final places = await Geocoding().placemarkFromCoordinates(pos.latitude, pos.longitude);
    if (places.isEmpty) return DetectedAddress(lat: pos.latitude, lng: pos.longitude);
    final p = places.first;
    String clean(String? s) => (s ?? '').trim();
    final parts = <String>{};
    for (final s in [p.street, p.subLocality]) {
      final v = clean(s);
      // Skip plus-codes such as "7JVW+X2" that Android sometimes returns as the street.
      if (v.isNotEmpty && !RegExp(r'^[A-Z0-9]{4}\+[A-Z0-9]{2,}').hasMatch(v)) parts.add(v);
    }
    final city = clean(p.locality).isNotEmpty ? clean(p.locality) : clean(p.subAdministrativeArea);
    return DetectedAddress(
      lat: pos.latitude,
      lng: pos.longitude,
      area: parts.join(', '),
      city: city,
      state: clean(p.administrativeArea),
      pincode: clean(p.postalCode),
    );
  } catch (_) {
    // No internet or no geocoder: still return the position so the user can type the rest.
    return DetectedAddress(lat: pos.latitude, lng: pos.longitude);
  }
}

Future<void> openLocationSettingsFor(LocationProblem p) async {
  if (p.message.contains('turned off')) {
    await Geolocator.openLocationSettings();
  } else {
    await Geolocator.openAppSettings();
  }
}
