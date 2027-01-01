import 'dart:async';
import 'dart:io';

import 'package:image_picker/image_picker.dart';
import 'package:material_ui/material_ui.dart';

import '../data/api.dart';
import '../data/models.dart';
import '../theme.dart';
import '../widgets/common.dart';

/// Chat with Click Mart 24 (admin → Support Chat). New replies are fetched every few seconds while the page is open.
class SupportScreen extends StatefulWidget {
  const SupportScreen({super.key});
  @override
  State<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends State<SupportScreen> {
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
    _timer = Timer.periodic(const Duration(seconds: 5), (_) {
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
      final list = await Api.instance.support();
      if (!mounted || _sending) return; // a message is on its way: the next round has both
      setState(() => (_messages = list, _error = null));
      if (list.any((m) => !m.mine && !m.read)) await Api.instance.markSupportRead();
    } catch (e) {
      if (mounted && _messages == null) setState(() => _error = e); // later failures: just try again
    } finally {
      _loading = false;
    }
  }

  Future<void> _send({File? photo}) async {
    final text = _text.text.trim();
    if (_sending || (text.isEmpty && photo == null)) return;
    setState(() => _sending = true);
    try {
      final m = await Api.instance.sendSupport(text, photo: photo);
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
    final x = await ImagePicker().pickImage(source: ImageSource.gallery, maxWidth: 1600, maxHeight: 1600, imageQuality: 80);
    if (x != null) await _send(photo: File(x.path));
  }

  @override
  Widget build(BuildContext context) {
    final list = _messages;
    return Scaffold(
      appBar: AppBar(title: const Text('Support')),
      body: Column(
        children: [
          Expanded(
            child: _error != null
                ? MessageView(icon: Icons.wifi_off, title: 'Could not load the chat', text: '$_error', buttonLabel: 'Try again', onButton: _load)
                : list == null
                ? const Center(child: CircularProgressIndicator())
                : list.isEmpty
                ? const MessageView(icon: Icons.forum_outlined, title: 'How can we help?', text: 'Write to Click Mart 24 about an order, a payment or your products.')
                : ListView.builder(
                    reverse: true,
                    padding: const EdgeInsets.fromLTRB(14, 8, 14, 8),
                    itemCount: list.length,
                    itemBuilder: (_, i) => _bubble(list[list.length - 1 - i]),
                  ),
          ),
          Container(
            color: Colors.white,
            padding: EdgeInsets.fromLTRB(6, 8, 8, 8 + MediaQuery.paddingOf(context).bottom),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                IconButton(onPressed: _sending ? null : _pickPhoto, icon: const Icon(Icons.image_outlined, color: Brand.brownMid), tooltip: 'Send a photo'),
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

  Widget _bubble(ChatMessage m) => Align(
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
          if (m.image.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: GestureDetector(
                onTap: () => showDialog<void>(
                  context: context,
                  builder: (ctx) => GestureDetector(
                    onTap: () => Navigator.pop(ctx),
                    child: InteractiveViewer(child: Center(child: Image.network(m.image))),
                  ),
                ),
                child: ProductImage(m.image, size: 200),
              ),
            ),
          if (m.text.isNotEmpty) Text(m.text, style: const TextStyle(fontSize: 15)),
          const SizedBox(height: 2),
          Text(dateTime(m.at), style: const TextStyle(color: Brand.muted, fontSize: 11)),
        ],
      ),
    ),
  );
}
