import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import 'package:url_launcher/url_launcher.dart';
import '../data/api.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'otp_screen.dart';

/// C2 Login: +91 mobile number and Send OTP.
class LoginScreen extends StatefulWidget {
  final String initialPhone;
  const LoginScreen({super.key, this.initialPhone = ''});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  late final _phone = TextEditingController(text: widget.initialPhone);
  bool _loading = false;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    FocusScope.of(context).unfocus();
    setState(() => _loading = true);
    try {
      await context.read<AppState>().sendOtp(_phone.text);
      if (!mounted) return;
      Navigator.push(context, MaterialPageRoute(builder: (_) => OtpScreen(phone: _phone.text)));
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AuthScaffold(
      card: Column(
        children: [
          const TypewriterText(
            'Welcome to',
            delay: Duration(milliseconds: 600),
            style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: Brand.brownDark),
          ),
          const Shimmer(
            child: Text.rich(
              TextSpan(
                children: [
                  TextSpan(
                    text: 'Click Mart ',
                    style: TextStyle(color: Brand.brownDark),
                  ),
                  TextSpan(
                    text: '24',
                    style: TextStyle(color: Brand.orange),
                  ),
                ],
              ),
              style: TextStyle(fontSize: 36, fontWeight: FontWeight.w900, fontStyle: FontStyle.italic, height: 1.1),
            ),
          ),
          const SizedBox(height: 10),
          const Text(
            'Order Chai, Snacks & Daily Essentials\nfrom Your Local Store',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 15, color: Brand.muted),
          ),
          const SizedBox(height: 24),
          Container(
            height: 58,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Brand.border, width: 1.5),
            ),
            child: Row(
              children: [
                const SizedBox(width: 14),
                const Text('🇮🇳', style: TextStyle(fontSize: 22)),
                const SizedBox(width: 6),
                const Text('+91', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                const SizedBox(width: 12),
                Container(width: 1, height: 30, color: Brand.border),
                const SizedBox(width: 12),
                const Icon(Icons.phone_outlined, color: Brand.brownMid),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _phone,
                    keyboardType: TextInputType.phone,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(10)],
                    style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600, letterSpacing: 1),
                    onSubmitted: (_) => _send(),
                    onChanged: (_) => setState(() {}),
                    decoration: const InputDecoration(
                      hintText: 'Enter Mobile Number',
                      filled: false,
                      isCollapsed: true,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),
          GradientButton(
            label: 'Send OTP',
            icon: Icons.send_rounded,
            loading: _loading,
            onPressed: _phone.text.length == 10 ? _send : null,
          ),
          const SizedBox(height: 18),
          const Text('By continuing, you agree to our', style: TextStyle(color: Brand.muted)),
          const SizedBox(height: 4),
          Text.rich(
            TextSpan(
              children: [
                TextSpan(
                  text: 'Terms & Conditions',
                  style: const TextStyle(color: Brand.brownMid, fontWeight: FontWeight.w700, decoration: TextDecoration.underline),
                  recognizer: TapGestureRecognizer()..onTap = () => launchUrl(Uri.parse(termsUrl)),
                ),
                const TextSpan(text: ' and '),
                TextSpan(
                  text: 'Privacy Policy',
                  style: const TextStyle(color: Brand.brownMid, fontWeight: FontWeight.w700, decoration: TextDecoration.underline),
                  recognizer: TapGestureRecognizer()..onTap = () => launchUrl(Uri.parse(privacyUrl)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
