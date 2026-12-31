import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/api.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'addresses_screen.dart';
import 'coupons_screen.dart';
import 'favourites_screen.dart';
import 'franchise_screen.dart';
import 'login_screen.dart';
import 'profile_setup_screen.dart';
import 'support_chat_screen.dart';

/// C15 My Profile (a tab in the main shell).
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final initial = app.name.isEmpty ? '?' : app.name[0].toUpperCase();
    void push(Widget page) => Navigator.push(context, MaterialPageRoute(builder: (_) => page));

    return ListView(
      padding: EdgeInsets.zero,
      children: [
        // Brown header with shopping picture on the right.
        ClipRRect(
          borderRadius: const BorderRadius.vertical(bottom: Radius.circular(26)),
          child: Stack(
            children: [
              Positioned.fill(child: Container(color: Brand.brown)),
              Positioned(
                right: 0,
                top: 0,
                bottom: 0,
                width: 190,
                child: ShaderMask(
                  shaderCallback: (r) => const LinearGradient(colors: [Colors.transparent, Colors.black], stops: [0, 0.6]).createShader(r),
                  blendMode: BlendMode.dstIn,
                  child: Image.asset('assets/shopping.jpg', fit: BoxFit.cover, opacity: const AlwaysStoppedAnimation(0.4)),
                ),
              ),
              Column(
                children: [
                  BrandHeader(
                    color: Colors.transparent,
                    showBack: false,
                    showCart: false,
                    trailing: IconButton(
                      icon: Badge(
                        isLabelVisible: app.activeOrders.isNotEmpty,
                        smallSize: 10,
                        backgroundColor: Brand.red,
                        child: const Icon(Icons.notifications_none_rounded, color: Colors.white, size: 30),
                      ),
                      onPressed: () => app.setTab(AppTab.orders.index),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(18, 0, 16, 20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'My Profile',
                          style: TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(height: 14),
                        Row(
                          children: [
                            Container(
                              width: 96,
                              height: 96,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: Brand.peach,
                                shape: BoxShape.circle,
                                border: Border.all(color: Brand.orange, width: 3),
                              ),
                              child: Text(
                                initial,
                                style: const TextStyle(fontSize: 42, fontWeight: FontWeight.w900, color: Brand.brownMid),
                              ),
                            ).animatedPop(),
                            const SizedBox(width: 16),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    app.name,
                                    style: const TextStyle(color: Colors.white, fontSize: 23, fontWeight: FontWeight.w800),
                                  ),
                                  const SizedBox(height: 4),
                                  const Pill(
                                    text: 'Customer',
                                    icon: Icons.person_outline,
                                    bg: Brand.peach,
                                    fg: Brand.brownDark,
                                    fontSize: 13,
                                  ),
                                  const SizedBox(height: 6),
                                  _HeaderLine(icon: Icons.phone_outlined, text: '+91 ${app.phone ?? ''}'),
                                  if (app.email.isNotEmpty) _HeaderLine(icon: Icons.mail_outline, text: app.email),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Align(
                          alignment: Alignment.centerRight,
                          child: FilledButton.icon(
                            onPressed: () => push(const ProfileSetupScreen(editing: true)),
                            style: FilledButton.styleFrom(
                              minimumSize: const Size(0, 44),
                              backgroundColor: Brand.peach,
                              foregroundColor: Brand.orangeDark,
                              side: const BorderSide(color: Brand.orange),
                              textStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                            ),
                            icon: const Icon(Icons.edit_outlined, size: 20),
                            label: const Text('Edit Profile'),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
          child: Column(
            children: [
              _MenuTile(
                icon: Icons.inventory_2_outlined,
                title: 'My Orders',
                subtitle: 'Track, manage and view your orders',
                onTap: () => app.setTab(AppTab.orders.index),
              ),
              _MenuTile(
                icon: Icons.favorite_border_rounded,
                title: 'My Favourites',
                subtitle: app.favourites.isEmpty ? 'Save items you love' : '${app.favourites.length} saved items',
                onTap: () => push(const FavouritesScreen()),
              ),
              _MenuTile(
                icon: Icons.local_offer_outlined,
                title: 'Coupons & Rewards',
                subtitle: 'Your coupons and refer a friend',
                onTap: () => push(const CouponsScreen()),
              ),
              _MenuTile(
                icon: Icons.location_on_outlined,
                title: 'My Addresses',
                subtitle: 'Manage your delivery addresses',
                onTap: () => push(const AddressesScreen()),
              ),
              _MenuTile(
                icon: Icons.storefront_outlined,
                title: 'Become a Franchise Partner',
                subtitle: 'Start your own Click Mart 24 outlet',
                green: true,
                badge: const Pill(text: 'Join Now', icon: Icons.open_in_new, bg: Color(0xFFD7F0D9), fg: Brand.green, fontSize: 12),
                onTap: () => push(const FranchiseScreen()),
              ),
              Card(
                child: Column(
                  children: [
                    _MenuRow(
                      icon: Icons.headset_mic_outlined,
                      title: 'Help & Support',
                      subtitle: app.supportUnread > 0 ? 'The store has replied' : 'Chat with the store or call',
                      trailingText: app.supportUnread > 0 ? '${app.supportUnread} new' : null,
                      onTap: () => push(const SupportChatScreen()),
                    ),
                    _MenuRow(
                      icon: Icons.description_outlined,
                      title: 'Terms & Conditions',
                      subtitle: 'Read our terms and service conditions',
                      onTap: () => launchUrl(Uri.parse(termsUrl)),
                    ),
                    _MenuRow(
                      icon: Icons.verified_user_outlined,
                      title: 'Privacy Policy',
                      subtitle: 'Learn how we protect your data',
                      onTap: () => launchUrl(Uri.parse(privacyUrl)),
                    ),
                    _MenuRow(
                      icon: Icons.info_outline,
                      title: 'About Click Mart 24',
                      subtitle: 'Know more about our platform',
                      trailingText: 'v1.2.0',
                      last: true,
                      onTap: () => showAboutDialog(
                        context: context,
                        applicationName: 'Click Mart 24',
                        applicationVersion: '1.2.0',
                        applicationLegalese: '$brandTagline. Order online, fast delivery.',
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 22),
              OutlinedButton.icon(
                onPressed: () => _logout(context, app),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(56),
                  foregroundColor: Brand.red,
                  backgroundColor: const Color(0xFFFFF5F5),
                  side: const BorderSide(color: Brand.red),
                  textStyle: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
                ),
                icon: const Icon(Icons.logout),
                label: const Text('Logout'),
              ),
              const SizedBox(height: 8),
              TextButton.icon(
                onPressed: () => _deleteAccount(context, app),
                style: TextButton.styleFrom(foregroundColor: Brand.muted),
                icon: const Icon(Icons.delete_forever_outlined, size: 20),
                label: const Text('Delete account'),
              ),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ],
    );
  }

  Future<void> _deleteAccount(BuildContext context, AppState app) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete your account?'),
        content: const Text(
          'Your name, mobile number, email and saved addresses will be permanently deleted, and you will be signed out. '
          'Past orders are kept for the store\'s records without your details. This cannot be undone.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete', style: TextStyle(color: Brand.red, fontWeight: FontWeight.w800)),
          ),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    try {
      await app.deleteAccount();
    } catch (e) {
      if (context.mounted) showError(context, e);
      return;
    }
    if (!context.mounted) return;
    showToast(context, 'Your account has been deleted');
    Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const LoginScreen()), (_) => false);
  }

  Future<void> _logout(BuildContext context, AppState app) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Logout?'),
        content: const Text('Your cart will be cleared.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Logout', style: TextStyle(color: Brand.red)),
          ),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    await app.logout();
    if (!context.mounted) return;
    Navigator.of(context).pushAndRemoveUntil(MaterialPageRoute(builder: (_) => const LoginScreen()), (_) => false);
  }
}

class _HeaderLine extends StatelessWidget {
  final IconData icon;
  final String text;
  const _HeaderLine({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      children: [
        Icon(icon, color: Colors.white, size: 18),
        const SizedBox(width: 8),
        Flexible(
          child: Text(
            text,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(color: Colors.white, fontSize: 15),
          ),
        ),
      ],
    ),
  );
}

class _IconBubble extends StatelessWidget {
  final IconData icon;
  final bool green;
  const _IconBubble(this.icon, {this.green = false});

  @override
  Widget build(BuildContext context) => Container(
    width: 52,
    height: 52,
    decoration: BoxDecoration(color: green ? const Color(0xFFD7F0D9) : const Color(0xFFFCE9D6), shape: BoxShape.circle),
    child: Icon(icon, color: green ? Brand.green : Brand.brownMid, size: 26),
  );
}

/// Standalone tile (My Orders, My Addresses, Franchise).
class _MenuTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final bool green;
  final Widget? badge;
  const _MenuTile({required this.icon, required this.title, required this.subtitle, required this.onTap, this.green = false, this.badge});

  @override
  Widget build(BuildContext context) => FadeSlideIn(offset: const Offset(0.15, 0), child: _body(context));

  Widget _body(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: green ? const Color(0xFFEFF8EC) : const Color(0xFFFFF6EE),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: green ? const Color(0xFFD4E7C5) : Brand.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                _IconBubble(icon, green: green),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                      Text(subtitle, style: const TextStyle(color: Brand.muted, fontSize: 13.5)),
                    ],
                  ),
                ),
                if (badge != null) ...[badge!, const SizedBox(width: 4)],
                const Icon(Icons.chevron_right, size: 28),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Row inside the grouped card (Help, Terms, Privacy, About).
class _MenuRow extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final String? trailingText;
  final bool last;
  const _MenuRow({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.trailingText,
    this.last = false,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          border: last ? null : const Border(bottom: BorderSide(color: Color(0xFFF3E8DC))),
        ),
        child: Row(
          children: [
            _IconBubble(icon),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                  Text(subtitle, style: const TextStyle(color: Brand.muted, fontSize: 13.5)),
                ],
              ),
            ),
            if (trailingText != null) Text(trailingText!, style: const TextStyle(color: Brand.muted)),
            const Icon(Icons.chevron_right, size: 28),
          ],
        ),
      ),
    );
  }
}

extension on Widget {
  Widget animatedPop() => FadeSlideIn(scale: true, offset: Offset.zero, duration: const Duration(milliseconds: 600), child: this);
}
