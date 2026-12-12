import 'dart:async';
import 'dart:math';

import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Fades and slides [child] in once, after [delay].
class FadeSlideIn extends StatefulWidget {
  final Widget child;
  final Duration delay;
  final Duration duration;
  final Offset offset; // in fractions of the child's size
  final bool scale;
  const FadeSlideIn({
    super.key,
    required this.child,
    this.delay = Duration.zero,
    this.duration = const Duration(milliseconds: 450),
    this.offset = const Offset(0, 0.15),
    this.scale = false,
  });

  /// Staggered delay for item [i] of a list, capped so long lists don't wait forever.
  static Duration stagger(int i, {int stepMs = 60, int max = 8}) => Duration(milliseconds: min(i, max) * stepMs);

  @override
  State<FadeSlideIn> createState() => _FadeSlideInState();
}

class _FadeSlideInState extends State<FadeSlideIn> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: widget.duration);
  late final _curve = CurvedAnimation(parent: _c, curve: Curves.easeOutCubic);
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    if (widget.delay == Duration.zero) {
      _c.forward();
    } else {
      _timer = Timer(widget.delay, () {
        if (mounted) _c.forward();
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    Widget child = SlideTransition(
      position: Tween(begin: widget.offset, end: Offset.zero).animate(_curve),
      child: widget.child,
    );
    if (widget.scale) {
      child = ScaleTransition(scale: Tween(begin: 0.85, end: 1.0).animate(_curve), child: child);
    }
    return FadeTransition(opacity: _curve, child: child);
  }
}

/// Types [text] one character at a time, with a blinking cursor while typing.
class TypewriterText extends StatefulWidget {
  final String text;
  final TextStyle? style;
  final TextAlign? textAlign;
  final Duration delay;
  final Duration perChar;
  const TypewriterText(
    this.text, {
    super.key,
    this.style,
    this.textAlign,
    this.delay = Duration.zero,
    this.perChar = const Duration(milliseconds: 45),
  });

  @override
  State<TypewriterText> createState() => _TypewriterTextState();
}

class _TypewriterTextState extends State<TypewriterText> {
  int _shown = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer(widget.delay, () {
      _timer = Timer.periodic(widget.perChar, (t) {
        if (!mounted) return t.cancel();
        setState(() => _shown++);
        if (_shown >= widget.text.length) t.cancel();
      });
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final done = _shown >= widget.text.length;
    // Keep the full text in the layout (invisible) so nothing jumps while typing.
    return Stack(
      children: [
        Opacity(
          opacity: 0,
          child: Text(widget.text, style: widget.style, textAlign: widget.textAlign),
        ),
        Positioned.fill(
          child: Text.rich(
            TextSpan(
              children: [
                TextSpan(text: widget.text.substring(0, min(_shown, widget.text.length))),
                if (!done)
                  TextSpan(
                    text: '|',
                    style: TextStyle(color: Brand.orange.withValues(alpha: 0.9)),
                  ),
              ],
            ),
            style: widget.style,
            textAlign: widget.textAlign,
          ),
        ),
      ],
    );
  }
}

/// A soft light sweep that keeps passing over [child] (used on brand text and highlights).
class Shimmer extends StatefulWidget {
  final Widget child;
  final Duration period;
  final Color highlight;
  const Shimmer({super.key, required this.child, this.period = const Duration(milliseconds: 2600), this.highlight = Colors.white});

  @override
  State<Shimmer> createState() => _ShimmerState();
}

class _ShimmerState extends State<Shimmer> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: widget.period)..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _c,
      child: widget.child,
      builder: (_, child) {
        // Sweep across during the first 45% of the period, then rest.
        final t = (_c.value / 0.45).clamp(0.0, 1.0);
        final x = -1.0 + t * 3.0;
        return ShaderMask(
          blendMode: BlendMode.srcATop,
          shaderCallback: (r) => LinearGradient(
            begin: Alignment(x - 0.6, -0.3),
            end: Alignment(x + 0.6, 0.3),
            colors: [Colors.transparent, widget.highlight.withValues(alpha: 0.65), Colors.transparent],
            stops: const [0.35, 0.5, 0.65],
          ).createShader(r),
          child: child,
        );
      },
    );
  }
}

/// Gentle repeating scale pulse to draw the eye (current step, main call-to-action).
class Pulse extends StatefulWidget {
  final Widget child;
  final double scale;
  final Duration period;
  const Pulse({super.key, required this.child, this.scale = 1.06, this.period = const Duration(milliseconds: 1100)});

  @override
  State<Pulse> createState() => _PulseState();
}

class _PulseState extends State<Pulse> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: widget.period)..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ScaleTransition(
    scale: Tween(begin: 1.0, end: widget.scale).animate(CurvedAnimation(parent: _c, curve: Curves.easeInOut)),
    child: widget.child,
  );
}

/// Expanding ring behind [child], like a "live" indicator.
class RippleRing extends StatefulWidget {
  final Widget child;
  final double size;
  final Color color;
  const RippleRing({super.key, required this.child, required this.size, this.color = Brand.orange});

  @override
  State<RippleRing> createState() => _RippleRingState();
}

class _RippleRingState extends State<RippleRing> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1500))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          AnimatedBuilder(
            animation: _c,
            builder: (_, _) => Container(
              width: widget.size * (0.8 + _c.value * 0.9),
              height: widget.size * (0.8 + _c.value * 0.9),
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: widget.color.withValues(alpha: 0.35 * (1 - _c.value)),
              ),
            ),
          ),
          widget.child,
        ],
      ),
    );
  }
}

/// Number that counts to its new value (prices, totals).
class AnimatedAmount extends StatelessWidget {
  final int value;
  final TextStyle? style;
  final String Function(int) format;
  const AnimatedAmount(this.value, {super.key, this.style, this.format = rupees});

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(end: value.toDouble()),
      duration: const Duration(milliseconds: 500),
      curve: Curves.easeOutCubic,
      builder: (_, v, _) => Text(format(v.round()), style: style),
    );
  }
}

/// Small pop every time [trigger] changes (cart badge, quantity).
class PopOnChange extends StatefulWidget {
  final Object? trigger;
  final Widget child;
  const PopOnChange({super.key, required this.trigger, required this.child});

  @override
  State<PopOnChange> createState() => _PopOnChangeState();
}

class _PopOnChangeState extends State<PopOnChange> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 420));
  late final _scale = TweenSequence([
    TweenSequenceItem(tween: Tween(begin: 1.0, end: 1.35), weight: 35),
    TweenSequenceItem(tween: Tween(begin: 1.35, end: 1.0).chain(CurveTween(curve: Curves.elasticOut)), weight: 65),
  ]).animate(_c);

  @override
  void didUpdateWidget(PopOnChange old) {
    super.didUpdateWidget(old);
    if (old.trigger != widget.trigger) _c.forward(from: 0);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ScaleTransition(scale: _scale, child: widget.child);
}

/// Shrinks slightly while pressed, for tappable cards and buttons.
class PressScale extends StatefulWidget {
  final Widget child;
  const PressScale({super.key, required this.child});

  @override
  State<PressScale> createState() => _PressScaleState();
}

class _PressScaleState extends State<PressScale> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    return Listener(
      onPointerDown: (_) => setState(() => _down = true),
      onPointerUp: (_) => setState(() => _down = false),
      onPointerCancel: (_) => setState(() => _down = false),
      child: AnimatedScale(scale: _down ? 0.96 : 1, duration: const Duration(milliseconds: 120), child: widget.child),
    );
  }
}

/// Rising steam wisps above a cup (splash and auth screens).
class Steam extends StatefulWidget {
  final double size;
  final Color color;
  const Steam({super.key, this.size = 40, this.color = Brand.amber});

  @override
  State<Steam> createState() => _SteamState();
}

class _SteamState extends State<Steam> with SingleTickerProviderStateMixin {
  late final _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 2200))..repeat();

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: AnimatedBuilder(
        animation: _c,
        builder: (_, _) => CustomPaint(painter: _SteamPainter(_c.value, widget.color)),
      ),
    );
  }
}

class _SteamPainter extends CustomPainter {
  final double t;
  final Color color;
  _SteamPainter(this.t, this.color);

  @override
  void paint(Canvas canvas, Size s) {
    for (var i = 0; i < 3; i++) {
      final p = (t + i / 3) % 1.0;
      final x0 = s.width * (0.3 + i * 0.2);
      final paint = Paint()
        ..color = color.withValues(alpha: (1 - p) * 0.8)
        ..style = PaintingStyle.stroke
        ..strokeWidth = s.width * 0.06
        ..strokeCap = StrokeCap.round;
      final path = Path();
      for (var k = 0; k <= 10; k++) {
        final y = s.height * (1 - p * 0.9 - k * 0.03);
        final x = x0 + sin(k * 0.8 + p * 6 + i) * s.width * 0.06;
        k == 0 ? path.moveTo(x, y) : path.lineTo(x, y);
      }
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(_SteamPainter old) => old.t != t;
}
