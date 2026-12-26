import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// "Become a vendor" form. Sends an application; a Click Mart 24 admin approves it and creates the login.
class ApplyScreen extends StatefulWidget {
  const ApplyScreen({super.key});
  @override
  State<ApplyScreen> createState() => _ApplyScreenState();
}

class _ApplyScreenState extends State<ApplyScreen> {
  final _form = GlobalKey<FormState>();
  final _shop = TextEditingController();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _email = TextEditingController();
  final _area = TextEditingController();
  final _message = TextEditingController();
  bool _busy = false;
  bool _sent = false;

  @override
  void dispose() {
    for (final c in [_shop, _name, _phone, _email, _area, _message]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      await Api.instance.apply({
        'shopName': _shop.text.trim(),
        'name': _name.text.trim(),
        'phone': _phone.text.trim(),
        'email': _email.text.trim(),
        'area': _area.text.trim(),
        'message': _message.text.trim(),
      });
      if (mounted) setState(() => _sent = true);
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  String? _required(String? v, String what) => (v?.trim().length ?? 0) < 2 ? 'Enter $what' : null;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Become a vendor')),
      body: _sent
          ? MessageView(
              icon: Icons.check_circle_outline,
              title: 'Application sent',
              text: 'Click Mart 24 will review it and contact you. Once approved, you will get an email to set your password.',
              buttonLabel: 'Back to login',
              onButton: () => Navigator.of(context).pop(),
            )
          : Form(
              key: _form,
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  const Text(
                    'Sell your snacks, drinks and everyday items to Click Mart 24 customers.',
                    style: TextStyle(color: Brand.muted),
                  ),
                  const SizedBox(height: 18),
                  TextFormField(
                    controller: _shop,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(labelText: 'Shop / business name'),
                    validator: (v) => _required(v, 'your shop name'),
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _name,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(labelText: 'Your name'),
                    validator: (v) => _required(v, 'your name'),
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _phone,
                    keyboardType: TextInputType.phone,
                    maxLength: 10,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    decoration: const InputDecoration(labelText: 'Mobile number', prefixText: '+91 ', counterText: ''),
                    validator: (v) => RegExp(r'^\d{10}$').hasMatch(v ?? '') ? null : 'Enter a 10-digit mobile number',
                  ),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _email,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(labelText: 'Email (you will sign in with it)'),
                    validator: (v) => RegExp(r'^\S+@\S+\.\S+$').hasMatch(v?.trim() ?? '') ? null : 'Enter a valid email',
                  ),
                  const SizedBox(height: 14),
                  TextFormField(controller: _area, decoration: const InputDecoration(labelText: 'Area / city')),
                  const SizedBox(height: 14),
                  TextFormField(
                    controller: _message,
                    maxLines: 3,
                    maxLength: 1000,
                    decoration: const InputDecoration(labelText: 'What do you sell? (optional)'),
                  ),
                  const SizedBox(height: 10),
                  FilledButton(
                    onPressed: _busy ? null : _submit,
                    child: _busy
                        ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                        : const Text('Send application'),
                  ),
                ],
              ),
            ),
    );
  }
}
