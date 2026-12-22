import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../app/theme/app_theme.dart';
import '../../core/analytics/analytics.dart';
import '../../l10n/app_localizations.dart';
import '../../shared/widgets/app_card.dart';
import '../../shared/widgets/app_page_scaffold.dart';
import '../../shared/widgets/states.dart';
import 'domain/reading.dart';
import 'domain/career_timing.dart';
import 'reading_controller.dart';
import 'career_reading_generation_controller.dart';
import 'career_explanation_language.dart';
import 'career_customer_copy.dart';
import 'career_evidence_formatter.dart';
import 'career_reading_presentation_copy.dart';
import '../payments/career_premium_product_controller.dart';
import '../payments/career_premium_purchase_controller.dart';
import '../payments/razorpay_career_premium_controller.dart';
import '../payments/presentation/career_premium_paywall.dart';

class ReadingsScreen extends StatefulWidget {
  const ReadingsScreen({
    super.key,
    required this.controller,
    this.generation,
    this.premiumProduct,
    this.premiumPurchase,
    this.razorpayPremium,
    this.activeProfileLabel,
    this.analytics,
  });
  final ReadingController controller;
  final CareerReadingGenerationController? generation;
  final CareerPremiumProductController? premiumProduct;
  final CareerPremiumPurchaseController? premiumPurchase;
  final RazorpayCareerPremiumController? razorpayPremium;
  final String? activeProfileLabel;
  final Analytics? analytics;

  @override
  State<ReadingsScreen> createState() => _ReadingsScreenState();
}

class _ReadingsScreenState extends State<ReadingsScreen> {
  String? _navigatedReadingId;
  bool _premiumRouteRequested = false;
  String? _dismissedPremiumProfileId;
  String? _lastHydratedProfileId;
  final Set<String> _hydratingProfileIds = {};
  final Set<String> _careerOpenedProfileIds = {};

  @override
  void initState() {
    super.initState();
    widget.generation?.addListener(_onGenerationChanged);
    _trackCareerOpened();
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _maybeHydrateRazorpay(),
    );
  }

  @override
  void dispose() {
    widget.generation?.removeListener(_onGenerationChanged);
    super.dispose();
  }

  void _onGenerationChanged() {
    _trackCareerOpened();
    final activeProfileId = widget.generation?.activeBirthProfileId;
    if (activeProfileId != _lastHydratedProfileId) {
      _dismissedPremiumProfileId = null;
    }
    _maybeHydrateRazorpay();
    final generation = widget.generation;
    final id = generation?.createdReadingId;
    if (generation?.generationState != CareerGenerationState.success ||
        id == null ||
        _navigatedReadingId == id) {
      return;
    }
    _navigatedReadingId = id;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && ModalRoute.of(context)?.isCurrent == true) {
        context.pushNamed('reading-detail', pathParameters: {'id': id});
      }
    });
  }

  void _trackCareerOpened() {
    final profileId = widget.generation?.activeBirthProfileId;
    if (profileId == null ||
        profileId.isEmpty ||
        !_careerOpenedProfileIds.add(profileId)) {
      return;
    }
    widget.analytics?.track(AnalyticsEvent.careerOpened, {
      'birth_profile_id': profileId,
      'screen': 'readings',
    });
  }

  void _maybeHydrateRazorpay() {
    if (!mounted) return;
    final profileId = widget.generation?.activeBirthProfileId?.trim();
    final razorpay = widget.razorpayPremium;
    if (profileId == null ||
        profileId.isEmpty ||
        razorpay == null ||
        _lastHydratedProfileId == profileId ||
        _hydratingProfileIds.contains(profileId)) {
      return;
    }
    _lastHydratedProfileId = profileId;
    _hydratingProfileIds.add(profileId);
    razorpay.hydrate(birthProfileId: profileId).whenComplete(() {
      _hydratingProfileIds.remove(profileId);
    });
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge(
      widget.generation == null
          ? [
              widget.controller,
              if (widget.razorpayPremium != null) widget.razorpayPremium!,
            ]
          : [
              widget.controller,
              widget.generation!,
              if (widget.razorpayPremium != null) widget.razorpayPremium!,
            ],
    ),
    builder: (context, child) {
      final existingCareer = _careerReading(widget.controller.readings);
      final isDedicatedRazorpayPaywall =
          widget.generation?.eligibilityState ==
              CareerEligibilityState.ineligible &&
          widget.controller.listState == ReadingListState.loaded &&
          existingCareer == null &&
          widget.razorpayPremium != null &&
          widget.premiumProduct != null;
      final profileId = widget.generation?.activeBirthProfileId;
      final wasDismissedForProfile =
          profileId != null && _dismissedPremiumProfileId == profileId;
      if (isDedicatedRazorpayPaywall &&
          !_premiumRouteRequested &&
          !wasDismissedForProfile) {
        _premiumRouteRequested = true;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted) return;
          context.push('/premium').whenComplete(() {
            if (!mounted) return;
            _premiumRouteRequested = false;
            _dismissedPremiumProfileId = profileId;
            setState(() {});
          });
        });
      }
      if (isDedicatedRazorpayPaywall) {
        // Razorpay has one presentation only: the top-level premium route.
        // Never fall through to the legacy My Readings paywall while a push is
        // pending or after the user deliberately returns from that route.
        if (wasDismissedForProfile) {
          return Scaffold(
            backgroundColor: const Color(0xFF061A1A),
            body: Center(
              child: Padding(
                padding: const EdgeInsets.all(AppSpacing.md),
                child: Container(
                  padding: const EdgeInsets.all(AppSpacing.md),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0B2626),
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(
                      color: const Color(0xFFD6B15A).withValues(alpha: .45),
                    ),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'READINGS',
                        style: TextStyle(
                          color: Color(0xFFD6B15A),
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      const Text(
                        'Career Reading',
                        style: TextStyle(
                          color: Color(0xFFF7F4EC),
                          fontSize: 28,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      const Text(
                        'Your personalized Career Reading is ready',
                        style: TextStyle(
                          color: Color(0xFFF7F4EC),
                          fontSize: 20,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      const SizedBox(height: AppSpacing.xs),
                      const Text(
                        'Continue securely to unlock your complete career forecast and upcoming career windows.',
                        style: TextStyle(color: Color(0xFFA8B7B4)),
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      const Row(
                        children: [
                          Icon(
                            Icons.auto_awesome,
                            color: Color(0xFFD6B15A),
                            size: 16,
                          ),
                          SizedBox(width: 7),
                          Text(
                            'Career calibration ready',
                            style: TextStyle(
                              color: Color(0xFFD6B15A),
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: AppSpacing.sm),
                      FilledButton(
                        onPressed: () {
                          _dismissedPremiumProfileId = null;
                          setState(() {});
                        },
                        style: FilledButton.styleFrom(
                          backgroundColor: const Color(0xFF35B9AC),
                          foregroundColor: const Color(0xFF061A1A),
                        ),
                        child: const Text('CONTINUE TO CAREER READING →'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        }
        return const Scaffold(backgroundColor: Color(0xFF061A1A));
      }
      final t = AppLocalizations.of(context)!;
      final hasCareerReading =
          widget.controller.listState == ReadingListState.loaded &&
          _careerReading(widget.controller.readings) != null;
      if (hasCareerReading) {
        return Scaffold(
          backgroundColor: const Color(0xFF061A1A),
          body: SafeArea(
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 12, 12, 8),
                  child: Row(
                    children: [
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'READINGS',
                              style: TextStyle(
                                color: Color(0xFFD6B15A),
                                fontSize: 11,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            Text(
                              'My Readings',
                              style: TextStyle(
                                color: Color(0xFFF7F4EC),
                                fontSize: 30,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(
                          Icons.refresh,
                          color: Color(0xFFD6B15A),
                        ),
                        onPressed: widget.controller.refresh,
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: _ReadingList(
                    controller: widget.controller,
                    generation: widget.generation,
                    premiumProduct: widget.premiumProduct,
                    premiumPurchase: widget.premiumPurchase,
                    razorpayPremium: widget.razorpayPremium,
                  ),
                ),
              ],
            ),
          ),
        );
      }
      final screen = AppPageScaffold(
        title: t.myReadings,
        actions: [
          Semantics(
            label: t.refresh,
            button: true,
            child: IconButton(
              icon: const Icon(Icons.refresh),
              onPressed: widget.controller.refresh,
            ),
          ),
        ],
        body: RefreshIndicator(
          onRefresh: widget.controller.refresh,
          child: _ReadingList(
            controller: widget.controller,
            generation: widget.generation,
            premiumProduct: widget.premiumProduct,
            premiumPurchase: widget.premiumPurchase,
            razorpayPremium: widget.razorpayPremium,
          ),
        ),
      );
      return screen;
    },
  );
}

class _ReadingList extends StatelessWidget {
  const _ReadingList({
    required this.controller,
    this.generation,
    this.premiumProduct,
    this.premiumPurchase,
    this.razorpayPremium,
  });
  final ReadingController controller;
  final CareerReadingGenerationController? generation;
  final CareerPremiumProductController? premiumProduct;
  final CareerPremiumPurchaseController? premiumPurchase;
  final RazorpayCareerPremiumController? razorpayPremium;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context)!;
    if (controller.listState == ReadingListState.initial ||
        controller.listState == ReadingListState.loading) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (generation != null)
            _GenerationCard(
              generation: generation!,
              existingReading: _careerReading(controller.readings),
              premiumProduct: premiumProduct,
              premiumPurchase: premiumPurchase,
              razorpayPremium: razorpayPremium,
            ),
          const SizedBox(height: 240, child: LoadingState()),
        ],
      );
    }
    if (controller.listState == ReadingListState.error) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(AppSpacing.md),
        children: [
          if (generation != null)
            _GenerationCard(
              generation: generation!,
              existingReading: _careerReading(controller.readings),
              premiumProduct: premiumProduct,
              premiumPurchase: premiumPurchase,
            ),
          const SizedBox(height: AppSpacing.xxl),
          ErrorState(
            message: t.readingsUnavailable,
            onRetry: controller.refresh,
            retryLabel: t.retry,
          ),
        ],
      );
    }
    if (controller.readings.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (generation != null)
            Padding(
              padding: const EdgeInsets.all(AppSpacing.md),
              child: _GenerationCard(
                generation: generation!,
                existingReading: _careerReading(controller.readings),
                premiumProduct: premiumProduct,
                premiumPurchase: premiumPurchase,
                razorpayPremium: razorpayPremium,
              ),
            ),
          SizedBox(
            height: 360,
            child: EmptyState(
              icon: Icons.menu_book_outlined,
              title: t.noReadingsYet,
              body: t.noReadingsBody,
            ),
          ),
        ],
      );
    }
    final careerReadings = controller.readings
        .where((reading) => reading.domain == 'CAREER')
        .toList(growable: false);
    final suppressHeroDuplicate =
        generation != null && careerReadings.length == 1;
    final displayedReadings = suppressHeroDuplicate
        ? controller.readings
              .where((reading) => reading.domain != 'CAREER')
              .toList(growable: false)
        : controller.readings;
    return ListView.separated(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(AppSpacing.md),
      itemCount: displayedReadings.length + (generation == null ? 0 : 1),
      separatorBuilder: (_, _) => const SizedBox(height: AppSpacing.sm),
      itemBuilder: (context, index) => generation != null && index == 0
          ? _GenerationCard(
              generation: generation!,
              existingReading: _careerReading(controller.readings),
              premiumProduct: premiumProduct,
              premiumPurchase: premiumPurchase,
            )
          : _ReadingCard(
              reading: displayedReadings[index - (generation == null ? 0 : 1)],
            ),
    );
  }
}

ReadingSummary? _careerReading(List<ReadingSummary> readings) =>
    readings.where((reading) => reading.domain == 'CAREER').firstOrNull;

class _GenerationCard extends StatelessWidget {
  const _GenerationCard({
    required this.generation,
    this.existingReading,
    this.premiumProduct,
    this.premiumPurchase,
    this.razorpayPremium,
  });
  final CareerReadingGenerationController generation;
  final ReadingSummary? existingReading;
  final CareerPremiumProductController? premiumProduct;
  final CareerPremiumPurchaseController? premiumPurchase;
  final RazorpayCareerPremiumController? razorpayPremium;
  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context)!;
    if (existingReading != null) {
      return Container(
        padding: const EdgeInsets.all(AppSpacing.md),
        decoration: BoxDecoration(
          color: const Color(0xFF0B2626),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: const Color(0xFFD6B15A).withValues(alpha: .45),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'CAREER READING',
              style: TextStyle(
                color: Color(0xFFD6B15A),
                fontSize: 11,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: AppSpacing.sm),
            const Text(
              'Your personalized Career Reading is ready',
              style: TextStyle(
                color: Color(0xFFF7F4EC),
                fontSize: 22,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: AppSpacing.xs),
            const Text(
              'Explore your career forecast, upcoming career windows, and personalized timing insights.',
              style: TextStyle(color: Color(0xFFA8B7B4)),
            ),
            const SizedBox(height: AppSpacing.sm),
            const Row(
              children: [
                Icon(Icons.auto_awesome, color: Color(0xFFD6B15A), size: 16),
                SizedBox(width: 6),
                Text(
                  'Career Premium unlocked',
                  style: TextStyle(color: Color(0xFFD6B15A), fontSize: 12),
                ),
              ],
            ),
            const SizedBox(height: AppSpacing.sm),
            FilledButton(
              onPressed: () => context.pushNamed(
                'reading-detail',
                pathParameters: {'id': existingReading!.readingId},
              ),
              style: FilledButton.styleFrom(
                backgroundColor: const Color(0xFF35B9AC),
                foregroundColor: const Color(0xFF061A1A),
              ),
              child: const Text('VIEW CAREER READING →'),
            ),
          ],
        ),
      );
    }
    if (generation.eligibilityState == CareerEligibilityState.loading) {
      return AppCard(
        child: Semantics(
          container: true,
          excludeSemantics: true,
          label: t.checkingCareerReadingAvailability,
          liveRegion: true,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(t.checkingCareerReadingAvailability),
              const SizedBox(height: AppSpacing.sm),
              const LinearProgressIndicator(),
            ],
          ),
        ),
      );
    }
    if (generation.eligibilityState == CareerEligibilityState.ineligible) {
      if (premiumProduct != null) {
        return CareerPremiumPaywall(
          embedded: true,
          productController: premiumProduct!,
          hasAccess: false,
          entitlementMode: generation.eligibilityMode,
          purchaseMode: generation.purchaseMode,
          purchaseController: premiumPurchase,
          razorpayController: razorpayPremium,
          razorpayState: generation.activeBirthProfileId == null
              ? null
              : razorpayPremium?.stateFor(generation.activeBirthProfileId!),
          onRazorpayStart: generation.activeBirthProfileId == null
              ? null
              : () => razorpayPremium?.start(
                  birthProfileId: generation.activeBirthProfileId!,
                ),
          onRazorpayRecover: generation.activeBirthProfileId == null
              ? null
              : () => razorpayPremium?.recover(
                  birthProfileId: generation.activeBirthProfileId!,
                ),
          onRazorpayReset: generation.activeBirthProfileId == null
              ? null
              : () => razorpayPremium?.returnToPaywall(
                  birthProfileId: generation.activeBirthProfileId!,
                ),
          onSubscribePressed: premiumPurchase?.startPurchase ?? () {},
          onContinuePressed: generation.generate,
          onBackHomePressed: () => context.go('/home'),
        );
      }
      return AppCard(
        child: Semantics(
          container: true,
          label: t.careerReadingProfileUnavailable,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(Icons.info_outline),
              const SizedBox(width: AppSpacing.sm),
              Expanded(child: Text(t.careerReadingProfileUnavailable)),
            ],
          ),
        ),
      );
    }
    if (generation.eligibilityState == CareerEligibilityState.error) {
      return AppCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t.careerAvailabilityUnavailable),
            TextButton(
              onPressed: generation.refreshEligibility,
              child: Text(t.retry),
            ),
          ],
        ),
      );
    }
    final busy = generation.generationState == CareerGenerationState.generating;
    return AppCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (generation.eligibilityState == CareerEligibilityState.eligible)
            const Text(
              'Career Premium Active',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          if (generation.eligibilityState == CareerEligibilityState.eligible)
            const SizedBox(height: AppSpacing.xs),
          Text(t.careerReadingEntryBody),
          const SizedBox(height: AppSpacing.sm),
          if (busy) ...[
            Semantics(
              liveRegion: true,
              label: t.generatingCareerReading,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(t.generatingCareerReading),
                  const SizedBox(height: AppSpacing.sm),
                  const LinearProgressIndicator(),
                ],
              ),
            ),
          ] else if (generation.generationState == CareerGenerationState.error)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(t.careerGenerationFailed),
                const SizedBox(height: AppSpacing.sm),
                FilledButton(
                  onPressed: generation.canGenerate
                      ? generation.generate
                      : null,
                  child: Text(t.tryAgain),
                ),
              ],
            )
          else
            FilledButton(
              onPressed: generation.canGenerate ? generation.generate : null,
              child: Text(t.generateCareerReading),
            ),
        ],
      ),
    );
  }
}

class _ReadingCard extends StatelessWidget {
  const _ReadingCard({required this.reading});
  final ReadingSummary reading;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context)!;
    final date = DateFormat.yMMMd().add_jm().format(
      DateTime.parse(reading.createdAt).toLocal(),
    );
    return Semantics(
      label: '${t.careerReading}, $date',
      button: true,
      child: Material(
        color: const Color(0xFF0B2626),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(
            color: const Color(0xFFD6B15A).withValues(alpha: .35),
          ),
        ),
        child: ListTile(
          contentPadding: const EdgeInsets.symmetric(
            horizontal: AppSpacing.md,
            vertical: AppSpacing.xs,
          ),
          title: Text(
            t.careerReading,
            style: const TextStyle(color: Color(0xFFF7F4EC)),
          ),
          subtitle: Text(
            '${t.createdOn}: $date',
            style: const TextStyle(color: Color(0xFFA8B7B4)),
          ),
          trailing: const Icon(Icons.chevron_right, color: Color(0xFFD6B15A)),
          onTap: () => context.pushNamed(
            'reading-detail',
            pathParameters: {'id': reading.readingId},
          ),
        ),
      ),
    );
  }
}

class ReadingDetailScreen extends StatefulWidget {
  const ReadingDetailScreen({
    super.key,
    required this.controller,
    this.generation,
    this.careerExplanationLanguage,
    this.onViewed,
    required this.readingId,
  });
  final ReadingController controller;
  final CareerReadingGenerationController? generation;
  final CareerExplanationLanguageController? careerExplanationLanguage;
  final Future<void> Function(String readingId)? onViewed;
  final String readingId;

  @override
  State<ReadingDetailScreen> createState() => _ReadingDetailScreenState();
}

class _ReadingDetailScreenState extends State<ReadingDetailScreen> {
  bool _viewRecorded = false;
  String? _selectedGeneratedReadingId;

  @override
  void initState() {
    super.initState();
    widget.generation?.addListener(_onGenerationChanged);
    if (widget.controller.detail?.readingId == widget.readingId) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) widget.controller.loadDetail(widget.readingId);
    });
  }

  @override
  void didUpdateWidget(covariant ReadingDetailScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.generation != widget.generation) {
      oldWidget.generation?.removeListener(_onGenerationChanged);
      widget.generation?.addListener(_onGenerationChanged);
    }
    if (oldWidget.readingId != widget.readingId) {
      _viewRecorded = false;
      _selectedGeneratedReadingId = null;
      if (widget.controller.detail?.readingId != widget.readingId) {
        widget.controller.loadDetail(widget.readingId);
      }
    }
  }

  void _onGenerationChanged() {
    final generation = widget.generation;
    final readingId = generation?.createdReadingId;
    if (generation?.generationState != CareerGenerationState.success ||
        readingId == null ||
        readingId == widget.readingId ||
        readingId == _selectedGeneratedReadingId) {
      return;
    }
    _selectedGeneratedReadingId = readingId;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || ModalRoute.of(context)?.isCurrent != true) return;
      context.replaceNamed('reading-detail', pathParameters: {'id': readingId});
    });
  }

  @override
  void dispose() {
    widget.generation?.removeListener(_onGenerationChanged);
    super.dispose();
  }

  void _recordViewWhenDisplayed() {
    if (_viewRecorded) return;
    _viewRecorded = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      widget.onViewed?.call(widget.readingId).catchError((_) {});
    });
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.controller,
    builder: (context, child) {
      final t = AppLocalizations.of(context)!;
      final isLoaded =
          widget.controller.detailState == ReadingDetailState.loaded &&
          widget.controller.detail != null;
      if (isLoaded) _recordViewWhenDisplayed();
      return Scaffold(
        backgroundColor: _CareerReadingColors.midnight,
        appBar: AppBar(
          backgroundColor: _CareerReadingColors.midnight,
          foregroundColor: _CareerReadingColors.alabaster,
          surfaceTintColor: Colors.transparent,
          title: isLoaded
              ? const Text('Career Timing Forecast')
              : Text(t.careerReading),
        ),
        body: SafeArea(
          child: _DetailBody(
            controller: widget.controller,
            generation: widget.generation,
            careerExplanationLanguage: widget.careerExplanationLanguage,
            readingId: widget.readingId,
          ),
        ),
      );
    },
  );
}

class _DetailBody extends StatelessWidget {
  const _DetailBody({
    required this.controller,
    this.generation,
    this.careerExplanationLanguage,
    required this.readingId,
  });
  final ReadingController controller;
  final CareerReadingGenerationController? generation;
  final CareerExplanationLanguageController? careerExplanationLanguage;
  final String readingId;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context)!;
    if (controller.detailState == ReadingDetailState.initial ||
        controller.detailState == ReadingDetailState.loading) {
      return const LoadingState();
    }
    final detail = controller.detail;
    if (controller.detailState != ReadingDetailState.loaded || detail == null) {
      return ErrorState(
        title: 'Couldn\'t load your reading',
        message: t.readingUnavailable,
        onRetry: () => controller.loadDetail(readingId),
        retryLabel: t.retry,
      );
    }
    final language = careerExplanationLanguage;
    if (language == null) {
      return _CareerReadingDetail(detail: detail, generation: generation);
    }
    return ListenableBuilder(
      listenable: language,
      builder: (context, child) => _CareerReadingDetail(
        detail: detail,
        generation: generation,
        copy: CareerReadingPresentationCopy(language.language),
      ),
    );
  }
}

class _CareerReadingDetail extends StatelessWidget {
  const _CareerReadingDetail({
    required this.detail,
    this.generation,
    this.copy = const CareerReadingPresentationCopy(
      CareerExplanationLanguage.english,
    ),
  });
  final ReadingDetail detail;
  final CareerReadingGenerationController? generation;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) {
    final displayTiming = resolveCareerDisplayTiming(detail);
    final calibrated = detail.calibratedContent;
    final hasCalibrationContext =
        calibrated != null && calibrated.sections.isNotEmpty;
    final insights =
        detail.insights
            .where((insight) => insight.status != 'NOT_APPLICABLE')
            .toList()
          ..sort(
            (left, right) =>
                left.displayPriority.compareTo(right.displayPriority),
          );
    final createdAt = DateFormat.yMMMd().add_jm().format(
      DateTime.parse(detail.createdAt).toLocal(),
    );
    final structuredCalibration =
        detail.calibrationContext ??
        insights
            .map((insight) => insight.calibrationContext)
            .whereType<CareerInsightCalibrationContext>()
            .map(
              (context) => context.calibrationLevel == null
                  ? null
                  : CareerReadingCalibrationSummary(
                      calibrationLevel: context.calibrationLevel!,
                      eventCount: context.eventCount,
                    ),
            )
            .whereType<CareerReadingCalibrationSummary>()
            .firstOrNull;

    return ColoredBox(
      color: _CareerReadingColors.midnight,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(20, 16, 20, 40),
        children: [
          Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 680),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _CareerReadingHero(
                    createdAt: createdAt,
                    hasCalibrationContext: hasCalibrationContext,
                  ),
                  const SizedBox(height: 22),
                  _CareerForecastOverview(
                    periods: displayTiming.legacyPeriod == null
                        ? const []
                        : [displayTiming.legacyPeriod!],
                    careerTiming: displayTiming.canonical,
                    content: detail.content,
                    readingInstant: detail.readingInstant,
                    copy: copy,
                  ),
                  if (structuredCalibration != null) ...[
                    const SizedBox(height: 18),
                    _CareerHistorySummary(
                      summary: structuredCalibration,
                      copy: copy,
                    ),
                    const SizedBox(height: 8),
                    _UpdateCareerHistoryAction(
                      hasNoHistory:
                          structuredCalibration.calibrationLevel == 'NONE',
                    ),
                  ],
                  const SizedBox(height: 18),
                  _DetailedCareerAstrology(
                    insights: insights,
                    detail: detail,
                    calibrated: calibrated,
                    copy: copy,
                    periods: displayTiming.legacyPeriod == null
                        ? const []
                        : [displayTiming.legacyPeriod!],
                    careerTiming: displayTiming.canonical,
                  ),
                  if (generation != null &&
                      generation!.activeBirthProfileId ==
                          detail.birthProfileId) ...[
                    const SizedBox(height: 22),
                    ListenableBuilder(
                      listenable: generation!,
                      builder: (context, child) =>
                          _GenerateUpdatedReadingAction(
                            generation: generation!,
                          ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Customer-facing projection of an already saved, server-authoritative
/// forecast. This only orders and labels persisted periods; it never derives
/// a timing window or changes its dates.
class _CareerForecastOverview extends StatelessWidget {
  const _CareerForecastOverview({
    required this.periods,
    required this.careerTiming,
    required this.content,
    required this.readingInstant,
    required this.copy,
  });

  final List<CareerTimingPeriod> periods;
  final CareerTimingDto? careerTiming;
  final ReadingContent content;
  final String readingInstant;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) {
    final resolved = resolveCareerTiming(careerTiming);
    if (resolved.isCanonical) {
      return _CanonicalCareerTimeline(timing: resolved.canonical!);
    }
    final anchor = DateTime.tryParse(readingInstant)?.toUtc();
    final ordered = [...periods]
      ..sort((a, b) => a.startDate.compareTo(b.startDate));
    final active = anchor == null
        ? const <CareerTimingPeriod>[]
        : ordered.where((period) => _isActive(period, anchor)).toList();
    final future = anchor == null
        ? ordered
        : ordered.where((period) => _startsAfter(period, anchor)).toList();
    final primary = active.isNotEmpty
        ? active.first
        : future.isEmpty
        ? null
        : future.first;
    final otherFuture = future
        .where((period) => period != primary)
        .take(2)
        .toList(growable: false);
    final phase = customerFacingCareerPhase(content);
    final hinglish = copy.isHinglish;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (phase != null) ...[
          const _CareerReadingSectionLabel('CURRENT CAREER PHASE'),
          const SizedBox(height: 8),
          _ForecastCard(child: Text(phase, style: _CareerReadingText.body)),
          const SizedBox(height: 16),
        ],
        _CareerReadingSectionLabel(
          primary == null
              ? (hinglish ? 'CAREER TIMING' : 'CAREER TIMING')
              : active.isNotEmpty
              ? (hinglish ? 'ABHI KA SUPPORT PERIOD' : 'CURRENT CAREER WINDOW')
              : (hinglish
                    ? 'NEXT STRONGER CAREER WINDOW'
                    : 'NEXT STRONGER CAREER WINDOW'),
        ),
        const SizedBox(height: 8),
        if (primary == null)
          _ForecastCard(
            child: Text(
              hinglish
                  ? 'Abhi ya aage ke liye koi concentrated Career timing period available nahi hai.'
                  : 'No concentrated current or upcoming Career timing period is available in this reading.',
              style: _CareerReadingText.body,
            ),
          )
        else
          _PrimaryForecastCard(
            period: primary,
            active: active.isNotEmpty,
            copy: copy,
          ),
        if (otherFuture.isNotEmpty) ...[
          const SizedBox(height: 16),
          _CareerReadingSectionLabel(
            hinglish
                ? 'AUR UPCOMING SUPPORT PERIODS'
                : 'OTHER UPCOMING SUPPORTIVE PERIODS',
          ),
          const SizedBox(height: 8),
          _ForecastCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (var index = 0; index < otherFuture.length; index++) ...[
                  _CompactForecastPeriod(
                    period: otherFuture[index],
                    copy: copy,
                  ),
                  if (index < otherFuture.length - 1)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 11),
                      child: Divider(color: _CareerReadingColors.cardBorder),
                    ),
                ],
              ],
            ),
          ),
        ],
        if (primary != null) ...[
          if (customerFacingCareerPeriodMeaning(primary) != null) ...[
            const SizedBox(height: 16),
            const _CareerReadingSectionLabel('WHAT THIS CAN MEAN'),
            const SizedBox(height: 8),
            _ForecastCard(
              child: Text(copy.forecastMeaning, style: _CareerReadingText.body),
            ),
          ],
          const SizedBox(height: 16),
          const _CareerReadingSectionLabel('WHAT TO DO'),
          const SizedBox(height: 8),
          _ForecastCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final action in copy.forecastActions)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Text('• $action', style: _CareerReadingText.body),
                  ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  bool _isActive(CareerTimingPeriod period, DateTime anchor) {
    final start = DateTime.tryParse(period.startDate)?.toUtc();
    final end = DateTime.tryParse(period.endDate)?.toUtc();
    return start != null &&
        end != null &&
        !anchor.isBefore(start) &&
        !anchor.isAfter(end);
  }

  bool _startsAfter(CareerTimingPeriod period, DateTime anchor) {
    final start = DateTime.tryParse(period.startDate)?.toUtc();
    return start != null && start.isAfter(anchor);
  }
}

class _CanonicalCareerTimeline extends StatelessWidget {
  const _CanonicalCareerTimeline({required this.timing});
  final CareerTimingDto timing;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const _CareerReadingSectionLabel('CAREER TIMELINE'),
      const SizedBox(height: 8),
      if (timing.periods.isEmpty)
        const _ForecastCard(
          child: Text(
            'No current or upcoming Career timing period is available in this reading.',
            style: _CareerReadingText.body,
          ),
        )
      else
        for (var index = 0; index < timing.periods.length; index++) ...[
          _CanonicalCareerPeriodCard(period: timing.periods[index]),
          if (index < timing.periods.length - 1) const SizedBox(height: 12),
        ],
    ],
  );
}

class _CanonicalCareerPeriodCard extends StatelessWidget {
  const _CanonicalCareerPeriodCard({required this.period});
  final CareerTimingPeriodDto period;

  @override
  Widget build(BuildContext context) => _ForecastCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(period.label, style: _CareerReadingText.itemTitle),
        const SizedBox(height: 5),
        Text(
          _dateRange(
            period.start.toIso8601String(),
            period.end.toIso8601String(),
          ),
          style: _CareerReadingText.body,
        ),
        if (period.strongestWindow case final strongest?) ...[
          const SizedBox(height: 14),
          Text(strongest.label, style: _CareerReadingText.source),
          const SizedBox(height: 5),
          Text(
            _dateRange(
              strongest.start.toIso8601String(),
              strongest.end.toIso8601String(),
            ),
            style: _CareerReadingText.meta,
          ),
        ],
      ],
    ),
  );
}

class _PrimaryForecastCard extends StatelessWidget {
  const _PrimaryForecastCard({
    required this.period,
    required this.active,
    required this.copy,
  });
  final CareerTimingPeriod period;
  final bool active;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) {
    final formatter = CareerEvidenceFormatter(copy);
    final reasons = period.whyItems
        .map(formatter.customerText)
        .where((item) => item.trim().isNotEmpty)
        .take(4)
        .toList(growable: false);
    return _ForecastCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            _dateRange(period.startDate, period.endDate),
            style: _CareerReadingText.itemTitle,
          ),
          const SizedBox(height: 9),
          Text(
            active
                ? (copy.isHinglish ? 'Abhi active' : 'Active now')
                : (copy.isHinglish ? 'Upcoming' : 'Upcoming'),
            style: _CareerReadingText.source,
          ),
          if (customerFacingCareerPeriodMeaning(period)
              case final meaning?) ...[
            const SizedBox(height: 7),
            Text(meaning, style: _CareerReadingText.body),
          ],
          if (reasons.isNotEmpty) ...[
            const SizedBox(height: 14),
            Text(
              copy.isHinglish ? 'Yeh window kyun' : 'Why this window',
              style: _CareerReadingText.source,
            ),
            const SizedBox(height: 7),
            for (final reason in reasons)
              Padding(
                padding: const EdgeInsets.only(bottom: 5),
                child: Text('• $reason', style: _CareerReadingText.meta),
              ),
          ],
        ],
      ),
    );
  }
}

class _CompactForecastPeriod extends StatelessWidget {
  const _CompactForecastPeriod({required this.period, required this.copy});
  final CareerTimingPeriod period;
  final CareerReadingPresentationCopy copy;
  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        _dateRange(period.startDate, period.endDate),
        style: _CareerReadingText.itemTitle,
      ),
      if (_secondaryReason() case final reason?) ...[
        const SizedBox(height: 5),
        Text(reason, style: _CareerReadingText.meta),
      ],
    ],
  );

  String? _secondaryReason() {
    final formatter = CareerEvidenceFormatter(copy);
    if (period.whyItems.isNotEmpty) {
      return formatter.customerText(period.whyItems.first);
    }
    return copy.isHinglish
        ? 'Ek alag Dasha aur transit combination se milne wala secondary Career-support period.'
        : 'A secondary Career-supportive period driven by a different Dasha and transit combination.';
  }
}

class _ForecastCard extends StatelessWidget {
  const _ForecastCard({required this.child});
  final Widget child;
  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: _CareerReadingColors.surface,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: _CareerReadingColors.goldBorder),
    ),
    child: child,
  );
}

class _DetailedCareerAstrology extends StatelessWidget {
  const _DetailedCareerAstrology({
    required this.insights,
    required this.detail,
    required this.calibrated,
    required this.copy,
    required this.periods,
    required this.careerTiming,
  });
  final List<CareerInsight> insights;
  final ReadingDetail detail;
  final ReadingContent? calibrated;
  final CareerReadingPresentationCopy copy;
  final List<CareerTimingPeriod> periods;
  final CareerTimingDto? careerTiming;

  @override
  Widget build(BuildContext context) {
    final calibration = calibrated;
    final dashaAndTransitInsights = insights
        .where(
          (insight) =>
              insight.family == 'ACTIVE_CAREER_DASHA' ||
              insight.family == 'CURRENT_CAREER_TRANSIT',
        )
        .toList(growable: false);
    final foundationInsights = insights
        .where((insight) => insight.family == 'CAREER_FOUNDATION')
        .toList(growable: false);
    final calibrationInsights = insights
        .where(
          (insight) =>
              insight.family == 'HISTORICAL_CALIBRATION_RECURRENCE' ||
              insight.family == 'FUTURE_RECURRENCE_WINDOW',
        )
        .toList(growable: false);
    final timingEvidenceInsights = insights
        .where(
          (insight) =>
              !dashaAndTransitInsights.contains(insight) &&
              !foundationInsights.contains(insight) &&
              !calibrationInsights.contains(insight),
        )
        .toList(growable: false);
    return Material(
      color: Colors.transparent,
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          tilePadding: EdgeInsets.zero,
          childrenPadding: const EdgeInsets.only(top: 12),
          iconColor: _CareerReadingColors.gold,
          collapsedIconColor: _CareerReadingColors.slate,
          title: const Text(
            'VIEW DETAILED ASTROLOGY',
            style: _CareerReadingText.eyebrow,
          ),
          children: [
            _DetailedAstrologyGroup(
              title: 'Timing Evidence',
              children: [
                if (resolveCareerTiming(careerTiming).isCanonical)
                  _CanonicalTimingEvidenceSection(
                    timing: resolveCareerTiming(careerTiming).canonical!,
                  )
                else if (periods.isNotEmpty)
                  _SavedCareerTimingEvidenceSection(
                    periods: periods,
                    copy: copy,
                  ),
                if (timingEvidenceInsights.isNotEmpty) ...[
                  if (periods.isNotEmpty) const SizedBox(height: 16),
                  _CareerInsightExperience(
                    insights: timingEvidenceInsights,
                    copy: copy,
                  ),
                ],
              ],
            ),
            _DetailedAstrologyGroup(
              title: 'Dasha & Transit',
              children: [
                if (dashaAndTransitInsights.isNotEmpty)
                  _CareerInsightExperience(
                    insights: dashaAndTransitInsights,
                    copy: copy,
                  ),
                if (_CareerTimingSection.hasContent(insights)) ...[
                  if (dashaAndTransitInsights.isNotEmpty)
                    const SizedBox(height: 16),
                  _CareerTimingSection(insights: insights, copy: copy),
                ],
              ],
            ),
            _DetailedAstrologyGroup(
              title: 'D1 / Career Foundation',
              children: [
                if (foundationInsights.isNotEmpty)
                  _CareerInsightExperience(
                    insights: foundationInsights,
                    copy: copy,
                  )
                else if (detail.content.sections.isNotEmpty)
                  _CareerReadingContentSections(
                    content: detail.content,
                    copy: copy,
                  ),
                if (detail.careerEvidenceSynthesis != null) ...[
                  if (foundationInsights.isNotEmpty ||
                      detail.content.sections.isNotEmpty)
                    const SizedBox(height: 16),
                  _CareerEvidenceSynthesisSection(
                    synthesis: detail.careerEvidenceSynthesis!,
                    copy: copy,
                  ),
                ],
              ],
            ),
            _DetailedAstrologyGroup(
              title: 'Ashtakavarga',
              children: [
                if (detail.careerAshtakavargaStructure != null)
                  _CareerAshtakavargaStructureSection(
                    structure: detail.careerAshtakavargaStructure!,
                    copy: copy,
                  ),
                if (detail.careerAshtakavargaCorroboration != null &&
                    detail.careerEvidenceSynthesis == null) ...[
                  if (detail.careerAshtakavargaStructure != null)
                    const SizedBox(height: 16),
                  _CareerAshtakavargaCorroborationSection(
                    corroboration: detail.careerAshtakavargaCorroboration!,
                    copy: copy,
                  ),
                ],
              ],
            ),
            _DetailedAstrologyGroup(
              title: 'D10 Career Analysis',
              children: [
                if (detail.careerD10Structure != null)
                  _CareerD10StructureSection(
                    structure: detail.careerD10Structure!,
                    copy: copy,
                  ),
                if (detail.careerD10Corroboration != null) ...[
                  if (detail.careerD10Structure != null)
                    const SizedBox(height: 16),
                  _CareerD10CorroborationSection(
                    corroboration: detail.careerD10Corroboration!,
                    copy: copy,
                  ),
                ],
              ],
            ),
            _DetailedAstrologyGroup(
              title: 'Calibration',
              children: [
                if (calibrationInsights.isNotEmpty)
                  _CareerInsightExperience(
                    insights: calibrationInsights,
                    copy: copy,
                  ),
                if (calibration != null && calibration.sections.isNotEmpty) ...[
                  if (calibrationInsights.isNotEmpty)
                    const SizedBox(height: 16),
                  _CareerReadingContentSections(
                    content: calibration,
                    copy: copy,
                  ),
                ],
                if (_hasCalculationNote(calibration)) ...[
                  if (calibrationInsights.isNotEmpty ||
                      calibration!.sections.isNotEmpty)
                    const SizedBox(height: 16),
                  _TechnicalNote(content: calibration!),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _CanonicalTimingEvidenceSection extends StatelessWidget {
  const _CanonicalTimingEvidenceSection({required this.timing});
  final CareerTimingDto timing;

  @override
  Widget build(BuildContext context) {
    final strongest = timing.current?.refinement ?? timing.next?.refinement;
    if (strongest == null) {
      return const Text(
        'No additional timing evidence summary is available.',
        style: _CareerReadingText.meta,
      );
    }
    final evidence = strongest.evidence.values;
    final rows = <String>[
      if (evidence['pd'] case final String value) 'Dasha support · $value',
      if (evidence['d10'] case final String value) 'D10 confirmation · $value',
      if (evidence['jupiter'] case final String value)
        'Jupiter confirmation · $value',
      if (evidence['saturn'] case final String value)
        'Saturn confirmation · $value',
      if (evidence['ashtakavarga'] case final String value)
        'Ashtakavarga context · $value',
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: rows
          .map((row) => Text(row, style: _CareerReadingText.meta))
          .toList(growable: false),
    );
  }
}

class _DetailedAstrologyGroup extends StatelessWidget {
  const _DetailedAstrologyGroup({required this.title, required this.children});

  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => ExpansionTile(
    tilePadding: const EdgeInsets.symmetric(horizontal: 2),
    childrenPadding: const EdgeInsets.fromLTRB(2, 4, 2, 14),
    iconColor: _CareerReadingColors.gold,
    collapsedIconColor: _CareerReadingColors.slate,
    title: Text(title, style: _CareerReadingText.itemTitle),
    children: children.isEmpty
        ? const [
            Padding(
              padding: EdgeInsets.only(bottom: 4),
              child: Text(
                'No saved detail is available for this section.',
                style: _CareerReadingText.meta,
              ),
            ),
          ]
        : children,
  );
}

class _CareerEvidenceSynthesisSection extends StatelessWidget {
  const _CareerEvidenceSynthesisSection({
    required this.synthesis,
    required this.copy,
  });
  final CareerEvidenceSynthesis synthesis;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) {
    final paragraphs = <String>[
      copy.synthesisFoundation(),
      if (synthesis.h10Sav != null)
        copy.synthesisAshtakavarga(synthesis.h10Sav!),
      if (copy
          .synthesisTiming(
            activeDasha: synthesis.activeDasha,
            currentTransit: synthesis.currentTransit,
            concurrent: synthesis.concurrent,
            limited: synthesis.limited,
          )
          .isNotEmpty)
        copy.synthesisTiming(
          activeDasha: synthesis.activeDasha,
          currentTransit: synthesis.currentTransit,
          concurrent: synthesis.concurrent,
          limited: synthesis.limited,
        ),
      if (synthesis.calibrationLevel != null &&
          copy
              .synthesisCalibration(
                synthesis.calibrationLevel!,
                synthesis.calibrationEventCount,
              )
              .isNotEmpty)
        copy.synthesisCalibration(
          synthesis.calibrationLevel!,
          synthesis.calibrationEventCount,
        ),
      if (synthesis.hasFutureRecurrence) copy.synthesisFutureRecurrence,
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _CareerReadingSectionLabel(
          copy.isHinglish
              ? 'CAREER KA OVERALL PICTURE'
              : 'YOUR OVERALL CAREER PICTURE',
        ),
        const SizedBox(height: 8),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(15),
          decoration: BoxDecoration(
            color: _CareerReadingColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: _CareerReadingColors.goldBorder),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (var index = 0; index < paragraphs.length; index++) ...[
                Text(paragraphs[index], style: _CareerReadingText.body),
                if (index < paragraphs.length - 1) const SizedBox(height: 10),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _CareerAshtakavargaCorroborationSection extends StatelessWidget {
  const _CareerAshtakavargaCorroborationSection({
    required this.corroboration,
    required this.copy,
  });

  final CareerAshtakavargaCorroboration corroboration;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const _CareerReadingSectionLabel('ASHTAKAVARGA CAREER CONTEXT'),
      const SizedBox(height: 8),
      Container(
        width: double.infinity,
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(
          color: _CareerReadingColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: _CareerReadingColors.goldBorder),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              copy.ashtakavargaCorroboration(corroboration.h10.sav!),
              style: _CareerReadingText.body,
            ),
            const SizedBox(height: 10),
            Text(
              copy.ashtakavargaCorroborationLimitation,
              style: _CareerReadingText.meta,
            ),
          ],
        ),
      ),
    ],
  );
}

class _CareerAshtakavargaStructureSection extends StatelessWidget {
  const _CareerAshtakavargaStructureSection({
    required this.structure,
    required this.copy,
  });

  final CareerAshtakavargaStructure structure;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[
      if (structure.h10 != null)
        _AshtakavargaStructureRow(
          label: copy.house(structure.h10!.house),
          value: _sav(structure.h10!.sav),
        ),
      if (structure.h10Lord != null)
        _AshtakavargaStructureRow(
          label: '10th ${copy.isHinglish ? 'Bhav' : 'House'} Lord',
          value: copy.planet(structure.h10Lord!.planet),
          detail: _placedIn(copy, structure.h10Lord!),
        ),
      if (structure.h7 != null)
        _AshtakavargaStructureRow(
          label: copy.house(structure.h7!.house),
          value: _sav(structure.h7!.sav),
        ),
      if (structure.h7Lord != null)
        _AshtakavargaStructureRow(
          label: '7th ${copy.isHinglish ? 'Bhav' : 'House'} Lord',
          value: copy.planet(structure.h7Lord!.planet),
          detail: _placedIn(copy, structure.h7Lord!),
        ),
      if (structure.tenthFromH10Lord != null)
        _AshtakavargaStructureRow(
          label: '10th from 10th ${copy.isHinglish ? 'Bhav' : 'House'} Lord',
          value: copy.house(structure.tenthFromH10Lord!.house),
          detail: _sav(structure.tenthFromH10Lord!.sav),
        ),
    ];
    if (rows.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const _CareerReadingSectionLabel('CAREER ASHTAKAVARGA STRUCTURE'),
        const SizedBox(height: 8),
        Text(copy.ashtakavargaStructureIntro, style: _CareerReadingText.body),
        const SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.fromLTRB(15, 8, 15, 8),
          decoration: BoxDecoration(
            color: _CareerReadingColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: _CareerReadingColors.cardBorder),
          ),
          child: Column(children: rows),
        ),
        const SizedBox(height: 10),
        Text(copy.ashtakavargaStructureNote, style: _CareerReadingText.meta),
      ],
    );
  }

  String _sav(int? value) =>
      value == null ? 'SAV unavailable' : 'SAV score: $value';

  String _placedIn(
    CareerReadingPresentationCopy copy,
    CareerAshtakavargaLordFact fact,
  ) {
    final suffix = _sav(fact.houseSav);
    return '${copy.isHinglish ? 'Placed in' : 'Placed in'} ${copy.house(fact.house)} · $suffix';
  }
}

class _CareerD10StructureSection extends StatelessWidget {
  const _CareerD10StructureSection({
    required this.structure,
    required this.copy,
  });
  final CareerD10Structure structure;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[
      _D10StructureRow(
        label: 'D10 ${copy.isHinglish ? 'Lagna' : 'Ascendant'}',
        value: structure.lagna.sign.englishName,
        details: _houseDetails(structure.lagna),
      ),
      _D10StructureRow(
        label: 'D10 10th ${copy.isHinglish ? 'Bhav' : 'House'}',
        value: structure.tenthHouse.sign.englishName,
        details: _houseDetails(structure.tenthHouse),
      ),
      _D10StructureRow(
        label: copy.planet('Saturn'),
        value:
            '${copy.house(structure.shani.house)} · ${structure.shani.sign.englishName}',
        details: _planetDetails(structure),
      ),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const _CareerReadingSectionLabel('D10 SNAPSHOT'),
        const SizedBox(height: 8),
        Text(copy.d10StructureIntro, style: _CareerReadingText.body),
        const SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.fromLTRB(15, 8, 15, 8),
          decoration: BoxDecoration(
            color: _CareerReadingColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: _CareerReadingColors.cardBorder),
          ),
          child: Column(children: rows),
        ),
      ],
    );
  }

  List<String> _houseDetails(CareerD10HouseFact value) {
    final lines = <String>[];
    if (value.lord != null && value.lordHouse != null) {
      lines.add(
        '${copy.isHinglish ? 'House lord' : 'House lord'} ${copy.planet(value.lord!)} · ${copy.isHinglish ? 'placed in' : 'placed in'} ${copy.house(value.lordHouse!)}',
      );
    }
    for (final occupant in value.occupants) {
      lines.add('${copy.planet(occupant.planet)} · Placed in this house');
    }
    for (final aspect in value.aspectsReceived) {
      lines.add(
        copy.isHinglish
            ? '${copy.planet(aspect.planet)} ki drishti is Bhav par pad rahi hai.'
            : '${copy.planet(aspect.planet)} aspects this house.',
      );
    }
    return lines;
  }

  List<String> _planetDetails(CareerD10Structure value) {
    final lines = <String>[];
    if (value.shani.degree != null) {
      lines.add('${value.shani.degree!.toStringAsFixed(2)}°');
    }
    if (value.shani.retrograde == true) {
      lines.add(copy.isHinglish ? 'Vakri' : 'Retrograde');
    }
    for (final planet in value.shaniConjunctions) {
      lines.add('With ${copy.planet(planet.planet)}');
    }
    for (final aspect in value.shaniAspectsToHouses) {
      lines.add('Drishti: ${copy.house(aspect.house)}');
    }
    return lines;
  }
}

class _CareerD10CorroborationSection extends StatelessWidget {
  const _CareerD10CorroborationSection({
    required this.corroboration,
    required this.copy,
  });

  final CareerD10Corroboration corroboration;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const _CareerReadingSectionLabel('D10 CAREER THEMES'),
      const SizedBox(height: 8),
      Text(copy.d10ThemesIntro, style: _CareerReadingText.body),
      const SizedBox(height: 12),
      Container(
        width: double.infinity,
        padding: const EdgeInsets.all(15),
        decoration: BoxDecoration(
          color: _CareerReadingColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: _CareerReadingColors.goldBorder),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (
              var index = 0;
              index < corroboration.themes.length;
              index++
            ) ...[
              Text(
                _sentence(corroboration.themes[index]),
                style: _CareerReadingText.body,
              ),
              if (index < corroboration.themes.length - 1)
                const SizedBox(height: 10),
            ],
            const SizedBox(height: 12),
            Text(copy.d10ThemesLimitation, style: _CareerReadingText.meta),
          ],
        ),
      ),
    ],
  );

  String _sentence(CareerD10Theme theme) =>
      copy.d10Theme(theme.theme, theme.supportingFactors.first.planet);
}

class _D10StructureRow extends StatelessWidget {
  const _D10StructureRow({
    required this.label,
    required this.value,
    required this.details,
  });
  final String label;
  final String value;
  final List<String> details;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 7),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: _CareerReadingText.source),
        const SizedBox(height: 3),
        Text(value, style: _CareerReadingText.itemTitle),
        for (final detail in details) ...[
          const SizedBox(height: 3),
          Text(detail, style: _CareerReadingText.meta),
        ],
      ],
    ),
  );
}

class _AshtakavargaStructureRow extends StatelessWidget {
  const _AshtakavargaStructureRow({
    required this.label,
    required this.value,
    this.detail,
  });
  final String label;
  final String value;
  final String? detail;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 7),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: _CareerReadingText.source),
        const SizedBox(height: 3),
        Text(value, style: _CareerReadingText.itemTitle),
        if (detail != null) ...[
          const SizedBox(height: 3),
          Text(detail!, style: _CareerReadingText.meta),
        ],
      ],
    ),
  );
}

class _GenerateUpdatedReadingAction extends StatelessWidget {
  const _GenerateUpdatedReadingAction({required this.generation});

  final CareerReadingGenerationController generation;

  @override
  Widget build(BuildContext context) {
    if (generation.eligibilityState != CareerEligibilityState.eligible) {
      return const SizedBox.shrink();
    }
    final generating =
        generation.generationState == CareerGenerationState.generating;
    final failed = generation.generationState == CareerGenerationState.error;
    if (generating) {
      return Semantics(
        liveRegion: true,
        label: 'Generating updated Career Reading',
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: _CareerReadingColors.surface,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: _CareerReadingColors.goldBorder),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Generating updated Career Reading',
                style: TextStyle(
                  color: _CareerReadingColors.alabaster,
                  fontWeight: FontWeight.w700,
                ),
              ),
              SizedBox(height: 10),
              LinearProgressIndicator(color: _CareerReadingColors.gold),
            ],
          ),
        ),
      );
    }
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: _CareerReadingColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: _CareerReadingColors.goldBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('UPDATED READING', style: _CareerReadingText.eyebrow),
          const SizedBox(height: 7),
          const Text(
            'Generate a fresh Career reading using your current birth profile, latest timing data and updated Career history.',
            style: TextStyle(color: _CareerReadingColors.slate, height: 1.4),
          ),
          if (failed) ...[
            const SizedBox(height: 8),
            const Text(
              'The updated reading could not be generated. Please try again.',
              style: TextStyle(color: _CareerReadingColors.slate),
            ),
          ],
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: generation.canGenerate
                ? () => _confirmGeneration(context)
                : null,
            icon: const Icon(Icons.refresh_rounded, size: 18),
            label: const Text('GENERATE UPDATED READING'),
            style: OutlinedButton.styleFrom(
              foregroundColor: _CareerReadingColors.alabaster,
              side: const BorderSide(color: _CareerReadingColors.goldBorder),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _confirmGeneration(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Generate updated Career Reading?'),
        content: const Text(
          'A new Career Reading will be created using your current birth profile. Your existing reading will remain available.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Generate'),
          ),
        ],
      ),
    );
    if (confirmed == true && generation.canGenerate) {
      generation.generate();
    }
  }
}

class _CareerInsightExperience extends StatelessWidget {
  const _CareerInsightExperience({required this.insights, required this.copy});
  final List<CareerInsight> insights;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) {
    final primary = insights.first;
    final trailing = insights.skip(1).toList(growable: false);
    final reasons = trailing
        .where(
          (insight) =>
              insight.family != 'FUTURE_RECURRENCE_WINDOW' &&
              insight.family != 'HISTORICAL_CALIBRATION_RECURRENCE',
        )
        .toList(growable: false);
    final history = trailing
        .where(
          (insight) => insight.family == 'HISTORICAL_CALIBRATION_RECURRENCE',
        )
        .toList(growable: false);
    final future = trailing
        .where((insight) => insight.family == 'FUTURE_RECURRENCE_WINDOW')
        .toList(growable: false);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _CareerReadingSectionLabel(_primaryTimingLabel(primary.family)),
        const SizedBox(height: 12),
        _CareerInsightCard(insight: primary, primary: true, copy: copy),
        if (reasons.isNotEmpty) ...[
          const SizedBox(height: 16),
          _CareerReadingSectionLabel(
            copy.isHinglish
                ? 'YEH PERIOD KYUN IMPORTANT HAI'
                : 'WHY THIS PERIOD MATTERS',
          ),
          const SizedBox(height: 10),
          Container(
            decoration: BoxDecoration(
              color: _CareerReadingColors.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: _CareerReadingColors.cardBorder),
            ),
            child: Column(
              children: [
                for (var index = 0; index < reasons.length; index++) ...[
                  _CareerReasonRow(insight: reasons[index], copy: copy),
                  if (index < reasons.length - 1)
                    const Divider(
                      color: _CareerReadingColors.cardBorder,
                      height: 1,
                    ),
                ],
              ],
            ),
          ),
        ],
        if (history.isNotEmpty) ...[
          const SizedBox(height: 16),
          _CareerReadingSectionLabel(
            copy.isHinglish
                ? 'AAPKI CAREER HISTORY SE MATCH'
                : 'MATCHED WITH YOUR CAREER HISTORY',
          ),
          const SizedBox(height: 10),
          _CareerReasonRow(insight: history.first, copy: copy),
        ],
        if (future.isNotEmpty) ...[
          const SizedBox(height: 16),
          const _CareerReadingSectionLabel('UPCOMING CAREER TIMING'),
          const SizedBox(height: 10),
          _CareerInsightCard(insight: future.first, copy: copy),
        ],
      ],
    );
  }
}

class _CareerReasonRow extends StatelessWidget {
  const _CareerReasonRow({required this.insight, required this.copy});
  final CareerInsight insight;
  final CareerReadingPresentationCopy copy;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(
          Icons.auto_awesome_rounded,
          size: 16,
          color: _CareerReadingColors.gold,
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _insightFamilyLabel(insight.family),
                style: _CareerReadingText.itemTitle,
              ),
              const SizedBox(height: 3),
              Text(
                copy.insightSummary(insight.family),
                style: _CareerReadingText.meta,
              ),
              const SizedBox(height: 6),
              _CareerInsightStatusChip(status: insight.status),
              if (insight.status != 'SUPPORTED') ...[
                const SizedBox(height: 8),
                Text(copy.limitationHeading, style: _CareerReadingText.source),
                const SizedBox(height: 3),
                Text(
                  copy.caveat(insight.status),
                  style: _CareerReadingText.meta,
                ),
              ],
            ],
          ),
        ),
      ],
    ),
  );
}

String _primaryTimingLabel(String family) =>
    const {
      'CURRENT_CAREER_TRANSIT': 'CURRENT CAREER TRANSITS',
      'ACTIVE_CAREER_DASHA': 'CURRENT CAREER DASHA',
      'CONCURRENT_CAREER_TIMING': 'CAREER TIMING ALIGNMENT',
      'FUTURE_RECURRENCE_WINDOW': 'UPCOMING CAREER TIMING',
    }[family] ??
    'CAREER INSIGHT';

class _CareerTimingSection extends StatelessWidget {
  const _CareerTimingSection({required this.insights, required this.copy});
  final List<CareerInsight> insights;
  final CareerReadingPresentationCopy copy;

  static bool hasContent(List<CareerInsight> insights) => insights.any(
    (insight) =>
        insight.family == 'CURRENT_CAREER_TRANSIT' ||
        insight.timing.dashaPeriods.isNotEmpty ||
        insight.timing.transitContexts.isNotEmpty ||
        insight.timing.timingWindow != null,
  );

  @override
  Widget build(BuildContext context) {
    final dashas = <CareerDashaPeriod>[];
    final transits = <CareerTransitTiming>[];
    final windows = <(CareerTimingWindow, String?, String?)>[];
    final seen = <String>{};
    final currentTransitInsights = insights
        .where((insight) => insight.family == 'CURRENT_CAREER_TRANSIT')
        .toList(growable: false);
    for (final insight in insights) {
      for (final period in insight.timing.dashaPeriods) {
        if (seen.add(
          'dasha:${period.level}:${period.planet}:${period.start}:${period.end}',
        )) {
          dashas.add(period);
        }
      }
      if (currentTransitInsights.isEmpty ||
          insight.family == 'CURRENT_CAREER_TRANSIT') {
        for (final transit in insight.timing.transitContexts) {
          if (seen.add(
            'transit:${transit.planet}:${transit.start}:${transit.end}:${transit.natalHouseNumber}:${transit.aspectTargetHouses.join(',')}',
          )) {
            transits.add(transit);
          }
        }
      }
      final window = insight.timing.timingWindow;
      if (window != null &&
          seen.add(
            'window:${window.start}:${window.end}:${insight.timing.timingState}',
          )) {
        windows.add((
          window,
          insight.timing.timingState,
          insight.timing.lineageClassification,
        ));
      }
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const _CareerReadingSectionLabel('CAREER TIMING'),
        const SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.fromLTRB(15, 13, 15, 5),
          decoration: BoxDecoration(
            color: _CareerReadingColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: _CareerReadingColors.cardBorder),
          ),
          child: Column(
            children: [
              for (final period in dashas)
                _TimingRow(
                  title: copy.dasha(period.level),
                  value: copy.planet(period.planet),
                  date: _dateRange(period.start, period.end),
                  state: period.isCurrent ? 'Active now' : null,
                ),
              if (currentTransitInsights.isNotEmpty && transits.isEmpty)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                      copy.noCurrentCareerTransit,
                      style: _CareerReadingText.body,
                    ),
                  ),
                ),
              for (final transit in transits.take(3))
                _TimingRow(
                  title: transit.planet == null
                      ? (copy.isHinglish ? 'Current Gochar' : 'Current Transit')
                      : copy.planet(transit.planet),
                  value: transit.natalHouseNumber == null
                      ? null
                      : '${copy.isHinglish ? 'Gochar' : 'Transit'}: ${copy.house(transit.natalHouseNumber!)}',
                  date: _dateRangeOrPoint(transit.start, transit.end),
                  detail: [
                    if (transit.aspectTargetHouses.isNotEmpty)
                      '${copy.isHinglish ? 'Drishti' : 'Aspect'}: ${transit.aspectTargetHouses.map(copy.house).join(', ')}',
                    copy.transitRelevance(transit.relevanceType),
                  ].join(' · '),
                ),
              for (final window in windows)
                _TimingRow(
                  title: 'Timing Overlap',
                  date: _dateRange(window.$1.start, window.$1.end),
                  state: _timingStateLabel(
                    window.$2,
                    isCurrent: window.$1.isCurrent,
                  ),
                  detail: _lineageDetail(window.$3),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _SavedCareerTimingEvidenceSection extends StatelessWidget {
  const _SavedCareerTimingEvidenceSection({
    required this.periods,
    required this.copy,
  });

  final List<CareerTimingPeriod> periods;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) {
    final formatter = CareerEvidenceFormatter(copy);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _CareerReadingSectionLabel(
          copy.isHinglish ? 'CAREER TIMING EVIDENCE' : 'CAREER TIMING EVIDENCE',
        ),
        const SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.fromLTRB(15, 13, 15, 5),
          decoration: BoxDecoration(
            color: _CareerReadingColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: _CareerReadingColors.cardBorder),
          ),
          child: Column(
            children: [
              for (final period in periods) ...[
                Padding(
                  padding: const EdgeInsets.only(bottom: 14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _dateRange(period.startDate, period.endDate),
                        style: _CareerReadingText.itemTitle,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        formatter.evidenceState(period.evidenceState),
                        style: _CareerReadingText.source,
                      ),
                      if (period.whyItems.isNotEmpty) ...[
                        const SizedBox(height: 9),
                        Text(
                          copy.isHinglish
                              ? 'Yeh window kyun'
                              : 'Why this window',
                          style: _CareerReadingText.source,
                        ),
                        const SizedBox(height: 5),
                        for (final reason in period.whyItems)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Text(
                              '• ${formatter.customerText(reason)}',
                              style: _CareerReadingText.meta,
                            ),
                          ),
                      ],
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _TimingRow extends StatelessWidget {
  const _TimingRow({
    required this.title,
    this.value,
    required this.date,
    this.state,
    this.detail,
  });
  final String title;
  final String? value, state, detail;
  final String date;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: _CareerReadingText.source),
        if (value != null) ...[
          const SizedBox(height: 3),
          Text(value!, style: _CareerReadingText.itemTitle),
        ],
        const SizedBox(height: 3),
        Text(date, style: _CareerReadingText.body),
        if (state != null || detail != null) ...[
          const SizedBox(height: 4),
          Text(
            [state, detail].whereType<String>().join(' · '),
            style: _CareerReadingText.meta,
          ),
        ],
      ],
    ),
  );
}

class _CareerHistorySummary extends StatelessWidget {
  const _CareerHistorySummary({required this.summary, required this.copy});
  final CareerReadingCalibrationSummary summary;
  final CareerReadingPresentationCopy copy;
  @override
  Widget build(BuildContext context) {
    final count = summary.eventCount;
    final level = summary.calibrationLevel;
    final text = copy.careerHistory(level, count);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _CareerReadingSectionLabel(
          copy.isHinglish
              ? 'AAPKI HISTORY KA CAREER PATTERN'
              : 'CAREER PATTERN FROM YOUR HISTORY',
        ),
        const SizedBox(height: 12),
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(17),
          decoration: BoxDecoration(
            color: _CareerReadingColors.surface,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: _CareerReadingColors.cardBorder),
          ),
          child: Text(text, style: _CareerReadingText.body),
        ),
      ],
    );
  }
}

class _UpdateCareerHistoryAction extends StatelessWidget {
  const _UpdateCareerHistoryAction({this.hasNoHistory = false});
  final bool hasNoHistory;
  @override
  Widget build(BuildContext context) => OutlinedButton.icon(
    onPressed: () => context.push('/career-calibration'),
    icon: const Icon(Icons.tune_rounded, size: 18),
    label: Text(hasNoHistory ? 'Add Career Events' : 'Update Career History'),
    style: OutlinedButton.styleFrom(
      foregroundColor: _CareerReadingColors.alabaster,
      side: const BorderSide(color: _CareerReadingColors.goldBorder),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
    ),
  );
}

bool _hasCalculationNote(ReadingContent? content) =>
    content?.sections.any((section) => section.section == 'calculation-note') ??
    false;

class _TechnicalNote extends StatelessWidget {
  const _TechnicalNote({required this.content});
  final ReadingContent content;

  @override
  Widget build(BuildContext context) {
    final note = content.sections
        .where((section) => section.section == 'calculation-note')
        .expand((section) => section.items)
        .map((item) => item.sentence)
        .firstOrNull;
    if (note == null) return const SizedBox.shrink();
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: _CareerReadingColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: _CareerReadingColors.cardBorder),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(
            Icons.info_outline_rounded,
            size: 17,
            color: _CareerReadingColors.slate,
          ),
          const SizedBox(width: 9),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('TECHNICAL NOTE', style: _CareerReadingText.source),
                const SizedBox(height: 3),
                Text(note, style: _CareerReadingText.meta),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _CareerInsightCard extends StatelessWidget {
  const _CareerInsightCard({
    required this.insight,
    required this.copy,
    this.primary = false,
  });
  final CareerInsight insight;
  final CareerReadingPresentationCopy copy;
  final bool primary;

  @override
  Widget build(BuildContext context) {
    final caveat =
        insight.status == 'MIXED' ||
        insight.status == 'CONTRADICTED' ||
        insight.status == 'INSUFFICIENT_EVIDENCE';
    final timing = _insightTiming(insight.timing);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: EdgeInsets.all(primary ? 20 : 17),
      decoration: BoxDecoration(
        color: _CareerReadingColors.surface,
        borderRadius: BorderRadius.circular(primary ? 20 : 16),
        border: Border.all(
          color: primary
              ? _CareerReadingColors.goldBorder
              : _CareerReadingColors.cardBorder,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            _insightFamilyLabel(insight.family).toUpperCase(),
            style: _CareerReadingText.eyebrow,
          ),
          const SizedBox(height: 7),
          _CareerInsightStatusChip(status: insight.status),
          const SizedBox(height: 9),
          Text(
            _insightTitle(insight.family),
            style: primary
                ? _CareerReadingText.sectionTitle
                : _CareerReadingText.itemTitle,
          ),
          const SizedBox(height: 7),
          if (!(insight.family == 'CONCURRENT_CAREER_TIMING' && caveat))
            Text(
              copy.insightSummary(insight.family),
              style: _CareerReadingText.body,
            ),
          if (timing != null) ...[
            const SizedBox(height: 12),
            Text(timing, style: _CareerReadingText.meta),
          ],
          if (insight.calibrationContext != null &&
              insight.calibrationContext!.matchedEventCount != null) ...[
            const SizedBox(height: 12),
            Text(
              '${insight.calibrationContext!.matchedEventCount} past Career event${insight.calibrationContext!.matchedEventCount == 1 ? '' : 's'} matched this timing pattern.',
              style: _CareerReadingText.body,
            ),
            if (insight.calibrationContext!.mechanismFamilies.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                'Recurring timing: ${insight.calibrationContext!.mechanismFamilies.map(_calibrationMechanismLabel).join(', ')}',
                style: _CareerReadingText.meta,
              ),
            ],
            for (final event in insight.calibrationContext!.matchedEvents)
              Padding(
                padding: const EdgeInsets.only(top: 5),
                child: Text(
                  '${event.eventType} · ${_calibrationEventDate(event.eventDate)}',
                  style: _CareerReadingText.meta,
                ),
              ),
            if (insight.calibrationContext!.composite) ...[
              const SizedBox(height: 6),
              Text(
                'Two historical pattern matches overlap in this period.',
                style: _CareerReadingText.meta,
              ),
            ],
          ],
          if (caveat) ...[
            const SizedBox(height: 14),
            _CareerReadingSectionLabel(
              insight.family == 'CONCURRENT_CAREER_TIMING'
                  ? (copy.isHinglish ? 'TIMING CONTEXT' : 'TIMING CONFIDENCE')
                  : copy.limitationHeading,
            ),
            const SizedBox(height: 7),
            Text(copy.caveat(insight.status), style: _CareerReadingText.body),
          ],
          if (insight.technicalContext != null &&
              !insight.technicalContext!.isEmpty) ...[
            const SizedBox(height: 10),
            Material(
              color: Colors.transparent,
              child: Theme(
                data: Theme.of(context)
                    .copyWith(dividerColor: Colors.transparent),
                child: ExpansionTile(
                  tilePadding: EdgeInsets.zero,
                  title: Text(
                    'ASTROLOGY BEHIND THIS',
                    style: _CareerReadingText.source,
                  ),
                  iconColor: _CareerReadingColors.gold,
                  collapsedIconColor: _CareerReadingColors.slate,
                  children: [
                    _TechnicalGroups(
                      context: insight.technicalContext!,
                      copy: copy,
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _TechnicalGroups extends StatelessWidget {
  const _TechnicalGroups({required this.context, required this.copy});
  final CareerTechnicalContext context;
  final CareerReadingPresentationCopy copy;
  @override
  Widget build(BuildContext buildContext) {
    final ashtakavarga = context.supportingContext
        .where((row) => row['sourceFamily'] == 'ASHTAKAVARGA')
        .toList(growable: false);
    final planetaryState = context.supportingContext
        .where((row) => row['sourceFamily'] == 'PLANETARY_STATE')
        .toList(growable: false);
    final planetaryRelationship = context.supportingContext
        .where((row) => row['sourceFamily'] == 'PLANETARY_RELATIONSHIP')
        .toList(growable: false);
    final hasSupportingContext =
        ashtakavarga.isNotEmpty ||
        planetaryState.isNotEmpty ||
        planetaryRelationship.isNotEmpty;
    final groups = <(String, List<Map<String, dynamic>>)>[
      ('Natal Structure', context.natalStructure),
      ('D10 Career Chart', context.d10CareerChart),
      ('Timing', context.timing),
      ('Ashtakavarga', ashtakavarga),
      ('Planetary State', planetaryState),
      ('Planetary Relationship', planetaryRelationship),
      ('Career History', context.careerHistory),
      ('Classical Rule Context', context.classicalRuleContext),
    ];
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (hasSupportingContext) ...[
            Text('Supporting Context', style: _CareerReadingText.source),
            const SizedBox(height: 4),
          ],
          for (final group in groups)
            if (group.$2.isNotEmpty) ...[
              Text(group.$1, style: _CareerReadingText.source),
              const SizedBox(height: 4),
              for (final row in group.$2)
                Text(_technicalRow(row, copy), style: _CareerReadingText.meta),
              const SizedBox(height: 9),
            ],
        ],
      ),
    );
  }
}

String _technicalRow(
  Map<String, dynamic> row,
  CareerReadingPresentationCopy copy,
) {
  final kind = row['kind'];
  if (kind == 'D10_CAREER_CHART') {
    return 'Career divisional chart included in this insight';
  }
  if (kind == 'DASHA') {
    return '${copy.dasha(row['level'])}: ${copy.planet(row['planet'] ?? 'Current period')}';
  }
  if (kind == 'TRANSIT') {
    return '${copy.planet(row['transitPlanet'] ?? 'Current transit')}${row['natalHouseNumber'] is int ? ' · ${copy.house(row['natalHouseNumber'] as int)}' : ''}';
  }
  if (kind == 'CONCURRENT_TIMING') {
    return 'Timing relationship: ${_lineageLabel(row['lineageClassification'])}';
  }
  if (kind == 'CAREER_HISTORY') {
    return 'Calibration: ${row['calibrationLevel'] ?? 'Career history'}';
  }
  if (kind == 'CLASSICAL_RULE_CONTEXT') {
    return 'Classical rule evidence is not a guaranteed Career outcome.';
  }
  if (row['sourceFamily'] == 'ASHTAKAVARGA') {
    final house = row['houseNumber'];
    final score = _ashtakavargaScoreLabel(row['scoreType']);
    final value = row['value'];
    final planet = row['planet'];
    final rashi = row['rashiIndex'];
    final houseLabel = house is int ? copy.house(house) : 'House';
    final target = rashi is int ? _rashiName(rashi) : null;
    return planet is String && planet.isNotEmpty
        ? '${copy.planet(planet)} $score${target == null ? '' : ' · $target'}: $value'
        : '$houseLabel${target == null ? '' : ' · $target'} · $score $value';
  }
  if (row['sourceFamily'] == 'PLANETARY_STATE') {
    return '${copy.planet(row['planet'])} — ${copy.state(row['state'])}';
  }
  if (row['sourceFamily'] == 'PLANETARY_RELATIONSHIP') {
    final relationship = switch (row['relationship']) {
      'enemy' => copy.isHinglish ? 'challenging' : 'challenging',
      'friend' => copy.isHinglish ? 'supportive' : 'supportive',
      'neutral' => 'neutral',
      _ => 'relevant',
    };
    final framework = switch (row['relationshipType']) {
      'PANCHADHA' => 'Panchadha relationship',
      'TEMPORARY' => 'Temporary relationship',
      'NATURAL' => 'Natural relationship',
      _ => 'Planetary relationship',
    };
    return '$framework: ${copy.planet(row['subjectPlanet'])} and ${copy.planet(row['targetPlanet'])} · ${relationship[0].toUpperCase()}${relationship.substring(1)}';
  }
  return '';
}

String _rashiName(int value) =>
    const {
      1: 'Aries',
      2: 'Taurus',
      3: 'Gemini',
      4: 'Cancer',
      5: 'Leo',
      6: 'Virgo',
      7: 'Libra',
      8: 'Scorpio',
      9: 'Sagittarius',
      10: 'Capricorn',
      11: 'Aquarius',
      12: 'Pisces',
    }[value] ??
    'Rashi $value';

String _ashtakavargaScoreLabel(Object? value) =>
    const {'LAGNA_BAV': 'Lagna BAV', 'SAV': 'SAV', 'BAV': 'BAV'}[value] ??
    'Score';

String _lineageLabel(Object? value) =>
    const {
      'INDEPENDENT': 'Independent mechanisms',
      'PARTIALLY_OVERLAPPING': 'Partially overlapping mechanisms',
    }[value] ??
    'Timing context';
String _insightFamilyLabel(String family) =>
    const {
      'CAREER_FOUNDATION': 'Career Foundation',
      'ACTIVE_CAREER_DASHA': 'Current Career Dasha',
      'CURRENT_CAREER_TRANSIT': 'Current Career Transits',
      'CONCURRENT_CAREER_TIMING': 'Career Timing Alignment',
      'HISTORICAL_CALIBRATION_RECURRENCE': 'Matched With Your Career History',
      'FUTURE_RECURRENCE_WINDOW': 'Future Career Timing',
      'AUDITED_CLASSICAL_PREDICATE': 'Classical Career Indicator',
    }[family] ??
    'Career Insight';
String _insightTitle(String family) => _insightFamilyLabel(family);
String? _insightTiming(CareerInsightTiming timing) {
  final current = timing.dashaPeriods
      .where((period) => period.isCurrent)
      .toList();
  if (current.isNotEmpty) {
    return 'Active through ${_formatTimingDate(current.first.end)}';
  }
  if (timing.timingWindow != null) {
    return _dateRange(timing.timingWindow!.start, timing.timingWindow!.end);
  }
  if (timing.from != null && timing.to != null) {
    return _dateRange(timing.from, timing.to);
  }
  if (timing.instant != null) return _formatTimingDate(timing.instant!);
  if (timing.transitContexts.isNotEmpty) {
    return _dateRangeOrPoint(
      timing.transitContexts.first.start,
      timing.transitContexts.first.end,
    );
  }
  return null;
}

class _CareerInsightStatusChip extends StatelessWidget {
  const _CareerInsightStatusChip({required this.status});
  final String status;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    decoration: BoxDecoration(
      color: _CareerReadingColors.midnight,
      borderRadius: BorderRadius.circular(999),
      border: Border.all(color: _CareerReadingColors.cardBorder),
    ),
    child: Text(_statusLabel(status), style: _CareerReadingText.chip),
  );
}

String _statusLabel(String value) =>
    const {
      'SUPPORTED': 'Supported',
      'MIXED': 'Mixed evidence',
      'CONTRADICTED': 'Not consistently supported',
      'INSUFFICIENT_EVIDENCE': 'Limited evidence',
    }[value] ??
    'Context available';

String _formatTimingDate(String value) {
  final parsed = DateTime.tryParse(value);
  return parsed == null
      ? value
      : DateFormat('d MMM y').format(parsed.toLocal());
}

String _dateRange(String? start, String? end) {
  if (start != null && end != null) {
    return '${_formatTimingDate(start)} – ${_formatTimingDate(end)}';
  }
  if (start != null) return _formatTimingDate(start);
  if (end != null) return _formatTimingDate(end);
  return 'Timing context available';
}

String _dateRangeOrPoint(String? start, String? end) => _dateRange(start, end);

String? _timingStateLabel(String? state, {required bool isCurrent}) {
  if (isCurrent) return 'Active now';
  return const {
    'UPCOMING': 'Upcoming',
    'PAST': 'Past',
    'CURRENT': 'Active now',
  }[state];
}

String? _lineageDetail(String? value) => const {
  'INDEPENDENT': 'Independent timing mechanisms',
  'PARTIALLY_OVERLAPPING': 'Partially overlapping timing mechanisms',
}[value];

String _calibrationMechanismLabel(String value) =>
    const {
      'DASHA_RECURRENCE': 'Dasha timing',
      'TRANSIT_RECURRENCE': 'Transit timing',
      'DASHA_TRANSIT_COACTIVATION_RECURRENCE': 'Dasha and transit timing',
      'CAREER_SUBJECT_RECURRENCE': 'Career subject timing',
      'STRUCTURAL_CONTEXT': 'Structural context',
    }[value] ??
    'Timing pattern';

String _calibrationEventDate(Map<String, dynamic> date) {
  final year = date['year'];
  final month = date['month'];
  final day = date['day'];
  if (year is! int) return 'Saved Career event';
  if (month is! int) return '$year';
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
  if (month < 1 || month > 12) return '$year';
  return day is int
      ? '${months[month - 1]} $day, $year'
      : '${months[month - 1]} $year';
}

class _CareerReadingHero extends StatelessWidget {
  const _CareerReadingHero({
    required this.createdAt,
    required this.hasCalibrationContext,
  });
  final String createdAt;
  final bool hasCalibrationContext;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.all(22),
    decoration: BoxDecoration(
      color: _CareerReadingColors.surface,
      borderRadius: BorderRadius.circular(22),
      border: Border.all(color: _CareerReadingColors.goldBorder),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(
              Icons.auto_awesome_rounded,
              color: _CareerReadingColors.gold,
              size: 16,
            ),
            const SizedBox(width: 8),
            Text('CAREER READING', style: _CareerReadingText.eyebrow),
          ],
        ),
        const SizedBox(height: 18),
        Text('Career Timing Forecast', style: _CareerReadingText.headline),
        const SizedBox(height: 8),
        Text(
          hasCalibrationContext
              ? 'Personalized using your birth chart and available career-history context.'
              : 'Personalized using your birth chart.',
          style: _CareerReadingText.body,
        ),
        const SizedBox(height: 18),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
          decoration: BoxDecoration(
            color: _CareerReadingColors.midnight,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: _CareerReadingColors.cardBorder),
          ),
          child: Wrap(
            spacing: 7,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              const Icon(
                Icons.schedule_rounded,
                color: _CareerReadingColors.gold,
                size: 15,
              ),
              Text('Created $createdAt', style: _CareerReadingText.meta),
            ],
          ),
        ),
      ],
    ),
  );
}

class _CareerReadingSectionLabel extends StatelessWidget {
  const _CareerReadingSectionLabel(this.label);
  final String label;

  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: Row(
      children: [
        Container(
          width: 4,
          height: 18,
          decoration: BoxDecoration(
            color: _CareerReadingColors.gold,
            borderRadius: BorderRadius.circular(10),
          ),
        ),
        const SizedBox(width: 9),
        Expanded(
          child: Text(label, maxLines: 2, style: _CareerReadingText.eyebrow),
        ),
      ],
    ),
  );
}

class _CareerReadingContentSections extends StatelessWidget {
  const _CareerReadingContentSections({
    required this.content,
    required this.copy,
  });
  final ReadingContent content;
  final CareerReadingPresentationCopy copy;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      for (final section in content.sections)
        if (section.section != 'calculation-note') ...[
          Semantics(
            header: true,
            child: Text(
              section.headline,
              style: _CareerReadingText.sectionTitle,
            ),
          ),
          const SizedBox(height: 10),
          for (final item in section.items)
            _CareerReadingEvidenceCard(
              item: item,
              showHeadline: item.headline != section.headline,
              formatter: CareerEvidenceFormatter(copy),
            ),
          const SizedBox(height: 18),
        ],
    ],
  );
}

class _CareerReadingEvidenceCard extends StatelessWidget {
  const _CareerReadingEvidenceCard({
    required this.item,
    required this.showHeadline,
    required this.formatter,
  });
  final ReadingSectionItem item;
  final bool showHeadline;
  final CareerEvidenceFormatter formatter;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    margin: const EdgeInsets.only(bottom: 10),
    padding: const EdgeInsets.all(17),
    decoration: BoxDecoration(
      color: _CareerReadingColors.surface,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: _CareerReadingColors.cardBorder),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (showHeadline) ...[
          Text(
            formatter.customerText(item.headline),
            style: _CareerReadingText.itemTitle,
          ),
          const SizedBox(height: 7),
        ],
        Text(
          formatter.customerText(item.sentence),
          style: _CareerReadingText.body,
        ),
        if (item.sourceTitle != null &&
            item.sourceTitle!.trim().isNotEmpty) ...[
          const SizedBox(height: 12),
          _CareerReadingSourceChip(
            title: formatter.customerText(item.sourceTitle!),
          ),
        ],
      ],
    ),
  );
}

class _CareerReadingSourceChip extends StatelessWidget {
  const _CareerReadingSourceChip({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
    decoration: BoxDecoration(
      color: _CareerReadingColors.midnight,
      borderRadius: BorderRadius.circular(99),
      border: Border.all(color: _CareerReadingColors.cardBorder),
    ),
    child: Text(title, style: _CareerReadingText.source),
  );
}

abstract final class _CareerReadingColors {
  static const midnight = Color(0xFF061A1A);
  static const surface = Color(0xFF0B2626);
  static const alabaster = Color(0xFFF7F4EC);
  static const slate = Color(0xFFA8B7B4);
  static const gold = Color(0xFFD6B15A);
  static const goldBorder = Color(0x66D6B15A);
  static const cardBorder = Color(0x66255C57);
}

abstract final class _CareerReadingText {
  static const eyebrow = TextStyle(
    color: _CareerReadingColors.gold,
    fontSize: 11,
    fontWeight: FontWeight.w700,
    letterSpacing: 1.1,
  );
  static const headline = TextStyle(
    color: _CareerReadingColors.alabaster,
    fontFamily: 'EBGaramond',
    fontSize: 31,
    fontWeight: FontWeight.w600,
    height: 1.06,
  );
  static const sectionTitle = TextStyle(
    color: _CareerReadingColors.alabaster,
    fontFamily: 'EBGaramond',
    fontSize: 24,
    fontWeight: FontWeight.w600,
    height: 1.1,
  );
  static const itemTitle = TextStyle(
    color: _CareerReadingColors.alabaster,
    fontSize: 16,
    fontWeight: FontWeight.w600,
    height: 1.25,
  );
  static const body = TextStyle(
    color: _CareerReadingColors.slate,
    fontSize: 15,
    height: 1.45,
  );
  static const meta = TextStyle(
    color: _CareerReadingColors.slate,
    fontSize: 12,
    height: 1.2,
  );
  static const chip = TextStyle(
    color: _CareerReadingColors.gold,
    fontSize: 9,
    fontWeight: FontWeight.w700,
    letterSpacing: .6,
  );
  static const source = TextStyle(
    color: _CareerReadingColors.slate,
    fontSize: 11,
    height: 1.2,
  );
}
