import 'dart:async';
import 'dart:convert';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart' show Color;
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import 'api.dart';

/// Push notifications (Firebase Cloud Messaging): order updates, support replies, coupons and store news.
///
/// The server sends them (backend/src/lib/push.js) with data: `type` is order, support, coupon or notification,
/// and orders carry `orderId`. This class:
///  - asks for the notification permission (Android 13+),
///  - registers this phone's FCM token with the server after sign-in, and removes it on sign-out,
///  - shows notifications that arrive while the app is open (Android hides those by default),
///  - opens the right page when a notification is tapped.
class PushService {
  PushService._();
  static final PushService instance = PushService._();

  /// Same id as `channelId` in backend/src/lib/push.js.
  static const _channel = AndroidNotificationChannel(
    'orders',
    'Order updates',
    description: 'Order accepted, out for delivery, delivered...',
    importance: Importance.high,
  );

  final _local = FlutterLocalNotificationsPlugin();
  bool _ready = false;
  String? _token;
  StreamSubscription<String>? _refreshSub;

  /// Called with the notification's data when one arrives while the app is open (refresh what it is about).
  void Function(Map<String, dynamic> data)? onReceived;

  /// Called with the notification's data when the customer taps it.
  void Function(Map<String, dynamic> data)? onOpen;

  /// What to open once the app has finished starting (it was launched by tapping a notification).
  Map<String, dynamic>? _pending;

  Future<void> init() async {
    if (_ready || kIsWeb || Firebase.apps.isEmpty) return;
    try {
      await _local.initialize(
        settings: const InitializationSettings(android: AndroidInitializationSettings('ic_notification')),
        onDidReceiveNotificationResponse: (r) => _open(r.payload == null ? const {} : jsonDecode(r.payload!) as Map<String, dynamic>),
      );
      await _local
          .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
          ?.createNotificationChannel(_channel);

      FirebaseMessaging.onMessage.listen(_showForeground);
      FirebaseMessaging.onMessageOpenedApp.listen((m) => _open(m.data));
      final initial = await FirebaseMessaging.instance.getInitialMessage();
      _pending = initial?.data;
      _ready = true;
    } catch (e) {
      debugPrint('Push setup failed: $e');
    }
  }

  void _open(Map<String, dynamic> data) {
    if (data.isEmpty) return;
    if (onOpen != null) {
      onOpen!(data);
    } else {
      _pending = data;
    }
  }

  /// Returns (once) the data of the notification that launched the app.
  Map<String, dynamic>? takePending() {
    final data = _pending;
    _pending = null;
    return data;
  }

  Future<void> _showForeground(RemoteMessage m) async {
    onReceived?.call(m.data);
    final n = m.notification;
    if (n == null) return;
    await _local.show(
      id: m.hashCode & 0x7fffffff,
      title: n.title,
      body: n.body,
      payload: jsonEncode(m.data),
      notificationDetails: NotificationDetails(
        android: AndroidNotificationDetails(
          _channel.id,
          _channel.name,
          channelDescription: _channel.description,
          importance: Importance.high,
          priority: Priority.high,
          icon: 'ic_notification',
          color: const Color(0xFFE07B2C),
        ),
      ),
    );
  }

  /// After sign-in: ask permission and send this phone's token to the server. Safe to call often.
  /// FCM reports the token (and any later new token) on [FirebaseMessaging.onRegistered].
  Future<void> register(Api api) async {
    if (!_ready) return;
    try {
      final settings = await FirebaseMessaging.instance.requestPermission();
      if (settings.authorizationStatus == AuthorizationStatus.denied) return;
      _refreshSub ??= FirebaseMessaging.instance.onRegistered.listen((t) async {
        if (t == _token) return;
        try {
          await api.put('/api/customer/push-token', {'token': t});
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

  /// Before sign-out: stop notifications on this phone.
  Future<void> unregister(Api api) async {
    if (!_ready) return;
    final token = _token;
    await _refreshSub?.cancel();
    _refreshSub = null;
    _token = null;
    try {
      if (token != null) await api.delete('/api/customer/push-token', {'token': token}).timeout(const Duration(seconds: 8));
    } catch (_) {}
    try {
      await FirebaseMessaging.instance.unregister();
    } catch (_) {}
  }
}
