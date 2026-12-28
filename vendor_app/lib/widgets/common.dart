import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../theme.dart';

class BrandLogo extends StatelessWidget {
  final double size;
  const BrandLogo({super.key, this.size = 72});
  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(size * 0.24),
    child: Image.asset('assets/logo-mark.png', width: size, height: size, fit: BoxFit.cover),
  );
}

void showError(BuildContext context, Object e) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(e is ApiException ? e.message : 'Something went wrong. Try again.'), backgroundColor: Brand.red));
}

void showInfo(BuildContext context, String text) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));
}

/// Product picture from a URL, with a placeholder.
class ProductImage extends StatelessWidget {
  final String url;
  final double size;
  const ProductImage(this.url, {super.key, this.size = 64});

  @override
  Widget build(BuildContext context) {
    final placeholder = Container(
      width: size,
      height: size,
      color: Brand.creamDeep,
      child: Icon(Icons.shopping_bag_outlined, color: Brand.muted, size: size * 0.45),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(12),
      child: url.startsWith('http')
          ? Image.network(url, width: size, height: size, fit: BoxFit.cover, errorBuilder: (_, _, _) => placeholder)
          : placeholder,
    );
  }
}

class StatusPill extends StatelessWidget {
  final String status;
  const StatusPill(this.status, {super.key});
  @override
  Widget build(BuildContext context) {
    final (bg, fg) = statusColors(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20)),
      child: Text(status, style: TextStyle(color: fg, fontWeight: FontWeight.w700, fontSize: 12)),
    );
  }
}

/// Full-screen message with an optional button (empty lists, errors).
class MessageView extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? text;
  final String? buttonLabel;
  final VoidCallback? onButton;
  const MessageView({super.key, required this.icon, required this.title, this.text, this.buttonLabel, this.onButton});

  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 56, color: Brand.orange),
          const SizedBox(height: 14),
          Text(title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
          if (text != null) ...[
            const SizedBox(height: 6),
            Text(text!, textAlign: TextAlign.center, style: const TextStyle(color: Brand.muted)),
          ],
          if (buttonLabel != null) ...[
            const SizedBox(height: 18),
            SizedBox(width: 200, child: OutlinedButton(onPressed: onButton, child: Text(buttonLabel!))),
          ],
        ],
      ),
    ),
  );
}

/// "Commission    – ₹20"
class AmountRow extends StatelessWidget {
  final String label;
  final String amount;
  final bool bold;
  const AmountRow(this.label, this.amount, {super.key, this.bold = false});
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 4),
    child: Row(
      children: [
        Expanded(child: Text(label, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w500))),
        Text(amount, style: bold ? const TextStyle(fontWeight: FontWeight.w800, color: Brand.orangeDark, fontSize: 16) : null),
      ],
    ),
  );
}

class SectionTitle extends StatelessWidget {
  final String text;
  final Widget? trailing;
  const SectionTitle(this.text, {super.key, this.trailing});
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(4, 18, 4, 10),
    child: Row(
      children: [
        Expanded(child: Text(text, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800))),
        ?trailing,
      ],
    ),
  );
}
