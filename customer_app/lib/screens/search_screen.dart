import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/cart_bar.dart';
import '../widgets/common.dart';

/// C7 Search: recent searches, popular searches, results.
/// With [showAll] it opens with every product listed ("View All" on Home).
class SearchScreen extends StatefulWidget {
  final bool showAll;
  const SearchScreen({super.key, this.showAll = false});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _ctrl = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _run(String q) {
    _ctrl.text = q;
    _ctrl.selection = TextSelection.collapsed(offset: q.length);
    setState(() => _query = q);
    context.read<AppState>().addRecentSearch(q);
    FocusScope.of(context).unfocus();
  }

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final showingAll = widget.showAll && _query.trim().isEmpty;
    final results = showingAll ? app.products : app.search(_query);

    return Scaffold(
      floatingActionButton: const FloatingCartBar(bottom: 0),
      floatingActionButtonLocation: FloatingActionButtonLocation.centerFloat,
      body: Column(
        children: [
          BrandHeader(
            bottom: SearchField(
              controller: _ctrl,
              autofocus: !widget.showAll,
              hint: 'Search for Chai, Snacks, Biscuits...',
              onChanged: (v) => setState(() => _query = v),
              onSubmitted: _run,
              trailing: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (_query.isNotEmpty)
                    IconButton(
                      icon: const Icon(Icons.cancel, color: Brand.muted),
                      onPressed: () {
                        _ctrl.clear();
                        setState(() => _query = '');
                      },
                    ),
                  InkWell(
                    onTap: () => _run(_ctrl.text),
                    child: Container(
                      width: 52,
                      height: 42,
                      decoration: BoxDecoration(gradient: Brand.orangeGradient, borderRadius: BorderRadius.circular(12)),
                      child: const Icon(Icons.search, color: Colors.white, size: 26),
                    ),
                  ),
                ],
              ),
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.only(bottom: 96),
              children: [
                if (app.recentSearches.isNotEmpty) ...[
                  SectionTitle(
                    icon: Icons.history,
                    title: 'Recent Searches',
                    trailingLabel: 'Clear All',
                    onTrailing: app.clearRecentSearches,
                  ),
                  SizedBox(
                    height: 44,
                    child: ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      scrollDirection: Axis.horizontal,
                      itemCount: app.recentSearches.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 8),
                      itemBuilder: (_, i) {
                        final q = app.recentSearches[i];
                        final active = q.toLowerCase() == _query.trim().toLowerCase();
                        return ActionChip(
                          onPressed: () => _run(q),
                          avatar: const Icon(Icons.search, size: 18),
                          label: Text(q),
                          backgroundColor: active ? Brand.peach : Colors.white,
                          side: BorderSide(color: active ? Brand.orange : Brand.border),
                          shape: const StadiumBorder(),
                        );
                      },
                    ),
                  ),
                ],
                const SectionTitle(icon: Icons.local_fire_department, iconColor: Brand.orange, title: 'Popular Searches'),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      for (final q in app.popularSearches)
                        ActionChip(
                          onPressed: () => _run(q),
                          avatar: const Icon(Icons.trending_up, size: 18, color: Brand.orange),
                          label: Text(q, style: const TextStyle(fontWeight: FontWeight.w600)),
                          backgroundColor: Colors.white,
                          side: const BorderSide(color: Brand.border),
                          shape: const StadiumBorder(),
                        ),
                    ],
                  ),
                ),
                if (_query.trim().isNotEmpty || showingAll) ...[
                  const Padding(
                    padding: EdgeInsets.fromLTRB(16, 18, 16, 0),
                    child: Divider(color: Brand.border),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 10),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text.rich(
                            showingAll
                                ? const TextSpan(text: 'All Products')
                                : TextSpan(
                                    children: [
                                      const TextSpan(text: 'Results for '),
                                      TextSpan(
                                        text: '"${_query.trim()}"',
                                        style: const TextStyle(color: Brand.orangeDark),
                                      ),
                                    ],
                                  ),
                            style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
                          ),
                        ),
                        Text('${results.length} Products', style: const TextStyle(fontWeight: FontWeight.w600)),
                      ],
                    ),
                  ),
                  if (results.isEmpty)
                    const EmptyView(icon: Icons.search_off, title: 'No products found', text: 'Try another name, like "chai" or "samosa".')
                  else
                    for (final (i, p) in results.indexed)
                      FadeSlideIn(
                        key: ValueKey('${_query}_${p.id}'),
                        delay: FadeSlideIn.stagger(i),
                        child: Padding(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                          child: ProductListTile(product: p),
                        ),
                      ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
