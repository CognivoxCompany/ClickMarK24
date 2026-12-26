import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'data/api.dart';
import 'screens/home_screen.dart';
import 'screens/login_screen.dart';
import 'screens/pending_screen.dart';
import 'theme.dart';
import 'widgets/common.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(statusBarColor: Colors.transparent, statusBarIconBrightness: Brightness.light),
  );
  runApp(const VendorApp());
}

class VendorApp extends StatelessWidget {
  const VendorApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Click Mart 24 Vendor',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      builder: (context, child) {
        final mq = MediaQuery.of(context);
        final system = mq.textScaler.scale(100) / 100;
        return MediaQuery(data: mq.copyWith(textScaler: TextScaler.linear((system * 0.92).clamp(0.85, 1.2))), child: child!);
      },
      home: const SplashScreen(),
    );
  }
}

/// Starts the API, then opens the right screen for the signed-in vendor (or the login screen).
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});
  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  String? _error;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    setState(() => _error = null);
    try {
      await Api.instance.init();
      if (!mounted) return;
      if (!Api.instance.isSignedIn) return _go(const LoginScreen());
      final me = await Api.instance.me();
      if (!mounted) return;
      _go(me.approved ? HomeScreen(vendor: me) : PendingScreen(vendor: me));
    } on ApiException catch (e) {
      if (e.status == 401 || e.status == 403) {
        await Api.instance.signOut();
        if (mounted) _go(const LoginScreen());
      } else {
        if (mounted) setState(() => _error = e.message);
      }
    }
  }

  void _go(Widget screen) => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => screen));

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Brand.brown,
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const BrandLogo(size: 96),
              const SizedBox(height: 18),
              const Text('Click Mart 24 Vendor', style: TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800)),
              const SizedBox(height: 28),
              if (_error == null)
                const CircularProgressIndicator(color: Brand.amber)
              else ...[
                Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: Colors.white70)),
                const SizedBox(height: 16),
                OutlinedButton(
                  onPressed: _start,
                  style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: Colors.white54)),
                  child: const Text('Try again'),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
