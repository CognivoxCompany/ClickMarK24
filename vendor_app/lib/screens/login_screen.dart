import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'apply_screen.dart';
import 'home_screen.dart';
import 'pending_screen.dart';

/// Email + password sign-in. The login is created by a Click Mart 24 admin (Admin → Vendors → Create Login),
/// who sends a link to set the password.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  bool _hide = true;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  void _open(Vendor me) {
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => me.approved ? HomeScreen(vendor: me) : PendingScreen(vendor: me)),
      (_) => false,
    );
  }

  Future<void> _run(Future<Vendor> Function() signIn) async {
    setState(() => _busy = true);
    try {
      final me = await signIn();
      if (mounted) _open(me);
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _signIn() async {
    if (!_form.currentState!.validate()) return;
    await _run(() => Api.instance.signInWithEmail(_email.text, _password.text));
  }

  Future<void> _forgot() async {
    final email = _email.text.trim();
    if (!RegExp(r'^\S+@\S+\.\S+$').hasMatch(email)) return showError(context, const ApiException('Enter your email above first'));
    try {
      await Api.instance.sendPasswordReset(email);
      if (mounted) showInfo(context, 'We sent a password reset link to $email');
    } catch (e) {
      if (mounted) showError(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final api = Api.instance;
    return Scaffold(
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 40, 24, 24),
          children: [
            const Center(child: BrandLogo(size: 88)),
            const SizedBox(height: 18),
            const Text('Vendor Login', textAlign: TextAlign.center, style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            const Text(
              'Manage your products and see your orders on Click Mart 24.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Brand.muted),
            ),
            const SizedBox(height: 28),
            if (api.firebaseReady)
              Form(
                key: _form,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    TextFormField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      autofillHints: const [AutofillHints.email],
                      decoration: const InputDecoration(labelText: 'Email', prefixIcon: Icon(Icons.mail_outline)),
                      validator: (v) => RegExp(r'^\S+@\S+\.\S+$').hasMatch(v?.trim() ?? '') ? null : 'Enter a valid email',
                    ),
                    const SizedBox(height: 14),
                    TextFormField(
                      controller: _password,
                      obscureText: _hide,
                      autofillHints: const [AutofillHints.password],
                      decoration: InputDecoration(
                        labelText: 'Password',
                        prefixIcon: const Icon(Icons.lock_outline),
                        suffixIcon: IconButton(
                          icon: Icon(_hide ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                          onPressed: () => setState(() => _hide = !_hide),
                        ),
                      ),
                      validator: (v) => (v ?? '').isEmpty ? 'Enter your password' : null,
                      onFieldSubmitted: (_) => _signIn(),
                    ),
                    Align(
                      alignment: Alignment.centerRight,
                      child: TextButton(onPressed: _busy ? null : _forgot, child: const Text('Forgot password?')),
                    ),
                    const SizedBox(height: 6),
                    FilledButton(
                      onPressed: _busy ? null : _signIn,
                      child: _busy
                          ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                          : const Text('Sign in'),
                    ),
                  ],
                ),
              ),
            if (api.devLoginAvailable) ...[
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(color: Brand.peach, borderRadius: BorderRadius.circular(14)),
                child: const Text(
                  'Test server: sign in as the demo vendor (Sharma Snacks Corner).',
                  style: TextStyle(color: Brand.brownMid, fontWeight: FontWeight.w600),
                ),
              ),
              const SizedBox(height: 10),
              FilledButton(onPressed: _busy ? null : () => _run(api.signInDemo), child: const Text('Sign in as demo vendor')),
            ],
            if (!api.firebaseReady && !api.devLoginAvailable)
              const Text(
                'Sign-in is not set up in this build of the app.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Brand.red),
              ),
            const SizedBox(height: 32),
            const Divider(),
            const SizedBox(height: 12),
            const Text('Want to sell on Click Mart 24?', textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            OutlinedButton.icon(
              onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ApplyScreen())),
              icon: const Icon(Icons.storefront_outlined),
              label: const Text('Become a vendor'),
            ),
            const SizedBox(height: 8),
            TextButton(
              onPressed: () => launchUrl(Uri.parse('https://www.clickmart24.com/privacy'), mode: LaunchMode.externalApplication),
              child: const Text('Privacy policy'),
            ),
          ],
        ),
      ),
    );
  }
}
