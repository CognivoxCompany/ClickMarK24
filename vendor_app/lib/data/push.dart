import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';

import 'api.dart';

/// Push notifications (Firebase Cloud Messaging): new and cancelled orders, low stock, reviews, support replies, news.
///
/// The server sends them (backend/src/services/notices.js) with data: `type`, and `orderId` for orders. While the app is
/// closed Android shows them, in the "orders" channel made in MainActivity.kt. While it is open, [HomeScreen] shows a message.
class PushService {
  PushService._();
  static final PushService instance = PushService._();

  bool _ready = false;
  String? _token;
  StreamSubscription<String>? _tokenSub;

  /// One arrived while the app is open.
  void Function()? onReceived;

  /// The vendor tapped one; called with its data.
  void Function(Map<String, dynamic> data)? onOpen;

  /// The tap that started the app, until [HomeScreen] takes it.
  Map<String, dynamic>? _pending;

  Future<void> _init() async {
    if (_ready || kIsWeb || Firebase.apps.isEmpty) return;
    FirebaseMessaging.onMessage.listen((_) => onReceived?.call());
    FirebaseMessaging.onMessageOpenedApp.listen((m) => onOpen?.call(m.data));
    _pending = (await FirebaseMessaging.instance.getInitialMessage())?.data;
    _ready = true;
  }

  Map<String, dynamic>? takePending() {
    final data = _pending;
    _pending = null;
    return data;
  }

  /// After sign-in: asks for the permission (Android 13+) and sends this phone's token to the server. Safe to call often.
  Future<void> register() async {
    try {
      await _init();
      if (!_ready) return;
      final settings = await FirebaseMessaging.instance.requestPermission();
      if (settings.authorizationStatus == AuthorizationStatus.denied) return;
      _tokenSub ??= FirebaseMessaging.instance.onRegistered.listen((t) async {
        if (t == _token) return;
        try {
          await Api.instance.savePushToken(t);
          _token = t;
        } catch (e) {
          debugPrint('Push token upload failed: $e');
        }
      });
      await FirebaseMessaging.instance.register();
    } catch (e) {
      debugPrint('Push registration failed: $e');
    }
  }

  /// Before sign-out: no more notifications on this phone.
  Future<void> unregister() async {
    if (!_ready) return;
    final token = _token;
    await _tokenSub?.cancel();
    _tokenSub = null;
    _token = null;
    try {
      if (token != null) await Api.instance.removePushToken(token).timeout(const Duration(seconds: 8));
    } catch (_) {}
    try {
      await FirebaseMessaging.instance.unregister();
    } catch (_) {}
  }
}
