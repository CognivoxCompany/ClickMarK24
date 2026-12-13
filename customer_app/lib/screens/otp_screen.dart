import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/api.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'main_shell.dart';
import 'profile_setup_screen.dart';

/// C3 OTP verification: 6 boxes, resend timer, verify.
class OtpScreen extends StatefulWidget {
  final String phone;
  const OtpScreen({super.key, required this.phone});

  @override
  State<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends State<OtpScreen> {
  final _ctrls = List.generate(6, (_) => TextEditingController());
  final _nodes = List.generate(6, (_) => FocusNode());
  Timer? _timer;
  int _seconds = 30;
  bool _loading = false;

  String get _otp => _ctrls.map((c) => c.text).join();
  String get _prettyPhone => '+91 ${widget.phone.substring(0, 5)} ${widget.phone.substring(5)}';

  @override
  void initState() {
    super.initState();
    _startTimer();
    for (final n in _nodes) {
      n.addListener(() => setState(() {}));
    }
    // Android read the SMS by itself: sign in without typing.
    if (context.read<AppState>().otpAutoFilled) WidgetsBinding.instance.addPostFrameCallback((_) => _verify());
  }

  void _startTimer() {
    _timer?.cancel();
    setState(() => _seconds = 30);
    _timer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (_seconds <= 1) t.cancel();
      setState(() => _seconds--);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    for (final c in _ctrls) {
      c.dispose();
    }
    for (final n in _nodes) {
      n.dispose();
    }
    super.dispose();
  }

  void _onDigit(int i, String v) {
    if (v.length > 1) {
      // Pasted the whole code.
      final digits = v.replaceAll(RegExp(r'\D'), '');
      for (var j = 0; j < 6; j++) {
        _ctrls[j].text = j < digits.length ? digits[j] : '';
      }
      _nodes[(digits.length).clamp(0, 5)].requestFocus();
    } else if (v.isNotEmpty && i < 5) {
      _nodes[i + 1].requestFocus();
    } else if (v.isEmpty && i > 0) {
      _nodes[i - 1].requestFocus();
    }
    setState(() {});
    if (_otp.length == 6) _verify();
  }

  Future<void> _verify() async {
    if (_loading) return;
    FocusScope.of(context).unfocus();
    setState(() => _loading = true);
    final app = context.read<AppState>();
    try {
      final isNew = await app.verifyOtp(widget.phone, _otp);
      if (!mounted) return;
      Navigator.pushAndRemoveUntil(
        context,
        MaterialPageRoute(builder: (_) => isNew ? const ProfileSetupScreen() : const MainShell()),
        (_) => false,
      );
    } catch (e) {
      if (!mounted) return;
      showError(context, e);
      for (final c in _ctrls) {
        c.clear();
      }
      _nodes.first.requestFocus();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resend() async {
    await context.read<AppState>().sendOtp(widget.phone);
    if (!mounted) return;
    showToast(context, 'OTP sent again');
    _startTimer();
  }

  @override
  Widget build(BuildContext context) {
    return AuthScaffold(
      card: Column(
        children: [
          const Text(
            'OTP Verification',
            style: TextStyle(fontSize: 28, fontWeight: FontWeight.w800, color: Brand.brownDark),
          ),
          const SizedBox(height: 6),
          const Text(
            'Enter the 6-digit OTP sent to your mobile number',
            textAlign: TextAlign.center,
            style: TextStyle(color: Brand.muted),
          ),
          const SizedBox(height: 18),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            decoration: BoxDecoration(
              color: Brand.cream,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Brand.border),
            ),
            child: Row(
              children: [
                const Icon(Icons.phone_outlined, color: Brand.brownMid),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(_prettyPhone, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                ),
                TextButton.icon(
                  onPressed: () => Navigator.pop(context),
                  icon: const Icon(Icons.edit_outlined, size: 18),
                  label: const Text('Edit'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              for (var i = 0; i < 6; i++)
                FadeSlideIn(
                  delay: Duration(milliseconds: 350 + i * 70),
                  offset: const Offset(0, -0.4),
                  child: SizedBox(
                    width: 44,
                    height: 54,
                    child: TextField(
                      controller: _ctrls[i],
                      focusNode: _nodes[i],
                      autofocus: i == 0,
                      textAlign: TextAlign.center,
                      keyboardType: TextInputType.number,
                      inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(i == 0 ? 6 : 1)],
                      style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800),
                      onChanged: (v) => _onDigit(i, v),
                      decoration: InputDecoration(
                        contentPadding: EdgeInsets.zero,
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: const BorderSide(color: Brand.border, width: 1.5),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          if (Api.instance.devMode) ...[
            const SizedBox(height: 14),
            Pill(text: 'Test login OTP: $devOtp', icon: Icons.info_outline, bg: Brand.greenLight, fg: Brand.green, fontSize: 13),
          ],
          const SizedBox(height: 14),
          Row(
            children: [
              const Expanded(
                child: Text("Didn't receive the OTP?", style: TextStyle(color: Brand.muted)),
              ),
              if (_seconds > 0)
                Text.rich(
                  TextSpan(
                    children: [
                      const TextSpan(text: 'Resend in '),
                      TextSpan(
                        text: '00:${_seconds.toString().padLeft(2, '0')}',
                        style: const TextStyle(color: Brand.orangeDark, fontWeight: FontWeight.w800),
                      ),
                    ],
                  ),
                )
              else
                TextButton(onPressed: _resend, child: const Text('Resend OTP')),
            ],
          ),
          const SizedBox(height: 14),
          GradientButton(
            label: 'Verify OTP',
            icon: Icons.check_circle_outline,
            loading: _loading,
            onPressed: _otp.length == 6 ? _verify : null,
          ),
          const SizedBox(height: 14),
          const Row(
            children: [
              Expanded(child: Divider(color: Brand.border)),
              Padding(
                padding: EdgeInsets.symmetric(horizontal: 10),
                child: Text('or', style: TextStyle(color: Brand.muted)),
              ),
              Expanded(child: Divider(color: Brand.border)),
            ],
          ),
          const SizedBox(height: 14),
          OutlinedButton.icon(
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.edit_outlined),
            label: const Text('Change Mobile Number'),
          ),
        ],
      ),
    );
  }
}
