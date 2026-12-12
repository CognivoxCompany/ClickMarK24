import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'screens/splash_screen.dart';
import 'state/app_state.dart';
import 'theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(statusBarColor: Colors.transparent, statusBarIconBrightness: Brightness.light),
  );
  runApp(ChangeNotifierProvider(create: (_) => AppState(), child: const ClickMarkApp()));
}

class ClickMarkApp extends StatelessWidget {
  const ClickMarkApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ClickMark24',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(),
      // All text 12% smaller than the design sizes, still following the phone's own font-size setting
      // (clamped so very large system fonts don't break the layout).
      builder: (context, child) {
        final mq = MediaQuery.of(context);
        final system = mq.textScaler.scale(100) / 100;
        return MediaQuery(
          data: mq.copyWith(textScaler: TextScaler.linear((system * 0.88).clamp(0.8, 1.15))),
          child: child!,
        );
      },
      home: const SplashScreen(),
    );
  }
}
