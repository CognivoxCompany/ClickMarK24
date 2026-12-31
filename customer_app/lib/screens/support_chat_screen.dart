import 'dart:async';

import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/extras.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'orders_screen.dart' show formatDateTime;

/// Chat with the store. New replies are fetched every few seconds while the page is open.
class SupportChatScreen extends StatefulWidget {
  const SupportChatScreen({super.key});

  @override
  State<SupportChatScreen> createState() => _SupportChatScreenState();
}

class _SupportChatScreenState extends State<SupportChatScreen> {
  static const _every = Duration(seconds: 5);

  late final AppState _app = context.read<AppState>();
  final _text = TextEditingController();
  List<ChatMessage>? _messages;
  Object? _error;
  bool _sending = false;
  bool _loading = false;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _load();
    _timer = Timer.periodic(_every, (_) {
      if (WidgetsBinding.instance.lifecycleState != AppLifecycleState.paused) _load();
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _text.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    if (_loading || _sending) return;
    _loading = true;
    try {
      final list = await _app.loadSupport();
      if (!mounted || _sending) return; // a message is on its way: the next round has both
      final last = list.where((m) => !m.mine).lastOrNull?.id;
      final fresh = last != null && last != _messages?.where((m) => !m.mine).lastOrNull?.id;
      setState(() {
        _messages = list;
        _error = null;
      });
      if (fresh) await _app.markSupportRead();
    } catch (e) {
      if (mounted && _messages == null) setState(() => _error = e); // later failures: just try again
    } finally {
      _loading = false;
    }
  }

  Future<void> _send({String? imagePath}) async {
    final text = _text.text.trim();
    if (_sending || (text.isEmpty && imagePath == null)) return;
    setState(() => _sending = true);
    try {
      final m = await _app.sendSupport(text, imagePath: imagePath);
      if (!mounted) return;
      _text.clear();
      setState(() => _messages = [...?_messages, m]);
    } catch (e) {
      if (mounted) showError(context, e); // the text stays in the box
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _pickPhoto() async {
    try {
      final photo = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 1600, maxHeight: 1600, imageQuality: 80);
      if (photo != null) await _send(imagePath: photo.path);
    } catch (_) {
      if (mounted) showError(context, "Couldn't open your photos");
    }
  }

  @override
  Widget build(BuildContext context) {
    final phone = _app.settings.phone;
    final list = _messages;
    return Scaffold(
      body: Column(
        children: [
          const BrandHeader(showCart: false),
          PageHeading(
            icon: Icons.headset_mic_outlined,
            title: 'Help & Support',
            subtitle: 'Chat with the store',
            trailing: phone.isEmpty
                ? null
                : OutlinedButton.icon(
                    onPressed: () => launchUrl(Uri(scheme: 'tel', path: phone)),
                    style: OutlinedButton.styleFrom(minimumSize: const Size(0, 40), padding: const EdgeInsets.symmetric(horizontal: 14)),
                    icon: const Icon(Icons.call_outlined, size: 20),
                    label: const Text('Call'),
                  ),
          ),
          Expanded(
            child: _error != null
                ? EmptyView(
                    icon: Icons.wifi_off_rounded,
                    title: "Couldn't load the chat",
                    text: '$_error',
                    action: TextButton(onPressed: _load, child: const Text('Try again')),
                  )
                : list == null
                ? const Center(child: CircularProgressIndicator(color: Brand.orange))
                : list.isEmpty
                ? const EmptyView(icon: Icons.forum_outlined, title: 'How can we help?', text: 'Write to us about an order, a payment or anything else.')
                : ListView.builder(
                    reverse: true,
                    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                    padding: const EdgeInsets.fromLTRB(14, 8, 14, 8),
                    itemCount: list.length,
                    itemBuilder: (_, i) => _Bubble(list[list.length - 1 - i]),
                  ),
          ),
          Container(
            color: Colors.white,
            padding: EdgeInsets.fromLTRB(6, 8, 8, 8 + MediaQuery.paddingOf(context).bottom),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                IconButton(
                  onPressed: _sending ? null : _pickPhoto,
                  icon: const Icon(Icons.image_outlined, color: Brand.brownMid),
                  tooltip: 'Send a photo',
                ),
                Expanded(
                  child: TextField(
                    controller: _text,
                    minLines: 1,
                    maxLines: 4,
                    maxLength: 2000,
                    textCapitalization: TextCapitalization.sentences,
                    decoration: const InputDecoration(hintText: 'Type a message', counterText: ''),
                  ),
                ),
                const SizedBox(width: 6),
                IconButton.filled(
                  onPressed: _sending ? null : _send,
                  style: IconButton.styleFrom(backgroundColor: Brand.orangeDark, minimumSize: const Size(48, 48)),
                  icon: _sending
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
                      : const Icon(Icons.send_rounded, color: Colors.white),
                  tooltip: 'Send',
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  final ChatMessage m;
  const _Bubble(this.m);

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: m.mine ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.78),
        margin: const EdgeInsets.symmetric(vertical: 4),
        padding: const EdgeInsets.fromLTRB(12, 9, 12, 7),
        decoration: BoxDecoration(
          color: m.mine ? Brand.peach : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: m.mine ? Brand.peach : Brand.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (m.image case final image?)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: GestureDetector(
                  onTap: () => showDialog<void>(
                    context: context,
                    builder: (ctx) => GestureDetector(
                      onTap: () => Navigator.pop(ctx),
                      child: InteractiveViewer(child: Center(child: appImage(image, fit: BoxFit.contain))),
                    ),
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(10),
                    child: SizedBox(width: 220, height: 180, child: appImage(image)),
                  ),
                ),
              ),
            if (m.text.isNotEmpty) Text(m.text, style: const TextStyle(fontSize: 15)),
            const SizedBox(height: 2),
            Text(formatDateTime(m.at), style: const TextStyle(color: Brand.muted, fontSize: 11)),
          ],
        ),
      ),
    );
  }
}
