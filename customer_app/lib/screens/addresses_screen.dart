import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'address_form_screen.dart';

/// C11 My Addresses: pick the default, edit, delete, add new.
class AddressesScreen extends StatelessWidget {
  const AddressesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    void add() => Navigator.push(context, MaterialPageRoute(builder: (_) => const AddressFormScreen()));

    return Scaffold(
      body: ListView(
        padding: const EdgeInsets.only(bottom: 28),
        children: [
          const BrandHeader(showCart: false),
          const PageHeading(icon: Icons.location_on_outlined, title: 'My Addresses', subtitle: 'Manage your delivery addresses'),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: Column(
              children: [
                for (var i = 0; i < app.addresses.length; i++)
                  AddressCard(index: i, selected: i == app.defaultAddress, onTap: () => _run(context, () => app.setDefaultAddress(i)), showDelete: true),
                const SizedBox(height: 6),
                OutlinedButton.icon(
                  onPressed: add,
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(56),
                    foregroundColor: Brand.orangeDark,
                    side: const BorderSide(color: Brand.orangeDark, width: 1.5),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                  ),
                  icon: const Icon(Icons.add),
                  label: const Text('Add New Address'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 30),
          const Icon(Icons.map_outlined, size: 90, color: Brand.amber),
          const SizedBox(height: 8),
          const Text(
            'Manage Multiple Addresses',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 40, vertical: 4),
            child: Text(
              'Add home, office or any other delivery address for a faster checkout experience.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Brand.muted),
            ),
          ),
        ],
      ),
    );
  }
}

/// Radio card for one saved address (My Addresses and Checkout).
class AddressCard extends StatelessWidget {
  final int index;
  final bool selected;
  final VoidCallback onTap;
  final bool showDelete;
  const AddressCard({super.key, required this.index, required this.selected, required this.onTap, this.showDelete = false});

  Future<void> _delete(BuildContext context, AppState app) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete address?'),
        content: Text(app.addresses[index].full),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Delete', style: TextStyle(color: Brand.red)),
          ),
        ],
      ),
    );
    if (ok == true && context.mounted) await _run(context, () => app.removeAddress(index));
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final a = app.addresses[index];
    final isDefault = index == app.defaultAddress;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.fromLTRB(8, 12, 4, 12),
          decoration: BoxDecoration(
            color: selected ? const Color(0xFFFDEBCF) : Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: selected ? Brand.amber : Brand.border, width: selected ? 1.5 : 1),
          ),
          child: Row(
            children: [
              Icon(selected ? Icons.radio_button_checked : Icons.radio_button_off, color: selected ? Brand.orange : Brand.muted, size: 26),
              const SizedBox(width: 10),
              Icon(addressIcon(a.label), color: Brand.brown, size: 36),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Text(a.label, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
                        if (isDefault) ...[
                          const SizedBox(width: 8),
                          const Pill(text: 'Default', bg: Color(0xFF4CAF50), fg: Colors.white, fontSize: 11),
                        ],
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text('${a.line},\n${a.city}, ${a.state} – ${a.pincode}', style: const TextStyle(fontSize: 14)),
                    const SizedBox(height: 4),
                    Text('${a.name}  |  +91 ${a.phone}', style: const TextStyle(fontSize: 13, color: Brand.muted)),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Edit',
                icon: const Icon(Icons.edit_outlined, color: Brand.brownMid),
                onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => AddressFormScreen(editIndex: index))),
              ),
              if (showDelete)
                IconButton(
                  tooltip: 'Delete',
                  icon: const Icon(Icons.delete_outline, color: Brand.red),
                  onPressed: () => _delete(context, app),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

IconData addressIcon(String label) => switch (label) {
  'Home' => Icons.home_outlined,
  'Office' => Icons.apartment_outlined,
  _ => Icons.location_on_outlined,
};

/// Runs a server call and shows its error, if any.
Future<void> _run(BuildContext context, Future<void> Function() action) async {
  try {
    await action();
  } catch (e) {
    if (context.mounted) showError(context, e);
  }
}
