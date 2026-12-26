import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'address_form_screen.dart' show IconField, compactInput;

const investmentRanges = ['Under ₹5 Lakh', '₹5 Lakh – ₹10 Lakh', '₹10 Lakh – ₹20 Lakh', 'Above ₹20 Lakh'];

/// C16 Franchise Enquiry Form.
class FranchiseScreen extends StatefulWidget {
  const FranchiseScreen({super.key});

  @override
  State<FranchiseScreen> createState() => _FranchiseScreenState();
}

class _FranchiseScreenState extends State<FranchiseScreen> {
  final _form = GlobalKey<FormState>();
  late final AppState _app = context.read<AppState>();
  late final _name = TextEditingController(text: _app.name);
  late final _phone = TextEditingController(text: _app.phone);
  late final _email = TextEditingController(text: _app.email);
  late final _city = TextEditingController(text: _app.selectedAddress?.city);
  late final _address = TextEditingController(text: _app.selectedAddress?.full);
  final _message = TextEditingController();
  String? _investment;
  bool _sending = false;

  @override
  void dispose() {
    for (final c in [_name, _phone, _email, _city, _address, _message]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() => _sending = true);
    try {
      final ref = await _app.submitFranchiseEnquiry(
        name: _name.text.trim(),
        phone: _phone.text.trim(),
        email: _email.text.trim(),
        city: _city.text.trim(),
        address: _address.text.trim(),
        investment: _investment ?? '',
        message: _message.text.trim(),
      );
      if (!mounted) return;
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder: (_) => FranchiseSuccessScreen(refId: ref, name: _name.text.trim(), city: _city.text.trim()),
        ),
      );
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  String? _required(String? v, String msg) => (v ?? '').trim().isEmpty ? msg : null;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.only(bottom: 28),
          children: [
            const BrandHeader(showCart: false),
            const Padding(padding: EdgeInsets.fromLTRB(10, 12, 10, 0), child: _Banner()),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 60,
                    height: 60,
                    decoration: BoxDecoration(color: Brand.peach, borderRadius: BorderRadius.circular(16)),
                    child: const Icon(Icons.storefront_outlined, color: Brand.brownMid, size: 32),
                  ),
                  const SizedBox(width: 12),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Franchise Enquiry Form',
                          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: Brand.brownDark),
                        ),
                        Text('Fill in your details and our team will get in touch with you soon.', style: TextStyle(color: Brand.muted)),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 4, 16, 0),
              child: Column(
                children: [
                  IconField(
                    icon: Icons.person_outline,
                    label: 'Full Name',
                    required: true,
                    child: TextFormField(
                      controller: _name,
                      textCapitalization: TextCapitalization.words,
                      decoration: compactInput(),
                      validator: (v) => (v ?? '').trim().length < 2 ? 'Enter your name' : null,
                    ),
                  ),
                  IconField(
                    icon: Icons.phone_outlined,
                    label: 'Mobile Number',
                    required: true,
                    child: TextFormField(
                      controller: _phone,
                      keyboardType: TextInputType.phone,
                      inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(10)],
                      decoration: compactInput(prefix: '+91 '),
                      validator: (v) => RegExp(r'^\d{10}$').hasMatch(v ?? '') ? null : 'Enter a valid 10-digit number',
                    ),
                  ),
                  IconField(
                    icon: Icons.mail_outline,
                    label: 'Email Address',
                    labelSuffix: '(Optional)',
                    child: TextFormField(
                      controller: _email,
                      keyboardType: TextInputType.emailAddress,
                      decoration: compactInput(),
                      validator: (v) {
                        final t = (v ?? '').trim();
                        return t.isEmpty || RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(t) ? null : 'Enter a valid email';
                      },
                    ),
                  ),
                  IconField(
                    icon: Icons.location_on_outlined,
                    label: 'City / Location',
                    required: true,
                    child: TextFormField(
                      controller: _city,
                      textCapitalization: TextCapitalization.words,
                      decoration: compactInput(hint: 'City where you want the outlet'),
                      validator: (v) => _required(v, 'Enter the city'),
                    ),
                  ),
                  IconField(
                    icon: Icons.home_outlined,
                    label: 'Full Address',
                    required: true,
                    child: TextFormField(
                      controller: _address,
                      maxLines: 2,
                      minLines: 2,
                      textCapitalization: TextCapitalization.words,
                      decoration: compactInput(),
                      validator: (v) => _required(v, 'Enter your address'),
                    ),
                  ),
                  IconField(
                    icon: Icons.savings_outlined,
                    label: 'Investment Capacity',
                    labelSuffix: '(Optional)',
                    child: DropdownButtonFormField<String>(
                      initialValue: _investment,
                      isExpanded: true,
                      decoration: compactInput(hint: 'Select a range'),
                      items: [for (final r in investmentRanges) DropdownMenuItem(value: r, child: Text(r))],
                      onChanged: (v) => setState(() => _investment = v),
                    ),
                  ),
                  IconField(
                    icon: Icons.edit_note,
                    label: 'Message / Additional Details',
                    child: TextFormField(
                      controller: _message,
                      maxLines: 3,
                      minLines: 2,
                      maxLength: 500,
                      decoration: compactInput(hint: 'I am interested in opening a Click Mart 24 outlet in my city...')
                          .copyWith(counterText: ''),
                    ),
                  ),
                ],
              ),
            ),
            const Padding(
              padding: EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: TrustStrip(
                items: [
                  (Icons.handshake_outlined, 'Trusted\nBrand'),
                  (Icons.trending_up, 'Growing\nMarket'),
                  (Icons.support_agent, 'End-to-End\nSupport'),
                  (Icons.storefront_outlined, 'Quick\nSetup'),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
              child: GradientButton(label: 'Submit Enquiry', icon: Icons.send_rounded, height: 58, loading: _sending, onPressed: _submit),
            ),
          ],
        ),
      ),
    );
  }
}

class _Banner extends StatelessWidget {
  const _Banner();

  static const _perks = [
    (Icons.bar_chart, 'Low\nInvestment'),
    (Icons.headset_mic_outlined, 'Business\nSupport'),
    (Icons.campaign_outlined, 'Brand\nMarketing'),
    (Icons.inventory_2_outlined, 'Quality\nSupply'),
  ];

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(22),
      child: SizedBox(
        height: 210,
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset('assets/franchise.jpg', fit: BoxFit.cover, alignment: Alignment.centerRight),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(colors: [Color(0xF53C1908), Color(0xE03C1908), Color(0x203C1908)], stops: [0, 0.55, 1]),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 16, 12, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Become a',
                    style: TextStyle(color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800, height: 1.05),
                  ),
                  const Shimmer(
                    child: Text(
                      'Franchise Partner',
                      style: TextStyle(color: Brand.amber, fontSize: 27, fontWeight: FontWeight.w900, height: 1.1),
                    ),
                  ),
                  const SizedBox(height: 6),
                  const SizedBox(
                    width: 240,
                    child: Text(
                      'Start your own Click Mart 24 outlet in your city and grow with a trusted brand.',
                      style: TextStyle(color: Colors.white, fontSize: 13),
                    ),
                  ),
                  const Spacer(),
                  Row(
                    children: [
                      for (final (icon, label) in _perks)
                        Padding(
                          padding: const EdgeInsets.only(right: 14),
                          child: Column(
                            children: [
                              Icon(icon, color: Brand.amber, size: 26),
                              Text(
                                label,
                                textAlign: TextAlign.center,
                                style: const TextStyle(color: Colors.white, fontSize: 11, height: 1.15),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// C17 Franchise Enquiry Submitted Successfully.
class FranchiseSuccessScreen extends StatelessWidget {
  final String refId;
  final String name;
  final String city;
  const FranchiseSuccessScreen({super.key, required this.refId, required this.name, required this.city});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          Stack(
            clipBehavior: Clip.none,
            alignment: Alignment.bottomCenter,
            children: [
              Column(
                children: [
                  SizedBox(
                    height: 300,
                    width: double.infinity,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        Image.asset('assets/franchise.jpg', fit: BoxFit.cover),
                        const DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.topCenter,
                              end: Alignment.bottomCenter,
                              colors: [Color(0x00FBF3EC), Color(0x00FBF3EC), Brand.cream],
                              stops: [0, 0.7, 1],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 50),
                ],
              ),
              const Positioned(top: 0, left: 0, right: 0, child: BrandHeader(showCart: false)),
              TweenAnimationBuilder<double>(
                tween: Tween(begin: 0.4, end: 1),
                duration: const Duration(milliseconds: 700),
                curve: Curves.elasticOut,
                builder: (_, s, child) => Transform.scale(scale: s, child: child),
                child: Container(
                  width: 100,
                  height: 100,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Brand.green,
                    border: Border.all(color: Colors.white, width: 5),
                    boxShadow: [BoxShadow(color: Brand.green.withValues(alpha: 0.4), blurRadius: 20)],
                  ),
                  child: const Icon(Icons.check_rounded, color: Colors.white, size: 64),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          const FadeSlideIn(
            delay: Duration(milliseconds: 300),
            child: Text(
              'Franchise Enquiry',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900, color: Brand.brownDark),
            ),
          ),
          const Center(
            child: TypewriterText(
              'Submitted Successfully!',
              delay: Duration(milliseconds: 700),
              style: TextStyle(fontSize: 28, fontWeight: FontWeight.w900, color: Brand.green),
            ),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 32, vertical: 6),
            child: Text(
              'Thank you for your interest in becoming a Click Mart 24 Franchise Partner.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 15),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
            child: Card(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                child: Column(
                  children: [
                    _InfoRow(
                      icon: Icons.description_outlined,
                      label: 'Enquiry Reference ID',
                      value: CopyPill(value: refId),
                    ),
                    const Divider(height: 1, color: Brand.border),
                    _InfoRow(icon: Icons.person_outline, label: 'Applicant Name', value: _bold(name)),
                    const Divider(height: 1, color: Brand.border),
                    _InfoRow(icon: Icons.location_on_outlined, label: 'Selected City', value: _bold(city)),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFEFF8EC),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: const Color(0xFFD4E7C5)),
              ),
              child: const Row(
                children: [
                  CircleAvatar(
                    radius: 32,
                    backgroundColor: Color(0xFFD7F0D9),
                    child: Icon(Icons.support_agent, size: 38, color: Brand.green),
                  ),
                  SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Our team will contact you soon!',
                          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: Brand.green),
                        ),
                        SizedBox(height: 2),
                        Text('You will receive a call or message from our franchise team within 1–2 business days.'),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
            child: GradientButton(
              label: 'Back to Home',
              icon: Icons.home_outlined,
              height: 58,
              onPressed: () => openTab(context, AppTab.home),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
            child: OutlinedButton.icon(
              onPressed: () => openTab(context, AppTab.profile),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size.fromHeight(56),
                foregroundColor: Brand.brownDark,
                side: const BorderSide(color: Brand.brownDark),
                textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              icon: const Icon(Icons.person_outline),
              label: const Text('Go to Profile'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _bold(String t) => Text(
    t,
    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Brand.brownDark),
  );
}

class _InfoRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final Widget value;
  const _InfoRow({required this.icon, required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Row(
        children: [
          CircleAvatar(
            radius: 22,
            backgroundColor: const Color(0xFFFCE9D6),
            child: Icon(icon, color: Brand.brownMid),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(label, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
          ),
          value,
        ],
      ),
    );
  }
}
