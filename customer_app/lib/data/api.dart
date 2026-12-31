import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart' show MediaType;
import 'package:shared_preferences/shared_preferences.dart';

/// Backend address. Change it at build time:
///   flutter build apk --dart-define=API_URL=https://api.clickmark24.com
/// The default is this PC on the local Wi-Fi (backend started with `npm run dev`).
const apiUrl = String.fromEnvironment('API_URL', defaultValue: 'http://192.168.1.36:5000');

/// How the app signs in: "firebase" (real SMS OTP), "dev" (test login, OTP 123456, only works when the
/// backend has AUTH_DEV_BYPASS=true) or "auto" (dev when the backend allows it, else Firebase).
const authModeSetting = String.fromEnvironment('AUTH_MODE', defaultValue: 'auto');

/// OTP for the test login.
const devOtp = '123456';

/// An error to show the user (message from the server, or a network problem).
/// Public pages on the website (Play Store requires the app to link them).
const privacyUrl = 'https://www.clickmart24.com/privacy';
const termsUrl = 'https://www.clickmart24.com/terms';

class ApiException implements Exception {
  final String message;
  final int? status;
  const ApiException(this.message, [this.status]);

  bool get isNetwork => status == null;

  @override
  String toString() => message;
}

/// Talks to the Click Mart 24 backend (/api/customer/*) and handles sign-in.
class Api {
  Api._();
  static final Api instance = Api._();

  SharedPreferences? _prefs;
  bool _firebaseReady = false;
  bool devMode = false; // decided in init()
  String? _devPhone; // signed-in phone in dev mode

  // Phone OTP (Firebase)
  String? _verificationId;
  int? _resendToken;
  PhoneAuthCredential? _autoCredential;

  Future<void> init() async {
    _prefs ??= await SharedPreferences.getInstance();
    _devPhone = _prefs!.getString('devPhone');
    try {
      await Firebase.initializeApp();
      _firebaseReady = true;
    } catch (_) {
      _firebaseReady = false; // no google-services setup: only the dev login can work
    }
    devMode = switch (authModeSetting) {
      'dev' => true,
      'firebase' => false,
      _ => await _serverAllowsDevLogin() || !_firebaseReady,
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

  SharedPreferences get prefs => _prefs!;

  // ---------------- Sign-in ----------------

  bool get isSignedIn => devMode ? _devPhone != null : (_firebaseReady && FirebaseAuth.instance.currentUser != null);

  /// Step 1: send the OTP to a 10-digit Indian number.
  Future<void> sendOtp(String phone10, {bool resend = false}) async {
    if (!RegExp(r'^\d{10}$').hasMatch(phone10)) throw const ApiException('Enter a valid 10-digit mobile number', 400);
    if (devMode) return; // test login: the OTP is always 123456
    if (!_firebaseReady) throw const ApiException('Phone login is not set up yet. Please try again later.', 503);

    final done = Completer<void>();
    _autoCredential = null;
    await FirebaseAuth.instance.verifyPhoneNumber(
      phoneNumber: '+91$phone10',
      forceResendingToken: resend ? _resendToken : null,
      timeout: const Duration(seconds: 60),
      // Android can read the SMS itself; then the OTP screen signs in without typing.
      verificationCompleted: (credential) {
        _autoCredential = credential;
        if (!done.isCompleted) done.complete();
      },
      verificationFailed: (e) {
        if (!done.isCompleted) done.completeError(ApiException(_firebaseMessage(e), 400));
      },
      codeSent: (verificationId, resendToken) {
        _verificationId = verificationId;
        _resendToken = resendToken;
        if (!done.isCompleted) done.complete();
      },
      codeAutoRetrievalTimeout: (verificationId) => _verificationId = verificationId,
    );
    return done.future.timeout(const Duration(seconds: 70), onTimeout: () => throw const ApiException('Could not send the OTP. Try again.'));
  }

  /// Android read the SMS by itself (no typing needed).
  bool get hasAutoCredential => _autoCredential != null;

  /// Step 2: check the OTP. Afterwards every API call is signed in.
  Future<void> verifyOtp(String phone10, String otp) async {
    if (devMode) {
      if (otp != devOtp) throw const ApiException('Wrong OTP, please try again', 400);
      _devPhone = phone10;
      await prefs.setString('devPhone', phone10);
      return;
    }
    final credential = _autoCredential ??
        (_verificationId == null
            ? throw const ApiException('Please request the OTP again', 400)
            : PhoneAuthProvider.credential(verificationId: _verificationId!, smsCode: otp));
    try {
      await FirebaseAuth.instance.signInWithCredential(credential);
    } on FirebaseAuthException catch (e) {
      throw ApiException(_firebaseMessage(e), 400);
    }
  }

  Future<void> signOut() async {
    _devPhone = null;
    await prefs.remove('devPhone');
    if (_firebaseReady) await FirebaseAuth.instance.signOut();
  }

  String _firebaseMessage(FirebaseAuthException e) => switch (e.code) {
    'invalid-verification-code' => 'Wrong OTP, please try again',
    'invalid-phone-number' => 'Enter a valid mobile number',
    'too-many-requests' => 'Too many attempts. Please wait a while and try again.',
    'session-expired' => 'The OTP has expired. Please request a new one.',
    'network-request-failed' => 'No internet connection',
    _ => e.message ?? 'Login failed. Please try again.',
  };

  // ---------------- HTTP ----------------

  Future<Map<String, String>> _headers() async {
    final h = {'Content-Type': 'application/json', 'Accept': 'application/json'};
    if (devMode) {
      if (_devPhone != null) {
        h['x-dev-role'] = 'customer';
        h['x-dev-phone'] = _devPhone!;
      }
    } else if (_firebaseReady) {
      final token = await FirebaseAuth.instance.currentUser?.getIdToken();
      if (token != null) h['Authorization'] = 'Bearer $token';
    }
    return h;
  }

  Future<dynamic> get(String path) => _send('GET', path);
  Future<dynamic> post(String path, [Object? body]) => _send('POST', path, body);
  Future<dynamic> put(String path, [Object? body]) => _send('PUT', path, body);
  Future<dynamic> patch(String path, [Object? body]) => _send('PATCH', path, body);
  Future<dynamic> delete(String path, [Object? body]) => _send('DELETE', path, body);

  /// Sends form [fields] with a picture in "image" (multipart/form-data).
  Future<dynamic> postImage(String path, String filePath, [Map<String, String> fields = const {}]) async {
    final type = switch (filePath.split('.').last.toLowerCase()) {
      'png' => 'png',
      'webp' => 'webp',
      _ => 'jpeg',
    };
    final req = http.MultipartRequest('POST', Uri.parse('$apiUrl$path'))
      ..headers.addAll(await _headers()..remove('Content-Type')) // set by the request, with its boundary
      ..fields.addAll(fields)
      ..files.add(await http.MultipartFile.fromPath('image', filePath, contentType: MediaType('image', type)));
    return _receive(req, const Duration(seconds: 60));
  }

  Future<dynamic> _send(String method, String path, [Object? body]) async {
    final req = http.Request(method, Uri.parse('$apiUrl$path'))..headers.addAll(await _headers());
    if (body != null) req.body = jsonEncode(body);
    return _receive(req, const Duration(seconds: 20));
  }

  Future<dynamic> _receive(http.BaseRequest req, Duration limit) async {
    http.Response res;
    try {
      res = await http.Response.fromStream(await req.send().timeout(limit));
    } on TimeoutException {
      throw const ApiException('The server is taking too long. Please try again.');
    } on SocketException {
      throw const ApiException('No internet connection, or the server can\'t be reached.');
    } on http.ClientException {
      throw const ApiException('No internet connection, or the server can\'t be reached.');
    }
    final data = res.body.isEmpty ? null : jsonDecode(utf8.decode(res.bodyBytes));
    if (res.statusCode >= 400) {
      final msg = (data is Map && data['error'] is Map) ? data['error']['message'] as String? : null;
      throw ApiException(msg ?? 'Something went wrong (${res.statusCode})', res.statusCode);
    }
    return data;
  }

  /// Image path from the server → something the app can show.
  /// Demo data uses the web app's paths ("/products/samosa.jpg"), which the app ships as assets.
  static String? imageFrom(Object? raw) {
    final s = (raw as String?)?.trim() ?? '';
    if (s.isEmpty) return null;
    if (s.startsWith('http')) return s;
    if (s.startsWith('/products/') || s.startsWith('/categories/')) return 'assets$s';
    if (s.startsWith('/')) return '$apiUrl$s'; // e.g. /uploads/... on the backend
    return s;
  }
}
