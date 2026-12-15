import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../domain/favourable_time.dart';
import '../favourable_time_controller.dart';

class FavourableTimeScreen extends StatefulWidget {
  const FavourableTimeScreen({super.key, required this.controller});
  final FavourableTimeController controller;
  @override
  State<FavourableTimeScreen> createState() => _FavourableTimeScreenState();
}

class _FavourableTimeScreenState extends State<FavourableTimeScreen> {
  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_changed);
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => widget.controller.load(),
    );
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    widget.controller.removeListener(_changed);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.controller;
    return Scaffold(
      backgroundColor: const Color(0xFF061A1A),
      appBar: AppBar(
        title: const Text('Favourable Time'),
        backgroundColor: const Color(0xFF061A1A),
      ),
      body: switch (c.state) {
        FavourableTimeLoadState.initial when !c.hasActiveProfile =>
          const _StateMessage(
            message: 'Select a birth profile to view Favourable Time.',
          ),
        FavourableTimeLoadState.initial || FavourableTimeLoadState.loading =>
          const Center(child: CircularProgressIndicator()),
        FavourableTimeLoadState.error => _StateMessage(
          message: 'We couldn’t load your timing overview right now.',
          action: () => c.load(force: true),
        ),
        FavourableTimeLoadState.loaded => _Timeline(result: c.result!),
      },
    );
  }
}

class _Timeline extends StatelessWidget {
  const _Timeline({required this.result});
  final FavourableTime result;
  @override
  Widget build(BuildContext context) {
    final visible = result.domains;
    if (visible.isEmpty) {
      return const _StateMessage(
        message: 'No calculated domain timing is available yet.',
      );
    }
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const Text(
          'YOUR TIMING OVERVIEW',
          style: TextStyle(
            color: Color(0xFFD6B15A),
            fontWeight: FontWeight.w700,
            letterSpacing: 1.2,
          ),
        ),
        const SizedBox(height: 8),
        const Text(
          'Active and upcoming periods',
          style: TextStyle(
            color: Color(0xFFF7F4EC),
            fontSize: 28,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 8),
        const Text(
          'Each area keeps its own calculation rules. These periods are not ranked against one another.',
          style: TextStyle(color: Color(0xFFA8B7B4)),
        ),
        if (result.partial) ...[
          const SizedBox(height: 14),
          const Text(
            'Some areas are temporarily unavailable. Available results are shown below.',
            style: TextStyle(color: Color(0xFFD6B15A)),
          ),
        ],
        const SizedBox(height: 20),
        ...visible.map((item) => _DomainCard(item: item)),
      ],
    );
  }
}

class _DomainCard extends StatelessWidget {
  const _DomainCard({required this.item});
  final FavourableDomainItem item;
  static const names = {
    'CAREER': 'Career',
    'MARRIAGE': 'Relationships & Marriage',
    'WEALTH': 'Wealth',
    'PROPERTY': 'Property',
    'VEHICLE': 'Vehicle',
    'FAMILY_EXPANSION': 'Family Expansion',
  };
  String date(DateTime value) {
    final local = value.toLocal();
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return '${local.day} ${months[local.month - 1]} ${local.year}';
  }

  @override
  Widget build(BuildContext context) {
    final window = item.window;
    final label = switch (item.displayCategory) {
      FavourableDisplayCategory.supportive => 'SUPPORTIVE',
      FavourableDisplayCategory.conditional => 'CONDITIONAL',
      FavourableDisplayCategory.contextual => 'CONTEXT',
      FavourableDisplayCategory.premiumRequired => 'PREMIUM',
      FavourableDisplayCategory.unavailable => 'NO CLEAR WINDOW',
    };
    return Card(
      color: const Color(0xFF0D312F),
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: () => context.push(item.actionRoute),
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      names[item.domain] ?? item.domain,
                      style: const TextStyle(
                        color: Color(0xFFF7F4EC),
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  Text(
                    label,
                    style: const TextStyle(
                      color: Color(0xFFD6B15A),
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
              if (window != null) ...[
                const SizedBox(height: 10),
                Text(
                  '${window.status == 'ACTIVE' ? 'Active' : 'Upcoming'} · ${date(window.start)} – ${date(window.end)}',
                  style: const TextStyle(color: Color(0xFFF7F4EC)),
                ),
              ],
              if (item.explanation != null) ...[
                const SizedBox(height: 8),
                Text(
                  item.explanation!,
                  style: const TextStyle(color: Color(0xFFA8B7B4)),
                ),
              ],
              if (item.domain == 'FAMILY_EXPANSION') ...[
                const SizedBox(height: 8),
                const Text(
                  'Contextual, non-medical planning guidance only.',
                  style: TextStyle(
                    color: Color(0xFFA8B7B4),
                    fontStyle: FontStyle.italic,
                  ),
                ),
              ],
              const SizedBox(height: 10),
              const Text(
                'View details →',
                style: TextStyle(
                  color: Color(0xFF5DD6C5),
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StateMessage extends StatelessWidget {
  const _StateMessage({required this.message, this.action});
  final String message;
  final VoidCallback? action;
  @override
  Widget build(BuildContext context) => Center(
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(color: Color(0xFFF7F4EC)),
          ),
          if (action != null) ...[
            const SizedBox(height: 16),
            FilledButton(onPressed: action, child: const Text('Retry')),
          ],
        ],
      ),
    ),
  );
}
