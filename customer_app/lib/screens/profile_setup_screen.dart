import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/extras.dart' show niceDay;
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import 'main_shell.dart';

/// C4 Profile setup (first login) and Edit profile (from the Profile tab).
class ProfileSetupScreen extends StatefulWidget {
  final bool editing;
  const ProfileSetupScreen({super.key, this.editing = false});

  @override
  State<ProfileSetupScreen> createState() => _ProfileSetupScreenState();
}

class _ProfileSetupScreenState extends State<ProfileSetupScreen> {
  late final AppState _app = context.read<AppState>();
  late final _name = TextEditingController(text: _app.name);
  late final _email = TextEditingController(text: _app.email);
  bool _saving = false;
  String? _birthDate; // chosen now; saved with the profile

  Future<void> _pickBirthDate() async {
    final now = DateTime.now();
    final d = await showDatePicker(
      context: context,
      initialDate: DateTime.tryParse(_birthDate ?? '') ?? DateTime(now.year - 20, now.month, now.day),
      firstDate: DateTime(1900),
      lastDate: now.subtract(const Duration(days: 1)),
      helpText: 'Your birth date',
    );
    if (d != null) setState(() => _birthDate = d.toIso8601String().substring(0, 10));
  }

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_saving) return;
    final email = _email.text.trim();
    if (email.isNotEmpty && !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(email)) {
      showError(context, 'Enter a valid email address');
      return;
    }
    setState(() => _saving = true);
    try {
      await _app.saveProfile(newName: _name.text, newEmail: email, newBirthDate: _birthDate);
    } catch (e) {
      if (mounted) {
        setState(() => _saving = false);
        showError(context, e);
      }
      return;
    }
    if (!mounted) return;
    if (widget.editing) {
      Navigator.pop(context);
      showToast(context, 'Profile updated');
    } else {
      Navigator.pushAndRemoveUntil(context, MaterialPageRoute(builder: (_) => const MainShell()), (_) => false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final phone = _app.phone ?? '';
    final initial = _name.text.trim().isEmpty ? '?' : _name.text.trim()[0].toUpperCase();
    final form = Column(
      children: [
        Text(
          widget.editing ? 'Edit Profile' : 'Set Up Your Profile',
          style: const TextStyle(fontSize: 27, fontWeight: FontWeight.w800, color: Brand.brownDark),
        ),
        const SizedBox(height: 6),
        Text(
          widget.editing ? 'Update your name and email' : 'Just a few details to get you started on Click Mart 24',
          textAlign: TextAlign.center,
          style: const TextStyle(color: Brand.muted),
        ),
        const SizedBox(height: 18),
        Container(
          width: 110,
          height: 110,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: Brand.creamDeep,
            border: Border.all(color: Colors.white, width: 5),
            boxShadow: [BoxShadow(color: Brand.orange.withValues(alpha: 0.2), blurRadius: 14)],
          ),
          child: Text(
            initial,
            style: const TextStyle(fontSize: 46, fontWeight: FontWeight.w800, color: Brand.brownMid),
          ),
        ),
        const SizedBox(height: 20),
        _Field(icon: Icons.person_outline, label: 'Full Name', required: true, controller: _name, onChanged: () => setState(() {})),
        const SizedBox(height: 12),
        _Field(icon: Icons.mail_outline, label: 'Email Address (Optional)', controller: _email, keyboard: TextInputType.emailAddress),
        if (widget.editing) ...[
          const SizedBox(height: 12),
          _BirthDate(saved: _app.birthDate, picked: _birthDate, onTap: _pickBirthDate),
        ],
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.fromLTRB(16, 12, 10, 12),
          decoration: BoxDecoration(
            color: const Color(0xFFF1F8EC),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFD4E7C5)),
          ),
          child: Row(
            children: [
              const Icon(Icons.phone_outlined, color: Brand.brownMid),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Mobile Number', style: TextStyle(fontSize: 12.5, color: Brand.muted)),
                    Text('+91 $phone', style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                  ],
                ),
              ),
              const Pill(text: 'Verified', icon: Icons.check_circle, bg: Brand.greenLight, fg: Brand.green, fontSize: 13),
            ],
          ),
        ),
        const SizedBox(height: 22),
        GradientButton(label: 'Save Profile', icon: Icons.how_to_reg_outlined, onPressed: _name.text.trim().length >= 2 ? _save : null, loading: _saving),
      ],
    );

    if (!widget.editing) return AuthScaffold(card: form);

    // Edit Profile: same look as the other inner pages; the header stays put and only the form can scroll.
    return Scaffold(
      body: Column(
        children: [
          const BrandHeader(showCart: false),
          Expanded(
            child: SingleChildScrollView(
              physics: const ClampingScrollPhysics(),
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: const EdgeInsets.fromLTRB(16, 18, 16, 24),
              child: FadeSlideIn(
                child: Card(
                  child: Padding(padding: const EdgeInsets.fromLTRB(18, 22, 18, 20), child: form),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Birth date: can be set once, then it only shows.
class _BirthDate extends StatelessWidget {
  final String? saved;
  final String? picked;
  final VoidCallback onTap;
  const _BirthDate({required this.saved, required this.picked, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final date = saved ?? picked;
    return InkWell(
      onTap: saved == null ? onTap : null,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: Brand.border),
        ),
        child: Row(
          children: [
            const Icon(Icons.cake_outlined, color: Brand.brownMid),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    saved == null ? "Birth Date (Optional, can't be changed later)" : 'Birth Date',
                    style: const TextStyle(fontSize: 12.5, color: Brand.muted),
                  ),
                  Text(
                    date == null ? 'Choose a date' : niceDay(date),
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700, color: date == null ? Brand.muted : Brand.text),
                  ),
                ],
              ),
            ),
            if (saved == null) const Icon(Icons.edit_calendar_outlined, color: Brand.brownMid),
          ],
        ),
      ),
    );
  }
}

class _Field extends StatelessWidget {
  final IconData icon;
  final String label;
  final bool required;
  final TextEditingController controller;
  final TextInputType? keyboard;
  final VoidCallback? onChanged;
  const _Field({required this.icon, required this.label, required this.controller, this.required = false, this.keyboard, this.onChanged});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Brand.border),
      ),
      child: Row(
        children: [
          Icon(icon, color: Brand.brownMid),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(text: label),
                      if (required)
                        const TextSpan(
                          text: ' *',
                          style: TextStyle(color: Brand.red),
                        ),
                    ],
                  ),
                  style: const TextStyle(fontSize: 12.5, color: Brand.muted),
                ),
                TextField(
                  controller: controller,
                  keyboardType: keyboard,
                  textCapitalization: keyboard == null ? TextCapitalization.words : TextCapitalization.none,
                  onChanged: (_) => onChanged?.call(),
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                  decoration: const InputDecoration(
                    filled: false,
                    isCollapsed: true,
                    contentPadding: EdgeInsets.only(top: 4),
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
