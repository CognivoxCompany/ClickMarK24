import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../widgets/common.dart';
import 'home_screen.dart';
import 'login_screen.dart';
import 'support_screen.dart';

/// Signed in, but the account is not approved (yet).
class PendingScreen extends StatefulWidget {
  final Vendor vendor;
  const PendingScreen({super.key, required this.vendor});
  @override
  State<PendingScreen> createState() => _PendingScreenState();
}

class _PendingScreenState extends State<PendingScreen> {
  bool _busy = false;

  Future<void> _check() async {
    setState(() => _busy = true);
    try {
      final me = await Api.instance.me();
      if (!mounted) return;
      if (me.approved) {
        Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => HomeScreen(vendor: me)), (_) => false);
      } else {
        showInfo(context, 'Still waiting for approval');
      }
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _signOut() async {
    await Api.instance.signOut();
    if (mounted) Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const LoginScreen()), (_) => false);
  }

  @override
  Widget build(BuildContext context) {
    final rejected = widget.vendor.approval == 'rejected';
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.vendor.shopName.isEmpty ? 'Click Mart 24 Vendor' : widget.vendor.shopName),
        actions: [
          IconButton(
            onPressed: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const SupportScreen())),
            icon: const Icon(Icons.forum_outlined),
            tooltip: 'Support chat',
          ),
          IconButton(onPressed: _signOut, icon: const Icon(Icons.logout), tooltip: 'Sign out'),
        ],
      ),
      body: MessageView(
        icon: rejected ? Icons.block : Icons.hourglass_top,
        title: rejected ? 'Application not approved' : 'Waiting for approval',
        text: rejected
            ? 'Click Mart 24 did not approve this vendor account. Contact Click Mart 24 if you think this is a mistake.'
            : 'Click Mart 24 is reviewing your account. You can add products once it is approved.',
        buttonLabel: _busy ? 'Checking…' : 'Check again',
        onButton: _busy ? null : _check,
      ),
    );
  }
}
