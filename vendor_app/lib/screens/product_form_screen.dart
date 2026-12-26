import 'dart:io';

import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// Add or edit a product: picture, name, category, price, MRP, description, in stock, shown to customers.
/// Pops with `true` when saved.
class ProductFormScreen extends StatefulWidget {
  final Product? product;
  const ProductFormScreen({super.key, this.product});
  @override
  State<ProductFormScreen> createState() => _ProductFormScreenState();
}

class _ProductFormScreenState extends State<ProductFormScreen> {
  final _form = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.product?.name ?? '');
  late final _price = TextEditingController(text: _numText(widget.product?.price));
  late final _mrp = TextEditingController(text: _numText(widget.product?.mrp));
  late final _description = TextEditingController(text: widget.product?.description ?? '');
  late String? _categoryId = widget.product?.categoryId;
  late bool _available = widget.product?.available ?? true;
  late bool _active = widget.product?.active ?? true;
  late String _image = widget.product?.image ?? '';
  File? _picked;
  List<Category>? _categories;
  bool _saving = false;
  bool _uploading = false;

  bool get _editing => widget.product != null;
  bool get _lockedByAdmin => widget.product?.disabledByAdmin == true;

  static String _numText(num? n) => n == null ? '' : (n == n.roundToDouble() ? n.toInt().toString() : n.toString());

  @override
  void initState() {
    super.initState();
    _loadCategories();
  }

  @override
  void dispose() {
    for (final c in [_name, _price, _mrp, _description]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _loadCategories() async {
    try {
      final list = await Api.instance.categories();
      if (mounted) setState(() => _categories = list);
    } catch (e) {
      if (mounted) showError(context, e);
    }
  }

  Future<void> _pickImage(ImageSource source) async {
    final x = await ImagePicker().pickImage(source: source, maxWidth: 1200, maxHeight: 1200, imageQuality: 82);
    if (x == null) return;
    final file = File(x.path);
    setState(() => (_picked = file, _uploading = true));
    try {
      final url = await Api.instance.uploadImage(file);
      if (mounted) setState(() => _image = url);
    } catch (e) {
      if (mounted) {
        setState(() => _picked = null);
        showError(context, e);
      }
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  void _chooseImage() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.photo_camera_outlined),
              title: const Text('Take a photo'),
              onTap: () {
                Navigator.pop(ctx);
                _pickImage(ImageSource.camera);
              },
            ),
            ListTile(
              leading: const Icon(Icons.photo_library_outlined),
              title: const Text('Choose from gallery'),
              onTap: () {
                Navigator.pop(ctx);
                _pickImage(ImageSource.gallery);
              },
            ),
            if (_image.isNotEmpty)
              ListTile(
                leading: const Icon(Icons.delete_outline, color: Brand.red),
                title: const Text('Remove picture'),
                onTap: () {
                  Navigator.pop(ctx);
                  setState(() => (_image = '', _picked = null));
                },
              ),
          ],
        ),
      ),
    );
  }

  Future<void> _save() async {
    if (_uploading) return showInfo(context, 'Wait for the picture to finish uploading');
    if (!_form.currentState!.validate()) return;
    final mrp = num.tryParse(_mrp.text.trim());
    final body = <String, dynamic>{
      'name': _name.text.trim(),
      'categoryId': _categoryId,
      'price': num.parse(_price.text.trim()),
      'mrp': mrp,
      'description': _description.text.trim(),
      'image': _image,
      'available': _available,
      if (!_lockedByAdmin) 'active': _active,
    };
    setState(() => _saving = true);
    try {
      if (_editing) {
        await Api.instance.updateProduct(widget.product!.id, body);
      } else {
        await Api.instance.createProduct(body);
      }
      if (mounted) {
        showInfo(context, _editing ? 'Product saved' : 'Product added');
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  String? _priceCheck(String? v, {bool optional = false}) {
    final t = v?.trim() ?? '';
    if (t.isEmpty) return optional ? null : 'Enter the price';
    final n = num.tryParse(t);
    if (n == null || n < 0 || n > 100000) return 'Enter a price between 0 and 100000';
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final cats = _categories;
    return Scaffold(
      appBar: AppBar(title: Text(_editing ? 'Edit product' : 'Add product')),
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Center(
              child: GestureDetector(
                onTap: _chooseImage,
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(18),
                      child: _picked != null
                          ? Image.file(_picked!, width: 160, height: 160, fit: BoxFit.cover)
                          : ProductImage(_image, size: 160),
                    ),
                    if (_uploading)
                      Container(
                        width: 160,
                        height: 160,
                        decoration: BoxDecoration(color: Colors.black38, borderRadius: BorderRadius.circular(18)),
                        child: const Center(child: CircularProgressIndicator(color: Colors.white)),
                      ),
                    Positioned(
                      right: 8,
                      bottom: 8,
                      child: CircleAvatar(
                        backgroundColor: Brand.orangeDark,
                        child: Icon(_image.isEmpty ? Icons.add_a_photo_outlined : Icons.edit, color: Colors.white, size: 20),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 6),
            const Center(child: Text('JPG, PNG or WebP', style: TextStyle(color: Brand.muted, fontSize: 12))),
            const SizedBox(height: 18),
            TextFormField(
              controller: _name,
              textCapitalization: TextCapitalization.words,
              maxLength: 80,
              decoration: const InputDecoration(labelText: 'Product name', counterText: ''),
              validator: (v) => (v?.trim().length ?? 0) < 2 ? 'Enter the product name' : null,
            ),
            const SizedBox(height: 14),
            if (cats == null)
              const LinearProgressIndicator()
            else
              DropdownButtonFormField<String>(
                initialValue: cats.any((c) => c.id == _categoryId) ? _categoryId : null,
                decoration: const InputDecoration(labelText: 'Category'),
                items: [
                  for (final c in cats)
                    DropdownMenuItem(value: c.id, child: Text('${c.emoji.isEmpty ? '' : '${c.emoji} '}${c.name}')),
                ],
                onChanged: (v) => setState(() => _categoryId = v),
                validator: (v) => v == null ? 'Choose a category' : null,
              ),
            const SizedBox(height: 14),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _price,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.]'))],
                    decoration: const InputDecoration(labelText: 'Selling price', prefixText: '₹ '),
                    validator: _priceCheck,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextFormField(
                    controller: _mrp,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.]'))],
                    decoration: const InputDecoration(labelText: 'MRP (optional)', prefixText: '₹ '),
                    validator: (v) => _priceCheck(v, optional: true),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _description,
              maxLines: 3,
              maxLength: 1000,
              decoration: const InputDecoration(labelText: 'Description'),
            ),
            const SizedBox(height: 4),
            Card(
              child: Column(
                children: [
                  SwitchListTile(
                    title: const Text('In stock', style: TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: const Text('Customers can order it now'),
                    value: _available,
                    onChanged: (v) => setState(() => _available = v),
                  ),
                  const Divider(height: 1),
                  SwitchListTile(
                    title: const Text('Show to customers', style: TextStyle(fontWeight: FontWeight.w700)),
                    subtitle: Text(
                      _lockedByAdmin ? 'Switched off by Click Mart 24. Contact Click Mart 24 to switch it back on.' : 'Turn off to hide it from the app',
                      style: TextStyle(color: _lockedByAdmin ? Brand.red : null),
                    ),
                    value: _lockedByAdmin ? false : _active,
                    onChanged: _lockedByAdmin ? null : (v) => setState(() => _active = v),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 22),
            FilledButton(
              onPressed: _saving ? null : _save,
              child: _saving
                  ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                  : Text(_editing ? 'Save changes' : 'Add product'),
            ),
          ],
        ),
      ),
    );
  }
}
