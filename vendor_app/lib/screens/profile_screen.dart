import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'login_screen.dart';
import 'reviews_screen.dart';

/// Shop details (editable) and sign out.
class ProfileTab extends StatefulWidget {
  final Vendor vendor;
  final int unreadMessages;
  final VoidCallback onSupport;
  final ValueChanged<Vendor> onSaved;
  const ProfileTab({super.key, required this.vendor, required this.unreadMessages, required this.onSupport, required this.onSaved});
  @override
  State<ProfileTab> createState() => _ProfileTabState();
}

class _ProfileTabState extends State<ProfileTab> {
  final _form = GlobalKey<FormState>();
  late final _shop = TextEditingController(text: widget.vendor.shopName);
  late final _name = TextEditingController(text: widget.vendor.name);
  late final _phone = TextEditingController(text: widget.vendor.phone);
  late final _area = TextEditingController(text: widget.vendor.area);
  bool _saving = false;

  @override
  void dispose() {
    for (final c in [_shop, _name, _phone, _area]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _saving = true);
    try {
      final v = await Api.instance.updateMe({
        'shopName': _shop.text.trim(),
        'name': _name.text.trim(),
        'phone': _phone.text.trim(),
        'area': _area.text.trim(),
      });
      widget.onSaved(v);
      if (mounted) showInfo(context, 'Profile saved');
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _signOut() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign out?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Sign out')),
        ],
      ),
    );
    if (ok != true) return;
    await Api.instance.signOut();
    if (mounted) Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const LoginScreen()), (_) => false);
  }

  /// Account deletion request: an email to Click Mart 24 (see clickmart24.com/delete-account#vendor).
  Future<void> _deleteAccount() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete vendor account?'),
        content: const Text(
          'Click Mart 24 will delete your vendor account, sign-in, contact details and products within 7 days. '
          'This opens an email to send us the request.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Continue', style: TextStyle(color: Brand.red))),
        ],
      ),
    );
    if (ok != true) return;
    final v = widget.vendor;
    final mail = Uri(
      scheme: 'mailto',
      path: 'ritiksingh4989@gmail.com',
      query: 'subject=${Uri.encodeComponent('Delete my Click Mart 24 vendor account')}'
          '&body=${Uri.encodeComponent('Please delete my vendor account.\n\nShop: ${v.shopName}\nEmail: ${v.email}\nVendor ID: ${v.id}')}',
    );
    final opened = await launchUrl(mail).catchError((_) => false);
    if (!opened) {
      await launchUrl(Uri.parse('https://www.clickmart24.com/delete-account#vendor'), mode: LaunchMode.externalApplication).catchError((_) => false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Profile')),
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Row(
              children: [
                CircleAvatar(
                  radius: 30,
                  backgroundColor: Brand.peach,
                  child: Text(
                    (widget.vendor.shopName.isEmpty ? widget.vendor.name : widget.vendor.shopName).characters.first.toUpperCase(),
                    style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: Brand.brownMid),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(widget.vendor.email, style: const TextStyle(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 4),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                        decoration: BoxDecoration(color: Brand.greenLight, borderRadius: BorderRadius.circular(20)),
                        child: const Text('Approved vendor', style: TextStyle(color: Brand.green, fontWeight: FontWeight.w700, fontSize: 12)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            Card(
              clipBehavior: Clip.antiAlias,
              child: Column(
                children: [
                  ListTile(
                    onTap: widget.onSupport,
                    leading: const Icon(Icons.forum_outlined, color: Brand.orangeDark),
                    title: const Text('Support chat', style: TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: const Text('Write to Click Mart 24'),
                    trailing: widget.unreadMessages > 0 ? Badge(label: Text('${widget.unreadMessages}')) : const Icon(Icons.chevron_right, color: Brand.muted),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ReviewsScreen())),
                    leading: const Icon(Icons.star_outline, color: Brand.orangeDark),
                    title: const Text('Reviews', style: TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: const Text('What customers say about your products'),
                    trailing: const Icon(Icons.chevron_right, color: Brand.muted),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            TextFormField(
              controller: _shop,
              textCapitalization: TextCapitalization.words,
              decoration: const InputDecoration(labelText: 'Shop / business name'),
              validator: (v) => (v?.trim().length ?? 0) < 2 ? 'Enter your shop name' : null,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _name,
              textCapitalization: TextCapitalization.words,
              decoration: const InputDecoration(labelText: 'Your name'),
              validator: (v) => (v?.trim().length ?? 0) < 2 ? 'Enter your name' : null,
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
            TextFormField(controller: _area, decoration: const InputDecoration(labelText: 'Area / city')),
            const SizedBox(height: 8),
            const Text('To change your login email, contact Click Mart 24.', style: TextStyle(color: Brand.muted, fontSize: 12)),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _saving ? null : _save,
              child: _saving
                  ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                  : const Text('Save'),
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(onPressed: _signOut, icon: const Icon(Icons.logout), label: const Text('Sign out')),
            const SizedBox(height: 8),
            TextButton.icon(
              onPressed: _deleteAccount,
              style: TextButton.styleFrom(foregroundColor: Brand.red),
              icon: const Icon(Icons.delete_outline),
              label: const Text('Delete vendor account'),
            ),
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
