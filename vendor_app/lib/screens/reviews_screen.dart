import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// What customers say about this vendor's products.
class ReviewsScreen extends StatefulWidget {
  const ReviewsScreen({super.key});
  @override
  State<ReviewsScreen> createState() => _ReviewsScreenState();
}

class _ReviewsScreenState extends State<ReviewsScreen> {
  final _items = <Review>[];
  int _total = 0;
  num _average = 0;
  int _page = 0; // last page loaded
  bool _loading = false;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load(1);
  }

  Future<void> _load(int page) async {
    if (_loading) return;
    setState(() => _loading = true);
    try {
      final r = await Api.instance.reviews(page: page);
      if (!mounted) return;
      setState(() {
        if (page == 1) _items.clear();
        _items.addAll(r.items);
        _total = r.total;
        _average = r.average;
        _page = page;
        _error = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  static Widget _stars(num n, {double size = 18}) => Row(
    mainAxisSize: MainAxisSize.min,
    children: [for (var i = 1; i <= 5; i++) Icon(i <= n.round() ? Icons.star_rounded : Icons.star_outline_rounded, color: Brand.amber, size: size)],
  );

  @override
  Widget build(BuildContext context) {
    final Widget body;
    if (_items.isEmpty && _error != null) {
      body = MessageView(icon: Icons.wifi_off, title: 'Could not load reviews', text: '$_error', buttonLabel: 'Try again', onButton: () => _load(1));
    } else if (_page == 0) {
      body = const Center(child: CircularProgressIndicator());
    } else if (_items.isEmpty) {
      body = const MessageView(icon: Icons.star_outline, title: 'No reviews yet', text: 'Customers can rate your products after delivery.');
    } else {
      body = RefreshIndicator(
        onRefresh: () => _load(1),
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Row(
                  children: [
                    Text('$_average', style: const TextStyle(fontSize: 32, fontWeight: FontWeight.w800)),
                    const SizedBox(width: 12),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [_stars(_average, size: 22), Text(_total == 1 ? '1 review' : '$_total reviews', style: const TextStyle(color: Brand.muted))],
                    ),
                  ],
                ),
              ),
            ),
            for (final r in _items) ...[const SizedBox(height: 10), _tile(r)],
            if (_items.length < _total)
              Center(
                child: TextButton(onPressed: _loading ? null : () => _load(_page + 1), child: Text(_loading ? 'Loading…' : 'Load more')),
              ),
          ],
        ),
      );
    }
    return Scaffold(appBar: AppBar(title: const Text('Reviews')), body: body);
  }

  Widget _tile(Review r) => Card(
    child: Padding(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(r.productName, style: const TextStyle(fontWeight: FontWeight.w800))),
              _stars(r.rating),
            ],
          ),
          if (r.text.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(r.text)),
          const SizedBox(height: 4),
          Text('${r.name} · ${dateTime(r.at)}', style: const TextStyle(color: Brand.muted, fontSize: 12)),
        ],
      ),
    ),
  );
}
