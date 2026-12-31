import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'animations.dart';
import 'common.dart' show appImage;

class Offer {
  final String title;
  final String highlight;
  final String text;
  final String cta;
  final String image;
  final IconData icon;
  final VoidCallback onTap;
  const Offer({
    required this.title,
    required this.highlight,
    required this.text,
    required this.cta,
    required this.image,
    required this.icon,
    required this.onTap,
  });

  /// A picture made by the store: shown as it is, without text over it.
  const Offer.picture({required this.image, required this.onTap}) : title = '', highlight = '', text = '', cta = '', icon = Icons.image_outlined;
}

/// Auto-sliding banner with page dots (Home).
class OfferCarousel extends StatefulWidget {
  final List<Offer> offers;
  final double height;
  const OfferCarousel({super.key, required this.offers, this.height = 180});

  @override
  State<OfferCarousel> createState() => _OfferCarouselState();
}

class _OfferCarouselState extends State<OfferCarousel> {
  final _page = PageController(viewportFraction: 0.92);
  int _index = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _restart();
  }

  void _restart() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 4), (_) {
      if (!mounted || !_page.hasClients) return;
      final next = (_index + 1) % widget.offers.length;
      _page.animateToPage(next, duration: const Duration(milliseconds: 550), curve: Curves.easeInOutCubic);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _page.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: widget.height,
          child: NotificationListener<ScrollStartNotification>(
            // The user swiped: wait a full period before sliding again.
            onNotification: (n) {
              if (n.dragDetails != null) _restart();
              return false;
            },
            child: PageView.builder(
              controller: _page,
              itemCount: widget.offers.length,
              onPageChanged: (i) => setState(() => _index = i),
              itemBuilder: (_, i) => AnimatedBuilder(
                animation: _page,
                builder: (_, child) {
                  // Slight scale-down for the cards beside the current one.
                  var d = 0.0;
                  if (_page.hasClients && _page.position.haveDimensions) d = (_page.page! - i).abs().clamp(0.0, 1.0);
                  return Transform.scale(scale: 1 - d * 0.06, child: child);
                },
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 5),
                  child: _OfferCard(offer: widget.offers[i]),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 10),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (var i = 0; i < widget.offers.length; i++)
              AnimatedContainer(
                duration: const Duration(milliseconds: 300),
                margin: const EdgeInsets.symmetric(horizontal: 3),
                width: i == _index ? 22 : 8,
                height: 8,
                decoration: BoxDecoration(color: i == _index ? Brand.orange : Brand.border, borderRadius: BorderRadius.circular(4)),
              ),
          ],
        ),
      ],
    );
  }
}

class _OfferCard extends StatelessWidget {
  final Offer offer;
  const _OfferCard({required this.offer});

  @override
  Widget build(BuildContext context) {
    if (offer.title.isEmpty) {
      return GestureDetector(
        onTap: offer.onTap,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: SizedBox.expand(child: appImage(offer.image)),
        ),
      );
    }
    return GestureDetector(
      onTap: offer.onTap,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(20),
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(offer.image, fit: BoxFit.cover, alignment: Alignment.centerRight),
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(colors: [Color(0xF53C1908), Color(0xCC3C1908), Color(0x003C1908)], stops: [0, 0.5, 0.9]),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Row(
                    children: [
                      Icon(offer.icon, color: Brand.amber, size: 18),
                      const SizedBox(width: 6),
                      Text(
                        offer.title,
                        style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700, fontStyle: FontStyle.italic),
                      ),
                    ],
                  ),
                  Shimmer(
                    child: Text(
                      offer.highlight,
                      style: const TextStyle(color: Brand.amber, fontSize: 24, fontWeight: FontWeight.w900, fontStyle: FontStyle.italic),
                    ),
                  ),
                  const SizedBox(height: 4),
                  SizedBox(
                    width: 210,
                    child: Text(offer.text, style: const TextStyle(color: Colors.white, fontSize: 13)),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                    decoration: BoxDecoration(gradient: Brand.orangeGradient, borderRadius: BorderRadius.circular(20)),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          offer.cta,
                          style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800),
                        ),
                        const SizedBox(width: 4),
                        const Icon(Icons.arrow_forward, color: Colors.white, size: 18),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
