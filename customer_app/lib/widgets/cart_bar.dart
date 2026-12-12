import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import 'animations.dart';
import 'common.dart';

/// Floating "N items · ₹X   View Cart →" bar shown over shopping screens while the cart has items.
/// Put it in a Stack above the screen's content, or use [WithCartBar].
class FloatingCartBar extends StatelessWidget {
  final double bottom;
  const FloatingCartBar({super.key, this.bottom = 12});

  @override
  Widget build(BuildContext context) {
    final count = context.select<AppState, int>((a) => a.cartCount);
    final total = context.select<AppState, int>((a) => a.subtotal);
    return AnimatedSlide(
      offset: count == 0 ? const Offset(0, 2) : Offset.zero,
      duration: const Duration(milliseconds: 350),
      curve: Curves.easeOutBack,
      child: AnimatedOpacity(
        opacity: count == 0 ? 0 : 1,
        duration: const Duration(milliseconds: 250),
        child: Padding(
          padding: EdgeInsets.fromLTRB(14, 0, 14, bottom),
          child: PressScale(
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                borderRadius: BorderRadius.circular(18),
                onTap: count == 0
                    ? null
                    : () {
                        HapticFeedback.selectionClick();
                        openTab(context, AppTab.cart);
                      },
                child: Ink(
                  height: 60,
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(colors: [Brand.brown, Brand.brownMid]),
                    borderRadius: BorderRadius.circular(18),
                    boxShadow: [BoxShadow(color: Brand.brownDark.withValues(alpha: 0.35), blurRadius: 16, offset: const Offset(0, 6))],
                  ),
                  child: Row(
                    children: [
                      const SizedBox(width: 10),
                      Container(
                        width: 42,
                        height: 42,
                        decoration: BoxDecoration(color: Brand.orange, borderRadius: BorderRadius.circular(12)),
                        child: PopOnChange(
                          trigger: count,
                          child: const Icon(Icons.shopping_bag, color: Colors.white),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '$count ${count == 1 ? 'item' : 'items'}',
                              style: const TextStyle(color: Colors.white70, fontSize: 12.5, fontWeight: FontWeight.w600),
                            ),
                            AnimatedAmount(
                              total,
                              style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w900),
                            ),
                          ],
                        ),
                      ),
                      const Text(
                        'View Cart',
                        style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(width: 4),
                      const Icon(Icons.arrow_forward_rounded, color: Brand.amber),
                      const SizedBox(width: 14),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Wraps a screen so the floating cart bar sits at the bottom over it.
class WithCartBar extends StatelessWidget {
  final Widget child;
  const WithCartBar({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Positioned.fill(child: child),
        Positioned(left: 0, right: 0, bottom: MediaQuery.paddingOf(context).bottom, child: const FloatingCartBar()),
      ],
    );
  }
}
