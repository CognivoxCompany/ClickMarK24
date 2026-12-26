import 'package:material_ui/material_ui.dart';

/// Click Mart 24 chai brand colours (same palette as the web admin panel).
class Brand {
  static const brown = Color(0xFF4A2006); // header, bottom bar
  static const brownDark = Color(0xFF3C1908);
  static const brownMid = Color(0xFF8A3D12);
  static const orange = Color(0xFFE07B2C);
  static const orangeDark = Color(0xFFC25A10);
  static const amber = Color(0xFFF9A53A);
  static const cream = Color(0xFFFBF3EC);
  static const creamDeep = Color(0xFFF6E4D3);
  static const peach = Color(0xFFFCE3C4); // selected tab / highlight
  static const green = Color(0xFF15803D);
  static const greenLight = Color(0xFFDCFCE7);
  static const red = Color(0xFFDC2626);
  static const text = Color(0xFF2A1408);
  static const muted = Color(0xFF7C6A5E);
  static const border = Color(0xFFECD9C6);

  static const orangeGradient = LinearGradient(colors: [orange, orangeDark]);
}

String rupees(int n) {
  final s = n.toString();
  if (s.length <= 3) return '₹$s';
  return '₹${s.substring(0, s.length - 3)},${s.substring(s.length - 3)}';
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: Brand.orange, primary: Brand.orangeDark, secondary: Brand.brown, surface: Colors.white);
  OutlineInputBorder border(Color c, [double w = 1]) => OutlineInputBorder(
    borderRadius: BorderRadius.circular(14),
    borderSide: BorderSide(color: c, width: w),
  );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: Brand.cream,
    textTheme: Typography.blackMountainView.apply(bodyColor: Brand.text, displayColor: Brand.text),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: Brand.border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      hintStyle: const TextStyle(color: Brand.muted),
      border: border(Brand.border),
      enabledBorder: border(Brand.border),
      focusedBorder: border(Brand.orange, 2),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: Brand.orangeDark,
        foregroundColor: Colors.white,
        disabledBackgroundColor: const Color(0xFFBDB3AA),
        minimumSize: const Size.fromHeight(54),
        textStyle: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Brand.brownMid,
        minimumSize: const Size.fromHeight(50),
        side: const BorderSide(color: Brand.orange),
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: Brand.orangeDark,
        textStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
    ),
    radioTheme: RadioThemeData(fillColor: WidgetStateProperty.all(Brand.orange)),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}
