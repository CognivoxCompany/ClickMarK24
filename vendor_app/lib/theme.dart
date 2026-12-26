import 'package:material_ui/material_ui.dart';

/// Click Mart 24 chai brand colours (same palette as the customer app and the web admin panel).
class Brand {
  static const brown = Color(0xFF4A2006);
  static const brownDark = Color(0xFF3C1908);
  static const brownMid = Color(0xFF8A3D12);
  static const orange = Color(0xFFE07B2C);
  static const orangeDark = Color(0xFFC25A10);
  static const amber = Color(0xFFF9A53A);
  static const cream = Color(0xFFFBF3EC);
  static const creamDeep = Color(0xFFF6E4D3);
  static const peach = Color(0xFFFCE3C4);
  static const green = Color(0xFF15803D);
  static const greenLight = Color(0xFFDCFCE7);
  static const red = Color(0xFFDC2626);
  static const redLight = Color(0xFFFEE2E2);
  static const text = Color(0xFF2A1408);
  static const muted = Color(0xFF7C6A5E);
  static const border = Color(0xFFECD9C6);
}

String rupees(num n) {
  final whole = n.round() == n ? n.round().toString() : n.toStringAsFixed(2);
  final parts = whole.split('.');
  var s = parts[0];
  if (s.length > 3) {
    final last3 = s.substring(s.length - 3);
    var rest = s.substring(0, s.length - 3);
    final groups = <String>[];
    while (rest.length > 2) {
      groups.insert(0, rest.substring(rest.length - 2));
      rest = rest.substring(0, rest.length - 2);
    }
    if (rest.isNotEmpty) groups.insert(0, rest);
    s = '${groups.join(',')},$last3';
  }
  return '₹$s${parts.length > 1 ? '.${parts[1]}' : ''}';
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

String dateTime(DateTime? d) {
  if (d == null) return '';
  final l = d.toLocal();
  final h = l.hour % 12 == 0 ? 12 : l.hour % 12;
  final m = l.minute.toString().padLeft(2, '0');
  return '${l.day} ${_months[l.month - 1]}, $h:$m ${l.hour < 12 ? 'AM' : 'PM'}';
}

/// Colours for an order status pill.
(Color, Color) statusColors(String status) => switch (status) {
  'Placed' => (const Color(0xFFDBEAFE), const Color(0xFF1D4ED8)),
  'Accepted' => (const Color(0xFFE0E7FF), const Color(0xFF4338CA)),
  'Preparing' => (Brand.peach, Brand.orangeDark),
  'Picked Up' || 'Out for Delivery' => (const Color(0xFFFEF3C7), const Color(0xFFB45309)),
  'Delivered' => (Brand.greenLight, Brand.green),
  _ => (Brand.redLight, Brand.red),
};

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: Brand.orange, primary: Brand.orangeDark, secondary: Brand.brown, surface: Colors.white);
  OutlineInputBorder border(Color c, [double w = 1]) =>
      OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: c, width: w));
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: Brand.cream,
    textTheme: Typography.blackMountainView.apply(bodyColor: Brand.text, displayColor: Brand.text),
    appBarTheme: const AppBarTheme(
      backgroundColor: Brand.brown,
      foregroundColor: Colors.white,
      elevation: 0,
      titleTextStyle: TextStyle(color: Colors.white, fontSize: 19, fontWeight: FontWeight.w700),
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16), side: const BorderSide(color: Brand.border)),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      hintStyle: const TextStyle(color: Brand.muted),
      border: border(Brand.border),
      enabledBorder: border(Brand.border),
      focusedBorder: border(Brand.orange, 2),
      errorBorder: border(Brand.red),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: Brand.orangeDark,
        foregroundColor: Colors.white,
        disabledBackgroundColor: const Color(0xFFBDB3AA),
        minimumSize: const Size.fromHeight(52),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: Brand.brownMid,
        minimumSize: const Size.fromHeight(48),
        side: const BorderSide(color: Brand.orange),
        textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(30)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(foregroundColor: Brand.orangeDark, textStyle: const TextStyle(fontWeight: FontWeight.w700)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      indicatorColor: Brand.peach,
      labelTextStyle: WidgetStateProperty.all(const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? Colors.white : null),
      trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? Brand.green : null),
    ),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
  );
}
