import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/animations.dart';
import '../widgets/cart_bar.dart';
import '../widgets/common.dart';
import 'category_products_screen.dart';
import 'search_screen.dart';

/// Categories tab: all categories as photo cards.
class CategoriesScreen extends StatelessWidget {
  const CategoriesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final cats = app.categories;
    return WithCartBar(
      child: Column(
        children: [
          BrandHeader(
            showBack: false,
            bottom: SearchField(onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SearchScreen()))),
          ),
          Expanded(
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
              itemCount: cats.length,
              separatorBuilder: (_, _) => const SizedBox(height: 12),
              itemBuilder: (context, i) {
                final c = cats[i];
                final count = app.productsIn(c.id).length;
                return FadeSlideIn(
                  delay: FadeSlideIn.stagger(i, stepMs: 90),
                  offset: const Offset(0.2, 0),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(20),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => CategoryProductsScreen(categoryId: c.id))),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(20),
                      child: SizedBox(
                        height: 120,
                        child: Stack(
                          fit: StackFit.expand,
                          children: [
                            if (c.image != null) Image.asset(c.image!, fit: BoxFit.cover, alignment: Alignment.centerRight),
                            const DecoratedBox(
                              decoration: BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [Color(0xF23C1908), Color(0x993C1908), Color(0x003C1908)],
                                  stops: [0, 0.55, 1],
                                ),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.all(16),
                              child: Row(
                                children: [
                                  Container(
                                    width: 64,
                                    height: 64,
                                    alignment: Alignment.center,
                                    decoration: BoxDecoration(color: Brand.peach, borderRadius: BorderRadius.circular(16)),
                                    child: Text(c.emoji, style: const TextStyle(fontSize: 32)),
                                  ),
                                  const SizedBox(width: 14),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        Text(
                                          c.name,
                                          style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800),
                                        ),
                                        Text(
                                          c.description,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(color: Colors.white70),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          '$count items',
                                          style: const TextStyle(color: Brand.amber, fontWeight: FontWeight.w700),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const Icon(Icons.chevron_right, color: Colors.white, size: 30),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
