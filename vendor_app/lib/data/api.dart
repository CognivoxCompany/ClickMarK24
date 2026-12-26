import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';

/// Backend address. Change it at build time:
///   flutter build apk --dart-define=API_URL=https://api.clickmark24.in --dart-define-from-file=firebase.env.json
/// The default is this PC on the local Wi-Fi (backend started with `npm run dev`).
const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://192.168.1.36:5000');

/// "firebase" (email + password), "dev" (demo vendor through the backend's AUTH_DEV_BYPASS) or
/// "auto" (dev when the backend allows it and Firebase is not set up, else Firebase).
const authModeSetting = String.fromEnvironment('AUTH_MODE', defaultValue: 'auto');

// Firebase project settings, from firebase.env.json (see README.md). Not secrets, but kept out of git.
const _fbApiKey = String.fromEnvironment('FIREBASE_API_KEY');
const _fbAppId = String.fromEnvironment('FIREBASE_APP_ID');
const _fbProjectId = String.fromEnvironment('FIREBASE_PROJECT_ID');
const _fbSenderId = String.fromEnvironment('FIREBASE_SENDER_ID');
const _fbBucket = String.fromEnvironment('FIREBASE_STORAGE_BUCKET');

class ApiException implements Exception {
  final String message;
  final int? status;
  const ApiException(this.message, [this.status]);
  bool get isNetwork => status == null;
  @override
  String toString() => message;
}

/// Talks to the Click Mart 24 backend (/api/vendor/*) and handles sign-in.
class Api {
  Api._();
  static final Api instance = Api._();

  late SharedPreferences _prefs;
  bool _firebaseReady = false;
  bool devMode = false;
  bool _devSignedIn = false;

  bool get firebaseReady => _firebaseReady;
  bool get devLoginAvailable => devMode;

  Future<void> init() async {
    _prefs = await SharedPreferences.getInstance();
    _devSignedIn = _prefs.getBool('devSignedIn') ?? false;
    if (_fbApiKey.isNotEmpty) {
      try {
        await Firebase.initializeApp(
          options: const FirebaseOptions(
            apiKey: _fbApiKey,
            appId: _fbAppId,
            messagingSenderId: _fbSenderId,
            projectId: _fbProjectId,
            storageBucket: _fbBucket,
          ),
        );
        _firebaseReady = true;
      } catch (_) {
        _firebaseReady = false;
      }
    }
    devMode = switch (authModeSetting) {
      'dev' => true,
      'firebase' => false,
      _ => !_firebaseReady && await _serverAllowsDevLogin(),
    };
  }

  Future<bool> _serverAllowsDevLogin() async {
    try {
      final res = await http.get(Uri.parse('$apiUrl/api/health')).timeout(const Duration(seconds: 6));
      return (jsonDecode(res.body) as Map)['devAuthBypass'] == true;
    } catch (_) {
      return false;
    }
  }

  // ---------------- Sign-in ----------------

  bool get isSignedIn => devMode ? _devSignedIn : (_firebaseReady && FirebaseAuth.instance.currentUser != null);

  Future<Vendor> signInWithEmail(String email, String password) async {
    if (!_firebaseReady) throw const ApiException('Email login is not set up in this build of the app.', 503);
    try {
      await FirebaseAuth.instance.signInWithEmailAndPassword(email: email.trim(), password: password);
    } on FirebaseAuthException catch (e) {
      throw ApiException(_firebaseMessage(e), 401);
    }
    try {
      return await me();
    } catch (e) {
      await signOut();
      rethrow;
    }
  }

  /// Demo login (backend with AUTH_DEV_BYPASS=true only): signs in as the first demo vendor.
  Future<Vendor> signInDemo() async {
    _devSignedIn = true;
    await _prefs.setBool('devSignedIn', true);
    try {
      return await me();
    } catch (e) {
      await signOut();
      rethrow;
    }
  }

  Future<void> sendPasswordReset(String email) async {
    if (!_firebaseReady) throw const ApiException('Email login is not set up in this build of the app.', 503);
    try {
      await FirebaseAuth.instance.sendPasswordResetEmail(email: email.trim());
    } on FirebaseAuthException catch (e) {
      throw ApiException(_firebaseMessage(e), 400);
    }
  }

  Future<void> signOut() async {
    _devSignedIn = false;
    await _prefs.remove('devSignedIn');
    if (_firebaseReady) await FirebaseAuth.instance.signOut();
  }

  String _firebaseMessage(FirebaseAuthException e) => switch (e.code) {
    'invalid-email' => 'Enter a valid email address',
    'user-disabled' => 'This account is switched off. Contact Click Mart 24.',
    'user-not-found' || 'wrong-password' || 'invalid-credential' => 'Wrong email or password',
    'too-many-requests' => 'Too many attempts. Please wait a few minutes and try again.',
    'network-request-failed' => 'No internet connection',
    _ => e.message ?? 'Sign-in failed (${e.code})',
  };

  // ---------------- HTTP ----------------

  Future<Map<String, String>> _headers({bool json = true}) async {
    final h = <String, String>{if (json) 'Content-Type': 'application/json'};
    if (devMode) {
      h['x-dev-role'] = 'vendor';
    } else if (_firebaseReady && FirebaseAuth.instance.currentUser != null) {
      h['Authorization'] = 'Bearer ${await FirebaseAuth.instance.currentUser!.getIdToken()}';
    }
    return h;
  }

  Future<dynamic> _send(String method, String path, {Object? body, bool auth = true}) async {
    final uri = Uri.parse('$apiUrl$path');
    final headers = auth ? await _headers() : {'Content-Type': 'application/json'};
    final req = http.Request(method, uri)..headers.addAll(headers);
    if (body != null) req.body = jsonEncode(body);
    return _handle(() => req.send());
  }

  Future<dynamic> _handle(Future<http.StreamedResponse> Function() send) async {
    http.Response res;
    try {
      res = await http.Response.fromStream(await send().timeout(const Duration(seconds: 30)));
    } on SocketException {
      throw const ApiException("Can't reach Click Mart 24. Check your internet connection.");
    } on TimeoutException {
      throw const ApiException('Click Mart 24 is taking too long to answer. Try again.');
    } on http.ClientException {
      throw const ApiException("Can't reach Click Mart 24. Check your internet connection.");
    }
    final data = res.body.isEmpty ? null : jsonDecode(res.body);
    if (res.statusCode >= 400) {
      final msg = data is Map ? (data['error']?['message'] ?? data['message']) : null;
      throw ApiException(msg?.toString() ?? 'Something went wrong (${res.statusCode})', res.statusCode);
    }
    return data;
  }

  // ---------------- Vendor API ----------------

  Future<Vendor> me() async => Vendor.fromJson(await _send('GET', '/api/vendor/me'));

  Future<Vendor> updateMe(Map<String, dynamic> changes) async => Vendor.fromJson(await _send('PUT', '/api/vendor/me', body: changes));

  /// "Become a vendor" form (no sign-in needed).
  Future<void> apply(Map<String, dynamic> form) => _send('POST', '/api/vendor/apply', body: form, auth: false);

  Future<Summary> summary() async => Summary.fromJson(await _send('GET', '/api/vendor/summary'));

  Future<List<Category>> categories() async => [for (final c in await _send('GET', '/api/vendor/categories')) Category.fromJson(c)];

  Future<List<Product>> products() async => [for (final p in await _send('GET', '/api/vendor/products')) Product.fromJson(p)];

  Future<Product> createProduct(Map<String, dynamic> p) async => Product.fromJson(await _send('POST', '/api/vendor/products', body: p));

  Future<Product> updateProduct(String id, Map<String, dynamic> changes) async =>
      Product.fromJson(await _send('PUT', '/api/vendor/products/$id', body: changes));

  Future<Product> setProductActive(String id, bool active) async =>
      Product.fromJson(await _send('PATCH', '/api/vendor/products/$id/status', body: {'active': active}));

  Future<Product> setProductAvailable(String id, bool available) async =>
      Product.fromJson(await _send('PATCH', '/api/vendor/products/$id/availability', body: {'available': available}));

  /// Uploads a picture (JPG / PNG / WebP) and returns its URL.
  Future<String> uploadImage(File file) async {
    final ext = file.path.split('.').last.toLowerCase();
    final type = switch (ext) { 'png' => 'png', 'webp' => 'webp', _ => 'jpeg' };
    final req = http.MultipartRequest('POST', Uri.parse('$apiUrl/api/vendor/uploads'))
      ..headers.addAll(await _headers(json: false))
      ..files.add(await http.MultipartFile.fromPath('image', file.path, contentType: MediaType('image', type)));
    final data = await _handle(() => req.send());
    return data['url'] as String;
  }

  Future<({List<VendorOrder> items, int total})> orders({bool activeOnly = false, int page = 1}) async {
    final data = await _send('GET', '/api/vendor/orders?scope=${activeOnly ? 'active' : 'all'}&page=$page&limit=30');
    return (items: [for (final o in data['items']) VendorOrder.fromJson(o)], total: (data['total'] as num).toInt());
  }

  Future<VendorOrder> order(String id) async => VendorOrder.fromJson(await _send('GET', '/api/vendor/orders/$id'));
}
