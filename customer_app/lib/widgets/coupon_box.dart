import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/extras.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'common.dart';

/// Checkout: enter a coupon code or pick one of the available coupons.
class CouponBox extends StatefulWidget {
  const CouponBox({super.key});

  @override
  State<CouponBox> createState() => _CouponBoxState();
}

class _CouponBoxState extends State<CouponBox> {
  final _code = TextEditingController();
  List<Coupon> _list = const [];
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    // Without the list the customer can still type a code.
    context.read<AppState>().loadCoupons().then((l) {
      if (mounted) setState(() => _list = l);
    }, onError: (_) {});
  }

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _apply(String code) async {
    if (code.trim().isEmpty || _busy) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.read<AppState>().applyCoupon(code);
      _code.clear();
    } catch (e) {
      _error = '$e';
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final applied = app.coupon;
    return SectionCard(
      icon: Icons.local_offer_outlined,
      title: 'Coupon',
      child: applied != null
          ? _Applied(coupon: applied, discount: app.discount, subtotal: app.subtotal, onRemove: app.removeCoupon)
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _code,
                        textCapitalization: TextCapitalization.characters,
                        autocorrect: false,
                        maxLength: 40,
                        onSubmitted: _apply,
                        decoration: const InputDecoration(hintText: 'Enter coupon code', counterText: ''),
                      ),
                    ),
                    const SizedBox(width: 10),
                    SizedBox(
                      width: 96,
                      child: GradientButton(label: 'Apply', height: 46, fontSize: 15, loading: _busy, onPressed: () => _apply(_code.text)),
                    ),
                  ],
                ),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(_error!, style: const TextStyle(color: Brand.red, fontWeight: FontWeight.w600)),
                  ),
                for (final c in _list) _CouponRow(coupon: c, subtotal: app.subtotal, onApply: _busy ? null : () => _apply(c.code)),
              ],
            ),
    );
  }
}

class _Applied extends StatelessWidget {
  final Coupon coupon;
  final int discount;
  final int subtotal;
  final VoidCallback onRemove;
  const _Applied({required this.coupon, required this.discount, required this.subtotal, required this.onRemove});

  @override
  Widget build(BuildContext context) {
    final works = discount > 0;
    return Row(
      children: [
        Icon(works ? Icons.check_circle : Icons.info_outline, color: works ? Brand.green : Brand.orangeDark),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(coupon.code, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
              Text(
                works ? 'You save ${rupees(discount)}' : 'Add ${rupees(coupon.minimumOrder - subtotal)} more to use this coupon',
                style: TextStyle(color: works ? Brand.green : Brand.orangeDark, fontWeight: FontWeight.w600),
              ),
            ],
          ),
        ),
        TextButton(
          onPressed: onRemove,
          style: TextButton.styleFrom(foregroundColor: Brand.red),
          child: const Text('Remove'),
        ),
      ],
    );
  }
}

class _CouponRow extends StatelessWidget {
  final Coupon coupon;
  final int subtotal;
  final VoidCallback? onApply;
  const _CouponRow({required this.coupon, required this.subtotal, required this.onApply});

  @override
  Widget build(BuildContext context) {
    final short = coupon.minimumOrder - subtotal;
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Row(
        children: [
          Expanded(child: CouponText(coupon: coupon)),
          const SizedBox(width: 8),
          short > 0
              ? Text('Add ${rupees(short)}', style: const TextStyle(color: Brand.muted, fontWeight: FontWeight.w600))
              : TextButton(onPressed: onApply, child: const Text('Apply')),
        ],
      ),
    );
  }
}

/// "SAVE20 · 20% OFF", its title, minimum order and last day.
class CouponText extends StatelessWidget {
  final Coupon coupon;
  const CouponText({super.key, required this.coupon});

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Wrap(
        spacing: 8,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          Text(coupon.code, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15.5)),
          Pill(text: coupon.label, bg: Brand.greenLight, fg: Brand.green),
        ],
      ),
      Text(
        [
          coupon.title,
          if (coupon.minimumOrder > 0) 'on orders above ${rupees(coupon.minimumOrder)}',
          if (coupon.expiryDate.isNotEmpty) 'till ${niceDay(coupon.expiryDate)}',
        ].join(' · '),
        style: const TextStyle(color: Brand.muted, fontSize: 13),
      ),
    ],
  );
}
