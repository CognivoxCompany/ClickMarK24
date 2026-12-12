import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../state/app_state.dart';
import '../widgets/animations.dart';
import '../widgets/cart_bar.dart';
import '../widgets/common.dart';

/// Products the customer tapped the heart on (kept on the phone for now).
class FavouritesScreen extends StatelessWidget {
  const FavouritesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.watch<AppState>();
    final items = app.favouriteProducts;
    return Scaffold(
      body: WithCartBar(
        child: Column(
          children: [
            const BrandHeader(),
            PageHeading(
              icon: Icons.favorite_rounded,
              title: 'My Favourites',
              subtitle: items.isEmpty
                  ? 'Tap ♡ on any product to save it here'
                  : '${items.length} saved ${items.length == 1 ? 'item' : 'items'}',
            ),
            Expanded(
              child: items.isEmpty
                  ? EmptyView(
                      icon: Icons.favorite_border,
                      title: 'No favourites yet',
                      text: 'Save the chai and snacks you love for quick ordering.',
                      action: SizedBox(
                        width: 220,
                        child: GradientButton(
                          label: 'Explore Menu',
                          icon: Icons.storefront,
                          onPressed: () => openTab(context, AppTab.home),
                        ),
                      ),
                    )
                  : GridView.builder(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 100),
                      gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                        maxCrossAxisExtent: 240,
                        mainAxisExtent: 300,
                        crossAxisSpacing: 10,
                        mainAxisSpacing: 10,
                      ),
                      itemCount: items.length,
                      itemBuilder: (_, i) => FadeSlideIn(
                        key: ValueKey(items[i].id),
                        delay: FadeSlideIn.stagger(i),
                        child: ProductCard(product: items[i]),
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
