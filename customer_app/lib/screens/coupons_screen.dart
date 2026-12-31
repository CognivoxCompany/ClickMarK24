import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/extras.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import '../widgets/coupon_box.dart' show CouponText;

/// Coupons the customer can use, and their "refer a friend" code.
class CouponsScreen extends StatefulWidget {
  const CouponsScreen({super.key});

  @override
  State<CouponsScreen> createState() => _CouponsScreenState();
}

class _CouponsScreenState extends State<CouponsScreen> {
  List<Coupon>? _coupons;
  Referral? _referral;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final app = context.read<AppState>();
    if (_error != null) setState(() => _error = null);
    try {
      final (coupons, referral) = await (app.loadCoupons(), app.loadReferral()).wait;
      if (mounted) {
        setState(() {
          _coupons = coupons;
          _referral = referral;
        });
      }
    } on ParallelWaitError catch (e) {
      final (a, b) = e.errors as (AsyncError?, AsyncError?);
      if (mounted) setState(() => _error = (a ?? b)?.error ?? 'Something went wrong');
    }
  }

  @override
  Widget build(BuildContext context) {
    final coupons = _coupons;
    final ref = _referral;
    return Scaffold(
      body: Column(
        children: [
          const BrandHeader(),
          const PageHeading(icon: Icons.local_offer_outlined, title: 'Coupons & Rewards', subtitle: 'Use a code at checkout'),
          Expanded(
            child: _error != null
                ? EmptyView(
                    icon: Icons.wifi_off_rounded,
                    title: "Couldn't load coupons",
                    text: '$_error',
                    action: TextButton(onPressed: _load, child: const Text('Try again')),
                  )
                : coupons == null
                ? const Center(child: CircularProgressIndicator(color: Brand.orange))
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    children: [
                      if (ref != null) ...[
                        SectionCard(
                          icon: Icons.group_add_outlined,
                          title: 'Refer a friend',
                          child: Column(
                            children: [
                              Text(
                                [
                                  if (ref.friendGets > 0) 'Your friend gets ${rupees(ref.friendGets)} off their first order with this code.',
                                  if (ref.youGet > 0) 'You get a ${rupees(ref.youGet)} coupon when it is delivered.',
                                ].join(' '),
                              ),
                              const SizedBox(height: 12),
                              CopyPill(value: ref.code),
                            ],
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                      if (coupons.isEmpty)
                        const Padding(
                          padding: EdgeInsets.only(top: 40),
                          child: EmptyView(icon: Icons.local_offer_outlined, title: 'No coupons right now', text: 'New coupons will show here.'),
                        ),
                      for (final c in coupons)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Card(
                            child: Padding(
                              padding: const EdgeInsets.fromLTRB(14, 10, 6, 10),
                              child: Row(children: [Expanded(child: CouponText(coupon: c)), CopyIcon(value: c.code)]),
                            ),
                          ),
                        ),
                    ],
                  ),
          ),
        ],
      ),
    );
  }
}
