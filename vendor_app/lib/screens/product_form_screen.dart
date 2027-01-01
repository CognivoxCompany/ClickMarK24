import 'dart:io';

import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// Add or edit a product: photos, name, category, price, MRP, sizes, description, in stock, shown to customers.
/// Pops with `true` when saved.
const _maxPhotos = 6;
const _sizePresets = [
  ['S', 'M', 'L', 'XL', 'XXL'],
  ['1', '2', '3'],
];

/// One row of the sizes list while editing.
class _SizeRow {
  final String name;
  final TextEditingController price;
  bool available;
  _SizeRow(this.name, {String price = '', this.available = true}) : price = TextEditingController(text: price);
}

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
  late final _stock = TextEditingController(text: _numText(widget.product?.stock));
  late final _description = TextEditingController(text: widget.product?.description ?? '');
  late String? _categoryId = widget.product?.categoryId;
  late bool _available = widget.product?.available ?? true;
  late bool _active = widget.product?.active ?? true;
  late final List<String> _images = [...?widget.product?.images];
  late final List<_SizeRow> _sizes = [
    for (final s in widget.product?.sizes ?? const <ProductSize>[]) _SizeRow(s.name, price: _numText(s.price), available: s.available),
  ];
  final _newSize = TextEditingController();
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
    for (final c in [_name, _price, _mrp, _stock, _description, _newSize, for (final s in _sizes) s.price]) {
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

  /// One photo from the camera, or several from the gallery.
  Future<void> _addPhotos(ImageSource source) async {
    const size = 1200.0;
    final picker = ImagePicker();
    final picked = source == ImageSource.camera
        ? [?await picker.pickImage(source: source, maxWidth: size, maxHeight: size, imageQuality: 82)]
        : await picker.pickMultiImage(maxWidth: size, maxHeight: size, imageQuality: 82);
    if (picked.isEmpty || !mounted) return;
    final room = _maxPhotos - _images.length;
    if (picked.length > room) showInfo(context, 'Up to $_maxPhotos photos: the first $room were added');
    setState(() => _uploading = true);
    try {
      for (final x in picked.take(room)) {
        final url = await Api.instance.uploadImage(File(x.path));
        if (!mounted) return;
        setState(() => _images.add(url));
      }
    } catch (e) {
      if (mounted) showError(context, e);
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  void _choosePhoto() {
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
                _addPhotos(ImageSource.camera);
              },
            ),
            ListTile(
              leading: const Icon(Icons.photo_library_outlined),
              title: const Text('Choose from gallery'),
              onTap: () {
                Navigator.pop(ctx);
                _addPhotos(ImageSource.gallery);
              },
            ),
          ],
        ),
      ),
    );
  }

  /// Tapping a photo: make it the main one, or remove it.
  void _photoOptions(int i) {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (i > 0)
              ListTile(
                leading: const Icon(Icons.star_outline),
                title: const Text('Make main photo'),
                onTap: () {
                  Navigator.pop(ctx);
                  setState(() => _images.insert(0, _images.removeAt(i)));
                },
              ),
            ListTile(
              leading: const Icon(Icons.delete_outline, color: Brand.red),
              title: const Text('Remove photo'),
              onTap: () {
                Navigator.pop(ctx);
                setState(() => _images.removeAt(i));
              },
            ),
          ],
        ),
      ),
    );
  }

  void _addSizes(Iterable<String> names) {
    setState(() {
      for (final n in names.map((n) => n.trim())) {
        if (n.isEmpty || _sizes.length >= 20 || _sizes.any((s) => s.name.toLowerCase() == n.toLowerCase())) continue;
        _sizes.add(_SizeRow(n.length > 20 ? n.substring(0, 20) : n));
      }
    });
  }

  void _addTypedSizes() {
    _addSizes(_newSize.text.split(','));
    _newSize.clear();
  }

  Future<void> _save() async {
    if (_uploading) return showInfo(context, 'Wait for the photos to finish uploading');
    if (!_form.currentState!.validate()) return;
    if (_newSize.text.trim().isNotEmpty) _addTypedSizes(); // typed but "Add" not pressed
    final mrp = num.tryParse(_mrp.text.trim());
    final body = <String, dynamic>{
      'name': _name.text.trim(),
      'categoryId': _categoryId,
      'price': num.parse(_price.text.trim()),
      'mrp': mrp,
      'description': _description.text.trim(),
      'images': _images,
      'sizes': [for (final s in _sizes) ProductSize(s.name, price: num.tryParse(s.price.text.trim()), available: s.available).toJson()],
      // Only when changed: orders may have taken pieces since the form was opened.
      if (_stock.text.trim() != _numText(widget.product?.stock)) 'stock': int.tryParse(_stock.text.trim()),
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

  Widget _photoStrip() => SizedBox(
    height: 124,
    child: ListView(
      scrollDirection: Axis.horizontal,
      children: [
        for (final (i, url) in _images.indexed)
          Padding(
            padding: const EdgeInsets.only(right: 10),
            child: GestureDetector(
              onTap: () => _photoOptions(i),
              child: Column(
                children: [
                  Stack(
                    children: [
                      ProductImage(url, size: 100),
                      const Positioned(
                        right: 5,
                        top: 5,
                        child: CircleAvatar(radius: 13, backgroundColor: Colors.white, child: Icon(Icons.edit, size: 15, color: Brand.brownMid)),
                      ),
                    ],
                  ),
                  if (i == 0) const Text('Main photo', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Brand.orangeDark)),
                ],
              ),
            ),
          ),
        if (_images.length < _maxPhotos)
          Align(
            alignment: Alignment.topCenter,
            child: InkWell(
              onTap: _uploading ? null : _choosePhoto,
              borderRadius: BorderRadius.circular(12),
              child: Container(
                width: 100,
                height: 100,
                decoration: BoxDecoration(
                  color: Brand.peach,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Brand.border),
                ),
                child: _uploading
                    ? const Center(child: CircularProgressIndicator())
                    : const Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.add_a_photo_outlined, color: Brand.orangeDark),
                          SizedBox(height: 4),
                          Text('Add photos', style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
                        ],
                      ),
              ),
            ),
          ),
      ],
    ),
  );

  Widget _sizesCard() => Card(
    child: Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('Sizes (optional)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
          const Text('Leave empty if there is only one size', style: TextStyle(color: Brand.muted, fontSize: 13)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              for (final names in _sizePresets) ActionChip(label: Text('+ ${names.join(', ')}'), onPressed: () => _addSizes(names)),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _newSize,
                  decoration: const InputDecoration(labelText: 'Your own size', hintText: '250 g, 500 g', isDense: true),
                  onSubmitted: (_) => _addTypedSizes(),
                ),
              ),
              const SizedBox(width: 8),
              TextButton(onPressed: _addTypedSizes, child: const Text('Add')),
            ],
          ),
          for (final s in _sizes)
            Padding(
              key: ObjectKey(s),
              padding: const EdgeInsets.only(top: 10),
              child: Row(
                children: [
                  Expanded(child: Text(s.name, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16))),
                  SizedBox(
                    width: 104,
                    child: TextFormField(
                      controller: s.price,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.]'))],
                      decoration: const InputDecoration(labelText: 'Price', prefixText: '₹ ', isDense: true),
                      validator: (v) => _priceCheck(v, optional: true) == null ? null : 'Check',
                    ),
                  ),
                  Tooltip(
                    message: 'In stock',
                    child: Transform.scale(
                      scale: 0.8,
                      child: Switch(value: s.available, onChanged: (v) => setState(() => s.available = v)),
                    ),
                  ),
                  IconButton(
                    onPressed: () => setState(() => _sizes.remove(s)),
                    icon: const Icon(Icons.close, color: Brand.red),
                    tooltip: 'Remove size ${s.name}',
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
            ),
          if (_sizes.isNotEmpty)
            const Padding(
              padding: EdgeInsets.only(top: 8),
              child: Text(
                'Empty price = the selling price. Switch off a size when it is out of stock.',
                style: TextStyle(color: Brand.muted, fontSize: 12),
              ),
            ),
        ],
      ),
    ),
  );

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
            const Text('Photos (up to $_maxPhotos)', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
            const SizedBox(height: 8),
            _photoStrip(),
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
              controller: _stock,
              keyboardType: TextInputType.number,
              maxLength: 4,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              decoration: const InputDecoration(
                labelText: 'Pieces in stock (optional)',
                helperText: "Goes down with every order. Empty = don't count.",
                counterText: '',
              ),
            ),
            const SizedBox(height: 14),
            _sizesCard(),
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
