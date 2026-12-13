import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/location.dart';
import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// All Indian states and union territories.
const indianStates = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', //
  'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
  'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
  'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
  'West Bengal',
];

/// Matches a state name from the geocoder ("NCT of Delhi", "bihar") to the list above.
String? matchState(String raw) {
  final r = raw.toLowerCase().replaceAll('&', 'and').trim();
  if (r.isEmpty) return null;
  for (final s in indianStates) {
    final l = s.toLowerCase();
    if (r == l || r.contains(l) || l.contains(r)) return s;
  }
  return null;
}

/// C11 Add New Address / Edit Address.
class AddressFormScreen extends StatefulWidget {
  final int? editIndex;
  const AddressFormScreen({super.key, this.editIndex});

  @override
  State<AddressFormScreen> createState() => _AddressFormScreenState();
}

class _AddressFormScreenState extends State<AddressFormScreen> {
  final _form = GlobalKey<FormState>();
  late final AppState _app = context.read<AppState>();
  late final Address? _old = widget.editIndex == null ? null : _app.addresses[widget.editIndex!];
  bool get _editing => _old != null;

  late String _label = _old?.label ?? (_app.addresses.any((a) => a.label == 'Home') ? 'Office' : 'Home');
  late final _name = TextEditingController(text: _old?.name ?? _app.name);
  late final _phone = TextEditingController(text: _old?.phone ?? _app.phone);
  late final _house = TextEditingController(text: _old?.house);
  late final _area = TextEditingController(text: _old?.area);
  late final _city = TextEditingController(text: _old?.city);
  late final _pin = TextEditingController(text: _old?.pincode);
  late String? _state = _old?.state;
  late bool _makeDefault = _editing ? widget.editIndex == _app.defaultAddress : _app.addresses.isEmpty;
  late double? _lat = _old?.lat;
  late double? _lng = _old?.lng;
  bool _locating = false;
  bool _saving = false;

  Future<void> _useCurrentLocation() async {
    FocusScope.of(context).unfocus();
    setState(() => _locating = true);
    try {
      final d = await detectCurrentAddress();
      if (!mounted) return;
      setState(() {
        _lat = d.lat;
        _lng = d.lng;
        if (d.area.isNotEmpty) _area.text = d.area;
        if (d.city.isNotEmpty) _city.text = d.city;
        if (d.pincode.isNotEmpty) _pin.text = d.pincode;
        _state = matchState(d.state) ?? _state;
      });
      showToast(
        context,
        d.area.isEmpty && d.city.isEmpty
            ? 'Location saved. Please type the address.'
            : 'Address filled from your location. Add your house no.',
      );
    } on LocationProblem catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(e.message),
            backgroundColor: Brand.red,
            action: e.openSettings
                ? SnackBarAction(label: 'Settings', textColor: Colors.white, onPressed: () => openLocationSettingsFor(e))
                : null,
          ),
        );
    } catch (_) {
      if (mounted) showError(context, 'Could not get your location. Please try again or type the address.');
    } finally {
      if (mounted) setState(() => _locating = false);
    }
  }

  @override
  void dispose() {
    for (final c in [_name, _phone, _house, _area, _city, _pin]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (_saving || !_form.currentState!.validate()) return;
    final a = Address(
      label: _label,
      name: _name.text.trim(),
      phone: _phone.text.trim(),
      house: _house.text.trim(),
      area: _area.text.trim(),
      city: _city.text.trim(),
      state: _state!,
      pincode: _pin.text.trim(),
      lat: _lat,
      lng: _lng,
    );
    setState(() => _saving = true);
    try {
      if (_editing) {
        await _app.updateAddress(widget.editIndex!, a, makeDefault: _makeDefault);
      } else {
        await _app.addAddress(a, makeDefault: _makeDefault);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _saving = false);
        showError(context, e);
      }
      return;
    }
    if (!mounted) return;
    Navigator.pop(context);
    showToast(context, _editing ? 'Address updated' : 'Address saved');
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
            PageHeading(
              icon: _editing ? Icons.edit_outlined : Icons.add,
              title: _editing ? 'Edit Address' : 'Add New Address',
              subtitle: _editing ? 'Update your delivery address' : 'Add a new delivery address',
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 10),
              child: _LocationButton(loading: _locating, detected: _lat != null, onTap: _useCurrentLocation),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(12, 14, 14, 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      IconField(
                        icon: Icons.person_outline,
                        label: 'Full Name',
                        required: true,
                        child: TextFormField(
                          controller: _name,
                          textCapitalization: TextCapitalization.words,
                          decoration: compactInput(),
                          validator: (v) => _required(v, 'Enter the receiver name'),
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
                        icon: Icons.home_outlined,
                        label: 'House / Flat / Building No.',
                        required: true,
                        child: TextFormField(
                          controller: _house,
                          textCapitalization: TextCapitalization.words,
                          decoration: compactInput(hint: 'e.g. H.No. 123, Shastri Nagar'),
                          validator: (v) => _required(v, 'Enter house / flat no.'),
                        ),
                      ),
                      IconField(
                        icon: Icons.location_on_outlined,
                        label: 'Street / Area / Landmark',
                        required: true,
                        child: TextFormField(
                          controller: _area,
                          textCapitalization: TextCapitalization.words,
                          decoration: compactInput(hint: 'e.g. Near SBI Bank'),
                          validator: (v) => _required(v, 'Enter street or area'),
                        ),
                      ),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 3,
                            child: IconField(
                              icon: Icons.location_city_outlined,
                              label: 'City',
                              required: true,
                              child: TextFormField(
                                controller: _city,
                                textCapitalization: TextCapitalization.words,
                                decoration: compactInput(),
                                validator: (v) => _required(v, 'Enter city'),
                              ),
                            ),
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            flex: 2,
                            child: IconField(
                              label: 'PIN Code',
                              required: true,
                              child: TextFormField(
                                controller: _pin,
                                keyboardType: TextInputType.number,
                                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                                decoration: compactInput(),
                                validator: (v) => RegExp(r'^\d{6}$').hasMatch(v ?? '') ? null : '6 digits',
                              ),
                            ),
                          ),
                        ],
                      ),
                      IconField(
                        icon: Icons.map_outlined,
                        label: 'State',
                        required: true,
                        child: DropdownButtonFormField<String>(
                          initialValue: _state,
                          isExpanded: true,
                          decoration: compactInput(hint: 'Select state'),
                          items: [for (final s in indianStates) DropdownMenuItem(value: s, child: Text(s))],
                          onChanged: (v) => setState(() => _state = v),
                          validator: (v) => v == null ? 'Select state' : null,
                        ),
                      ),
                      const Divider(height: 24, color: Brand.border),
                      const Text.rich(
                        TextSpan(
                          children: [
                            TextSpan(text: 'Address Type'),
                            TextSpan(
                              text: ' *',
                              style: TextStyle(color: Brand.red),
                            ),
                          ],
                        ),
                        style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 10),
                      Row(
                        children: [
                          for (final (l, icon) in [
                            ('Home', Icons.home_outlined),
                            ('Office', Icons.apartment_outlined),
                            ('Other', Icons.location_on_outlined),
                          ])
                            Expanded(
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 4),
                                child: _TypeTile(label: l, icon: icon, selected: _label == l, onTap: () => setState(() => _label = l)),
                              ),
                            ),
                        ],
                      ),
                      const Divider(height: 28, color: Brand.border),
                      SwitchListTile(
                        value: _makeDefault,
                        onChanged: (v) => setState(() => _makeDefault = v),
                        contentPadding: const EdgeInsets.only(left: 4),
                        activeThumbColor: Colors.white,
                        activeTrackColor: Brand.orange,
                        title: const Text('Set as Default Address', style: TextStyle(fontWeight: FontWeight.w800)),
                        subtitle: const Text('Use this address as your primary delivery address', style: TextStyle(fontSize: 12.5)),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
              child: GradientButton(
                label: _editing ? 'Update Address' : 'Save Address',
                icon: _editing ? Icons.check_circle_outline : Icons.save_outlined,
                onPressed: _save,
                loading: _saving,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TypeTile extends StatelessWidget {
  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;
  const _TypeTile({required this.label, required this.icon, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Container(
            height: 76,
            width: double.infinity,
            decoration: BoxDecoration(
              color: selected ? Brand.peach : Colors.white,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: selected ? Brand.orange : Brand.border, width: selected ? 1.5 : 1),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, color: selected ? Brand.orangeDark : Brand.brown, size: 28),
                const SizedBox(height: 4),
                Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
              ],
            ),
          ),
          if (selected) const Positioned(right: 6, top: 6, child: Icon(Icons.check_circle, color: Brand.orange, size: 20)),
        ],
      ),
    );
  }
}

/// Label above a field, with a round icon on the left (Address and Franchise forms).
class IconField extends StatelessWidget {
  final IconData? icon;
  final String label;
  final String? labelSuffix;
  final bool required;
  final Widget child;
  const IconField({super.key, this.icon, required this.label, required this.child, this.required = false, this.labelSuffix});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (icon != null) ...[
            Container(
              margin: const EdgeInsets.only(top: 18),
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                boxShadow: [BoxShadow(color: Brand.brown.withValues(alpha: 0.08), blurRadius: 8)],
              ),
              child: Icon(icon, color: Brand.brown, size: 22),
            ),
            const SizedBox(width: 10),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(text: label),
                      if (labelSuffix != null)
                        TextSpan(
                          text: ' $labelSuffix',
                          style: const TextStyle(fontWeight: FontWeight.w400, color: Brand.muted),
                        ),
                      if (required)
                        const TextSpan(
                          text: ' *',
                          style: TextStyle(color: Brand.red),
                        ),
                    ],
                  ),
                  style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: Brand.brownDark),
                ),
                const SizedBox(height: 4),
                child,
              ],
            ),
          ),
        ],
      ),
    );
  }
}

InputDecoration compactInput({String? hint, String? prefix}) => InputDecoration(
  hintText: hint,
  prefixText: prefix,
  isDense: true,
  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
  border: OutlineInputBorder(
    borderRadius: BorderRadius.circular(10),
    borderSide: const BorderSide(color: Brand.border),
  ),
  enabledBorder: OutlineInputBorder(
    borderRadius: BorderRadius.circular(10),
    borderSide: const BorderSide(color: Color(0xFFE5D3C3)),
  ),
  focusedBorder: OutlineInputBorder(
    borderRadius: BorderRadius.circular(10),
    borderSide: const BorderSide(color: Brand.orange, width: 2),
  ),
);

/// "Use my current location" card at the top of the address form.
class _LocationButton extends StatelessWidget {
  final bool loading;
  final bool detected;
  final VoidCallback onTap;
  const _LocationButton({required this.loading, required this.detected, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return Material(
      color: detected ? const Color(0xFFEFF8EC) : const Color(0xFFFDEBCF),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: detected ? const Color(0xFF86C98B) : Brand.amber, width: 1.5),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: loading ? null : onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  gradient: detected ? null : Brand.orangeGradient,
                  color: detected ? Brand.green : null,
                  shape: BoxShape.circle,
                ),
                child: loading
                    ? const Padding(
                        padding: EdgeInsets.all(12),
                        child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
                      )
                    : Icon(detected ? Icons.check : Icons.my_location, color: Colors.white),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      loading ? 'Finding your location...' : (detected ? 'Location added' : 'Use my current location'),
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: detected ? Brand.green : Brand.brownDark),
                    ),
                    Text(
                      detected ? 'Tap to detect again. Check the details below.' : 'Fill the address automatically using GPS',
                      style: const TextStyle(fontSize: 12.5, color: Brand.muted),
                    ),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right, color: Brand.brownMid),
            ],
          ),
        ),
      ),
    );
  }
}
