import 'dart:math';

import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'login_screen.dart';
import 'main_shell.dart';

/// C1 Splash: logo, product icons on an arc, loading bar, then Home or Login.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> with SingleTickerProviderStateMixin {
  late final AnimationController _progress = AnimationController(vsync: this, duration: const Duration(milliseconds: 1800))
    ..forward().whenComplete(_next);

  // Loads Firebase, the saved session, the catalog and (if signed in) the profile while the animation plays.
  late final Future<void> _init = context.read<AppState>().init().catchError((_) {});

  @override
  void initState() {
    super.initState();
    _init; // start loading now
  }

  Future<void> _next() async {
    await _init;
    if (!mounted) return;
    final loggedIn = context.read<AppState>().isLoggedIn;
    Navigator.pushReplacement(
      context,
      PageRouteBuilder(
        pageBuilder: (_, _, _) => loggedIn ? const MainShell() : const LoginScreen(),
        transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: a, child: child),
      ),
    );
  }

  @override
  void dispose() {
    _progress.dispose();
    super.dispose();
  }

  static const _icons = [
    Icons.checkroom_outlined,
    Icons.shopping_basket_outlined,
    Icons.smartphone_outlined,
    Icons.headphones_outlined,
    Icons.local_mall_outlined,
    Icons.inventory_2_outlined,
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Brand.brownDark,
      body: Stack(
        children: [
          const StoreBackdrop(),
          SafeArea(
            child: Column(
              children: [
                const SizedBox(height: 50),
                const BrandLogo(vertical: true, size: 1.4),
                const SizedBox(height: 30),
                Expanded(
                  child: LayoutBuilder(
                    builder: (context, c) {
                      final r = min(c.maxWidth, c.maxHeight) * 0.40;
                      final center = Offset(c.maxWidth / 2, c.maxHeight * 0.55);
                      return Stack(
                        children: [
                          for (var i = 0; i < _icons.length; i++)
                            Builder(
                              builder: (_) {
                                // Spread the icons on an arc from left (200°) over the top to right (-20°).
                                final angle = (200 - i * 44) * pi / 180;
                                final pos = center + Offset(cos(angle) * r, -sin(angle) * r);
                                return Positioned(
                                  left: pos.dx - 30,
                                  top: pos.dy - 30,
                                  child: FadeSlideIn(
                                    delay: Duration(milliseconds: 500 + i * 120),
                                    scale: true,
                                    offset: const Offset(0, 0.4),
                                    child: Container(
                                      width: 60,
                                      height: 60,
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFFFF4E6),
                                        borderRadius: BorderRadius.circular(18),
                                        boxShadow: [BoxShadow(color: Brand.orange.withValues(alpha: 0.5), blurRadius: 18)],
                                      ),
                                      child: Icon(_icons[i], color: Brand.brown, size: 30),
                                    ),
                                  ),
                                );
                              },
                            ),
                        ],
                      );
                    },
                  ),
                ),
                const Pulse(
                  scale: 1.08,
                  child: Text(
                    'Loading...',
                    style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600),
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: 200,
                  child: AnimatedBuilder(
                    animation: _progress,
                    builder: (_, _) => ClipRRect(
                      borderRadius: BorderRadius.circular(8),
                      child: LinearProgressIndicator(
                        value: _progress.value,
                        minHeight: 8,
                        color: Brand.orange,
                        backgroundColor: Colors.white.withValues(alpha: 0.2),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 210),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
