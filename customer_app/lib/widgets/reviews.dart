import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../data/extras.dart';
import '../data/models.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'common.dart';

/// Five stars; tappable with [onRate].
class Stars extends StatelessWidget {
  final int rating;
  final double size;
  final ValueChanged<int>? onRate;
  const Stars(this.rating, {super.key, this.size = 18, this.onRate});

  @override
  Widget build(BuildContext context) {
    Widget star(int i) => Icon(i <= rating ? Icons.star_rounded : Icons.star_outline_rounded, size: size, color: Brand.amber);
    if (onRate == null) {
      return Semantics(
        label: '$rating out of 5 stars',
        child: Row(mainAxisSize: MainAxisSize.min, children: [for (var i = 1; i <= 5; i++) star(i)]),
      );
    }
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 1; i <= 5; i++)
          Semantics(
            button: true,
            label: '$i ${i == 1 ? 'star' : 'stars'}',
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTap: () {
                HapticFeedback.selectionClick();
                onRate!(i);
              },
              child: Padding(padding: const EdgeInsets.all(3), child: star(i)),
            ),
          ),
      ],
    );
  }
}

/// "★ 4.5 (12)"; nothing while there are no reviews.
class RatingPill extends StatelessWidget {
  final Product product;
  final double fontSize;
  const RatingPill({super.key, required this.product, this.fontSize = 11.5});

  @override
  Widget build(BuildContext context) => product.ratingCount == 0
      ? const SizedBox()
      : Pill(
          text: '${product.rating.toStringAsFixed(1)} (${product.ratingCount})',
          icon: Icons.star_rounded,
          bg: const Color(0xFFFFF4D6),
          fg: const Color(0xFF8A5A00),
          fontSize: fontSize,
        );
}

/// "Ratings & Reviews" on the product page.
class ProductReviews extends StatefulWidget {
  final Product product;
  const ProductReviews({super.key, required this.product});

  @override
  State<ProductReviews> createState() => _ProductReviewsState();
}

class _ProductReviewsState extends State<ProductReviews> {
  late final Future<List<Review>> _reviews = context.read<AppState>().loadProductReviews(widget.product.id);
  bool _all = false;

  @override
  Widget build(BuildContext context) {
    return SectionCard(
      icon: Icons.reviews_outlined,
      title: 'Ratings & Reviews',
      action: RatingPill(product: widget.product, fontSize: 14),
      child: FutureBuilder(
        future: _reviews,
        builder: (context, snap) {
          if (snap.hasError) return Text('${snap.error}', style: const TextStyle(color: Brand.muted));
          if (!snap.hasData) return const Center(child: CircularProgressIndicator(color: Brand.orange));
          final list = snap.data!;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final r in _all ? list : list.take(3))
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(r.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                          ),
                          Stars(r.rating),
                        ],
                      ),
                      if (r.text.isNotEmpty) Text(r.text),
                      Text('${r.at.day}/${r.at.month}/${r.at.year}', style: const TextStyle(color: Brand.muted, fontSize: 12)),
                    ],
                  ),
                ),
              if (!_all && list.length > 3) TextButton(onPressed: () => setState(() => _all = true), child: Text('Show all ${list.length}')),
            ],
          );
        },
      ),
    );
  }
}

/// "Rate your items" on a delivered order: stars for every product, with an optional comment.
class RateItems extends StatefulWidget {
  final Order order;
  const RateItems({super.key, required this.order});

  @override
  State<RateItems> createState() => _RateItemsState();
}

class _RateItemsState extends State<RateItems> {
  Map<String, Review>? _mine;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final mine = await context.read<AppState>().loadMyReviews(widget.order.id);
      if (!mounted) return;
      setState(() {
        _mine = mine;
        _error = null;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _rate(OrderItem item, int stars) async {
    final saved = await showModalBottomSheet<Review>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (_) => _ReviewSheet(orderId: widget.order.id, item: item, stars: stars, text: _mine?[item.productId]?.text ?? ''),
    );
    if (saved == null || !mounted) return;
    setState(() => _mine![item.productId] = saved);
    showToast(context, 'Thanks for your review!');
  }

  @override
  Widget build(BuildContext context) {
    final items = {for (final i in widget.order.items) i.productId: i}.values;
    final mine = _mine;
    return SectionCard(
      icon: Icons.star_outline_rounded,
      title: 'Rate your items',
      child: _error != null
          ? TextButton(onPressed: _load, child: const Text("Couldn't load your ratings. Try again"))
          : mine == null
          ? const Center(child: CircularProgressIndicator(color: Brand.orange))
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final i in items)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(i.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                        Stars(mine[i.productId]?.rating ?? 0, size: 32, onRate: (s) => _rate(i, s)),
                        if (mine[i.productId]?.text case final t? when t.isNotEmpty) Text(t, style: const TextStyle(color: Brand.muted)),
                      ],
                    ),
                  ),
              ],
            ),
    );
  }
}

class _ReviewSheet extends StatefulWidget {
  final String orderId;
  final OrderItem item;
  final int stars;
  final String text;
  const _ReviewSheet({required this.orderId, required this.item, required this.stars, required this.text});

  @override
  State<_ReviewSheet> createState() => _ReviewSheetState();
}

class _ReviewSheetState extends State<_ReviewSheet> {
  static const _labels = ['', 'Poor', 'Okay', 'Good', 'Very good', 'Loved it!'];
  late int _stars = widget.stars;
  late final _text = TextEditingController(text: widget.text);
  bool _busy = false;
  Object? _error;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final r = await context.read<AppState>().saveReview(
        orderId: widget.orderId,
        productId: widget.item.productId,
        rating: _stars,
        text: _text.text,
      );
      if (mounted) Navigator.pop(context, r);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = e;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(18, 20, 18, 16 + MediaQuery.viewInsetsOf(context).bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              widget.item.name,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            Stars(_stars, size: 42, onRate: (s) => setState(() => _stars = s)),
            Text(_labels[_stars], style: const TextStyle(color: Brand.orangeDark, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            TextField(
              controller: _text,
              minLines: 2,
              maxLines: 5,
              maxLength: 500,
              textCapitalization: TextCapitalization.sentences,
              decoration: const InputDecoration(hintText: 'Tell others about it (optional)'),
            ),
            if (_error != null) Text('$_error', style: const TextStyle(color: Brand.red)),
            const SizedBox(height: 8),
            GradientButton(label: 'Submit', icon: Icons.check, loading: _busy, onPressed: _send),
          ],
        ),
      ),
    );
  }
}
