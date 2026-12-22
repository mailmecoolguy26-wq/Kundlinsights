import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kundlinsights_mobile/features/payments/career_premium_product_controller.dart';
import 'package:kundlinsights_mobile/features/payments/career_premium_purchase_controller.dart';
import 'package:kundlinsights_mobile/features/payments/data/apple_store_purchase_service.dart';
import 'package:kundlinsights_mobile/features/payments/data/debug_local_storekit_entitlement_session.dart';
import 'package:kundlinsights_mobile/features/payments/domain/career_premium_product.dart';
import 'package:kundlinsights_mobile/features/payments/data/payment_api_client.dart';
import 'package:kundlinsights_mobile/features/payments/data/razorpay_purchase_service.dart';
import 'package:kundlinsights_mobile/features/payments/razorpay_career_premium_controller.dart';
import 'package:kundlinsights_mobile/features/readings/career_reading_generation_controller.dart';
import 'package:kundlinsights_mobile/features/readings/career_explanation_language.dart';
import 'package:kundlinsights_mobile/features/payments/presentation/career_premium_paywall.dart';
import 'package:kundlinsights_mobile/core/analytics/analytics.dart';

const _productId = 'com.kundlinsights.career.premium.annual';

void main() {
  testWidgets(
    'renders an embedded locked paywall in an iPhone-sized ListView without layout exceptions',
    (tester) async {
      tester.view.physicalSize = const Size(1110, 2532);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      final controller = _controller();
      await controller.load();

      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: ListView(
              children: [
                CareerPremiumPaywall(
                  embedded: true,
                  productController: controller,
                  hasAccess: false,
                  onSubscribePressed: () {},
                  onContinuePressed: () {},
                ),
              ],
            ),
          ),
        ),
      );

      expect(tester.takeException(), isNull);
      expect(find.text('Choose your plan'), findsOneWidget);
      expect(find.byType(Scaffold), findsOneWidget);
      controller.dispose();
    },
  );

  testWidgets('keeps the standalone locked paywall scaffolded and scrollable', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(1110, 2532);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final controller = _controller();
    await controller.load();

    await tester.pumpWidget(MaterialApp(home: _lockedPaywall(controller)));

    expect(tester.takeException(), isNull);
    expect(find.byType(Scaffold), findsOneWidget);
    expect(find.byType(SingleChildScrollView), findsOneWidget);
    controller.dispose();
  });

  testWidgets('emits one privacy-safe paywall view per visible instance', (
    tester,
  ) async {
    final controller = _controller();
    await controller.load();
    final provider = _AnalyticsProvider();
    final paywall = CareerPremiumPaywall(
      productController: controller,
      hasAccess: false,
      onSubscribePressed: () {},
      onContinuePressed: () {},
      razorpayProfileId: 'opaque-profile',
      analytics: Analytics(provider),
    );
    await tester.pumpWidget(_app(paywall));
    await tester.pumpWidget(_app(paywall));
    expect(provider.events, hasLength(1));
    expect(provider.events.single.$1, 'career_paywall_viewed');
    expect(provider.events.single.$2, {
      'birth_profile_id': 'opaque-profile',
      'screen': 'career_paywall',
    });
    controller.dispose();
  });

  testWidgets(
    'records the authoritative viewed callback once per paywall instance',
    (tester) async {
      final controller = _controller();
      await controller.load();
      final seen = <String>[];
      final paywall = CareerPremiumPaywall(
        productController: controller,
        hasAccess: false,
        onSubscribePressed: () {},
        onContinuePressed: () {},
        razorpayProfileId: 'profile-a',
        onPaywallDisplayed: (id) async => seen.add(id),
      );
      await tester.pumpWidget(_app(paywall));
      await tester.pump();
      await tester.pumpWidget(_app(paywall));
      expect(seen, ['profile-a']);
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: controller,
            hasAccess: false,
            onSubscribePressed: () {},
            onContinuePressed: () {},
            razorpayProfileId: 'profile-a',
            onPaywallDisplayed: (id) async => seen.add(id),
          ),
        ),
      );
      await tester.pump();
      expect(seen, ['profile-a', 'profile-a']);
      controller.dispose();
    },
  );

  testWidgets('shows StoreKit price and invokes only the subscribe callback', (
    tester,
  ) async {
    final controller = _controller(localizedPrice: r'$7.99');
    await controller.load();
    var subscribeCount = 0;

    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: controller,
          hasAccess: false,
          entitlementMode: 'NONE',
          onSubscribePressed: () => subscribeCount++,
          onContinuePressed: () {},
        ),
      ),
    );

    expect(find.text(r'$7.99'), findsOneWidget);
    expect(find.textContaining('₹499'), findsNothing);
    await tester.tap(find.text('Continue'));
    expect(subscribeCount, 1);
    controller.dispose();
  });

  testWidgets(
    'identifies the birth profile that the subscription will unlock',
    (tester) async {
      final controller = _controller();
      await controller.load();
      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: controller,
            hasAccess: false,
            activeProfileLabel: 'Aarav',
            onSubscribePressed: () {},
            onContinuePressed: () {},
          ),
        ),
      );
      expect(find.text('TaraVerse Premium for Aarav'), findsOneWidget);
      expect(
        find.text(
          'Unlock all personalized insights for this profile.\nCareer, Property, Vehicle and other supported personalized insights.',
        ),
        findsOneWidget,
      );
      controller.dispose();
    },
  );

  testWidgets('renders a six-month StoreKit subscription period dynamically', (
    tester,
  ) async {
    final controller = _controller(
      localizedPrice: r'$499.00',
      subscriptionPeriod: const StoreSubscriptionPeriod(
        value: 6,
        unit: StoreSubscriptionPeriodUnit.month,
      ),
    );
    await controller.load();

    await tester.pumpWidget(_app(_lockedPaywall(controller)));

    expect(find.text('6 Months'), findsOneWidget);
    expect(find.text(r'$499.00'), findsOneWidget);
    expect(
      find.text(
        'Subscription renews automatically unless canceled in Apple account settings.',
      ),
      findsOneWidget,
    );
    controller.dispose();
  });

  testWidgets('renders a yearly StoreKit subscription period dynamically', (
    tester,
  ) async {
    final controller = _controller(
      subscriptionPeriod: const StoreSubscriptionPeriod(
        value: 1,
        unit: StoreSubscriptionPeriodUnit.year,
      ),
    );
    await controller.load();

    await tester.pumpWidget(_app(_lockedPaywall(controller)));

    expect(find.text('12 Months'), findsOneWidget);
    expect(find.text('BEST VALUE'), findsOneWidget);
    expect(find.text(r'$7.99'), findsOneWidget);
    controller.dispose();
  });

  testWidgets('renders add-on plans without recurring subscription language', (
    tester,
  ) async {
    final controller = _addOnTwoPlanController();
    await controller.load(purchaseMode: 'ADDON');

    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: controller,
          hasAccess: false,
          purchaseMode: 'ADDON',
          onSubscribePressed: () {},
          onContinuePressed: () {},
        ),
      ),
    );

    expect(find.text('Access for 6 months'), findsOneWidget);
    expect(find.text('Access for 12 months'), findsOneWidget);
    expect(
      find.text(
        'One-time purchase for this birth profile. Access does not renew automatically.',
      ),
      findsOneWidget,
    );
    expect(find.textContaining('Renews every'), findsNothing);
    expect(
      find.textContaining('Subscription renews automatically'),
      findsNothing,
    );
    controller.dispose();
  });

  testWidgets(
    'reloads add-on products and continues with the exact selected add-on',
    (tester) async {
      final controller = _modeAwarePlanController();
      await controller.load();
      CareerPremiumProduct? selected;

      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: controller,
            hasAccess: false,
            purchaseMode: 'PRIMARY_SUBSCRIPTION',
            onSubscribePressed: () {},
            onPlanSelected: (product) => selected = product,
            onContinuePressed: () {},
          ),
        ),
      );
      await tester.pumpAndSettle();
      expect(
        find.byKey(const ValueKey('career-premium-plan-primary-six')),
        findsOneWidget,
      );

      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: controller,
            hasAccess: false,
            purchaseMode: 'ADDON',
            onSubscribePressed: () {},
            onPlanSelected: (product) => selected = product,
            onContinuePressed: () {},
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(
        find.byKey(const ValueKey('career-premium-plan-primary-six')),
        findsNothing,
      );
      await tester.tap(
        find.byKey(const ValueKey('career-premium-plan-addon-six')),
      );
      await tester.pump();
      await tester.tap(find.text('Continue'));
      expect(selected?.storeProductId, 'addon-six');
      expect(selected?.logicalSku, careerPremiumAddOn6MonthLogicalSku);
      controller.dispose();
    },
  );

  testWidgets(
    'a newly mounted add-on paywall replaces stale shared primary products',
    (tester) async {
      final controller = _modeAwarePlanController();
      // Reproduces another profile having already loaded primary plans through
      // the shared product controller before this paywall is constructed.
      await controller.load(purchaseMode: 'PRIMARY_SUBSCRIPTION');
      expect(controller.loadedPurchaseMode, 'PRIMARY_SUBSCRIPTION');

      CareerPremiumProduct? selected;
      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: controller,
            hasAccess: false,
            purchaseMode: 'ADDON',
            onSubscribePressed: () {},
            onPlanSelected: (product) => selected = product,
            onContinuePressed: () {},
          ),
        ),
      );
      await tester.pumpAndSettle();

      expect(controller.loadedPurchaseMode, 'ADDON');
      expect(
        find.byKey(const ValueKey('career-premium-plan-primary-six')),
        findsNothing,
      );
      await tester.tap(
        find.byKey(const ValueKey('career-premium-plan-addon-twelve')),
      );
      await tester.tap(find.text('Continue'));
      expect(selected?.storeProductId, 'addon-twelve');
      expect(selected?.logicalSku, careerPremiumAddOn12MonthLogicalSku);
      controller.dispose();
    },
  );

  testWidgets('does not claim a subscription duration without metadata', (
    tester,
  ) async {
    final controller = _controller();
    await controller.load();

    await tester.pumpWidget(_app(_lockedPaywall(controller)));

    expect(find.text(r'$7.99'), findsOneWidget);
    expect(find.text('Continue'), findsOneWidget);
    expect(find.textContaining('/ year'), findsNothing);
    expect(find.textContaining('Annual subscription'), findsNothing);
    controller.dispose();
  });

  testWidgets(
    'selects the twelve-month plan by default and continues with the selected plan',
    (tester) async {
      final controller = _twoPlanController();
      await controller.load();
      CareerPremiumProduct? selected;
      await tester.binding.setSurfaceSize(const Size(320, 568));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: controller,
            hasAccess: false,
            onSubscribePressed: () {},
            onPlanSelected: (product) => selected = product,
            onContinuePressed: () {},
          ),
        ),
      );
      expect(find.text('6 Months'), findsOneWidget);
      expect(find.text('12 Months'), findsOneWidget);
      expect(find.text('BEST VALUE'), findsOneWidget);
      expect(find.byIcon(Icons.check_circle), findsOneWidget);
      final sixPlan = find.byKey(const ValueKey('career-premium-plan-six'));
      await tester.ensureVisible(sixPlan);
      await tester.tap(sixPlan);
      await tester.pump();
      await tester.ensureVisible(find.text('Continue'));
      await tester.tap(find.text('Continue'));
      expect(selected?.storeProductId, 'six');
      expect(find.byType(OverflowBar), findsNothing);
      controller.dispose();
    },
  );

  testWidgets(
    'keeps subscription, credit, and canceled-valid access unlocked',
    (tester) async {
      final controller = _controller();
      var continueCount = 0;

      for (final mode in const ['SUBSCRIPTION', 'CREDIT', 'CANCELED_VALID']) {
        await tester.pumpWidget(
          _app(
            CareerPremiumPaywall(
              productController: controller,
              hasAccess: true,
              entitlementMode: mode,
              onSubscribePressed: () {},
              onContinuePressed: () => continueCount++,
            ),
          ),
        );

        expect(find.text('TaraVerse Premium Active'), findsOneWidget);
        expect(find.textContaining('Unlock TaraVerse Premium'), findsNothing);
        await tester.tap(find.text('View Career Reading'));
        expect(continueCount, greaterThan(0));
      }
      controller.dispose();
    },
  );

  testWidgets('shows a paywall for NONE and expired entitlement outcomes', (
    tester,
  ) async {
    final controller = _controller(localizedPrice: '€6.99');
    await controller.load();

    for (final mode in const ['NONE', 'EXPIRED']) {
      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: controller,
            hasAccess: false,
            entitlementMode: mode,
            onSubscribePressed: () {},
            onContinuePressed: () {},
          ),
        ),
      );

      expect(find.text('TaraVerse Premium'), findsOneWidget);
      expect(find.text('Continue'), findsOneWidget);
    }
    controller.dispose();
  });

  testWidgets(
    'renders loading, unavailable, error, and missing config safely',
    (tester) async {
      final waitingClient = _StoreClient(waitForQuery: true);
      final loading = _controller(client: waitingClient);
      unawaited(loading.load());
      await tester.pumpWidget(_app(_lockedPaywall(loading)));
      await tester.pump();
      expect(find.byType(LinearProgressIndicator), findsOneWidget);
      waitingClient.query.complete(
        const StoreProductQueryResult(products: [], notFoundIds: {_productId}),
      );
      await tester.pumpAndSettle();

      final unavailable = _controller(client: _StoreClient(available: false));
      await unavailable.load();
      await tester.pumpWidget(_app(_lockedPaywall(unavailable)));
      expect(
        find.text('Purchases are temporarily unavailable.'),
        findsOneWidget,
      );

      final error = _controller(client: _StoreClient(throwOnQuery: true));
      await error.load();
      await tester.pumpWidget(_app(_lockedPaywall(error)));
      expect(
        find.text('Unable to load subscription details. Please try again.'),
        findsOneWidget,
      );

      final missingConfiguration = CareerPremiumProductController(
        AppleStorePurchaseService(
          client: _StoreClient(),
          careerPremiumAnnualAppleProductId: null,
        ),
      );
      await missingConfiguration.load();
      await tester.pumpWidget(_app(_lockedPaywall(missingConfiguration)));
      expect(
        find.text('Purchases are temporarily unavailable.'),
        findsOneWidget,
      );

      loading.dispose();
      unavailable.dispose();
      error.dispose();
      missingConfiguration.dispose();
    },
  );

  testWidgets('shows and invokes Restore Purchases without subscribing', (
    tester,
  ) async {
    final h = await _PaywallHarness.create();
    var subscribe = 0;
    await tester.pumpWidget(_app(_paywall(h, () => subscribe++)));
    await tester.tap(find.text('Restore Purchases'));
    await tester.pump();
    expect(h.store.restoreCalls, 1);
    expect(subscribe, 0);
    h.store.restore.complete();
    await tester.pump(const Duration(milliseconds: 1));
    h.dispose();
  });

  testWidgets('renders restore progress and disables competing actions', (
    tester,
  ) async {
    final h = await _PaywallHarness.create();
    var subscribe = 0;
    final restore = h.purchase.restorePurchases();
    await tester.pumpWidget(_app(_paywall(h, () => subscribe++)));
    await tester.pump();
    expect(find.text('Checking your App Store purchases…'), findsOneWidget);
    expect(find.text('Unlock TaraVerse Premium — \$7.99'), findsNothing);
    expect(
      tester
          .widget<TextButton>(
            find.ancestor(
              of: find.text('Restore Purchases'),
              matching: find.byType(TextButton),
            ),
          )
          .onPressed,
      isNull,
    );
    expect(subscribe, 0);
    h.store.restore.complete();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 1));
    await restore;
    h.dispose();
  });

  testWidgets('renders restore verification with both actions disabled', (
    tester,
  ) async {
    final h = await _PaywallHarness.create(restorePending: true);
    final restore = h.purchase.restorePurchases();
    await tester.pumpWidget(_app(_paywall(h, () {})));
    h.store.events.add(_restored('evidence'));
    await tester.pump();
    await tester.pump();
    h.store.restore.complete();
    await tester.pump(const Duration(milliseconds: 1));
    expect(find.text('Restoring TaraVerse Premium…'), findsOneWidget);
    expect(find.textContaining('Unlock TaraVerse Premium'), findsNothing);
    expect(
      tester
          .widget<TextButton>(
            find.ancestor(
              of: find.text('Restore Purchases'),
              matching: find.byType(TextButton),
            ),
          )
          .onPressed,
      isNull,
    );
    h.api.restore.complete();
    await tester.pump(const Duration(milliseconds: 1));
    await restore;
    h.dispose();
  });

  testWidgets('renders unlocked post-restore subscription entitlement', (
    tester,
  ) async {
    final controller = _controller();
    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: controller,
          hasAccess: true,
          entitlementMode: 'SUBSCRIPTION',
          onSubscribePressed: () {},
          onContinuePressed: () {},
        ),
      ),
    );
    expect(find.text('TaraVerse Premium Active'), findsOneWidget);
    expect(find.text('View Career Reading'), findsOneWidget);
    expect(find.textContaining('Unlock TaraVerse Premium'), findsNothing);
    controller.dispose();
  });

  testWidgets('renders restore not-found while remaining locked', (
    tester,
  ) async {
    final h = await _PaywallHarness.create();
    final restore = h.purchase.restorePurchases();
    await tester.pumpWidget(_app(_paywall(h, () {})));
    h.store.restore.complete();
    await tester.pump(const Duration(milliseconds: 1));
    await restore;
    await tester.pump();
    expect(
      find.text('No previous TaraVerse Premium purchase was found.'),
      findsOneWidget,
    );
    expect(find.text('TaraVerse Premium'), findsOneWidget);
    h.dispose();
  });

  testWidgets('renders safe restore error without raw failure text', (
    tester,
  ) async {
    final h = await _PaywallHarness.create(restoreFails: true);
    final restore = h.purchase.restorePurchases();
    await tester.pumpWidget(_app(_paywall(h, () {})));
    h.store.events.add(_restored('evidence'));
    await tester.pump();
    await tester.pump();
    h.store.restore.complete();
    await tester.pump(const Duration(milliseconds: 1));
    await restore;
    await tester.pump();
    expect(
      find.text('Unable to restore purchases. Please try again.'),
      findsOneWidget,
    );
    expect(find.textContaining('synthetic restore failure'), findsNothing);
    h.dispose();
  });

  testWidgets(
    'Razorpay idle renders its locked pricing rather than store price',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1000));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final product = _controller();
      final razorpay = _razorpayController();
      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: product,
            razorpayController: razorpay,
            hasAccess: false,
            entitlementMode: 'NONE',
            onSubscribePressed: () {},
            onContinuePressed: () {},
          ),
        ),
      );

      expect(find.text('₹699 + applicable GST'), findsOneWidget);
      expect(find.text('₹399 + applicable GST'), findsOneWidget);
      expect(find.text('Access for 12 months'), findsOneWidget);
      expect(find.text('Access for 6 months'), findsOneWidget);
      expect(find.text('Continue'), findsOneWidget);
      expect(find.textContaining(r'$7.99'), findsNothing);
      expect(find.text('Restore Purchases'), findsNothing);
      expect(find.textContaining('Apple ID'), findsNothing);
      expect(find.textContaining('renews automatically'), findsNothing);
      razorpay.dispose();
      product.dispose();
    },
  );

  testWidgets(
    'verified payment renders a scoped six-month Premium success state',
    (tester) async {
      final product = _controller();
      final entitlements = _RazorpayEntitlements()
        ..value = CareerEligibilityState.eligible;
      final razorpay = RazorpayCareerPremiumController(
        api: _RazorpayApi(false),
        checkout: _RazorpayCheckout(),
        entitlements: entitlements,
      );
      await razorpay.start(
        birthProfileId: 'profile-a',
        logicalSku: 'career_premium_razorpay_6_month',
      );

      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: product,
            razorpayController: razorpay,
            razorpayProfileId: 'profile-a',
            dedicatedRazorpaySurface: true,
            hasAccess: false,
            entitlementMode: 'NONE',
            activeProfileLabel: 'Aarav',
            onSubscribePressed: () {},
            onContinuePressed: () {},
          ),
        ),
      );

      expect(find.text('Premium is now active'), findsOneWidget);
      expect(
        find.text('TaraVerse Premium has been activated for Aarav.'),
        findsOneWidget,
      );
      expect(find.text('6-Month Plan'), findsOneWidget);
      expect(find.text('For Aarav'), findsOneWidget);
      expect(find.text('Now unlocked'), findsOneWidget);
      expect(find.text('✓ Career insights'), findsOneWidget);
      expect(find.text('✓ Property insights'), findsOneWidget);
      expect(find.text('✓ Vehicle insights'), findsOneWidget);
      expect(find.text('✓ Personalized Ask Tara'), findsOneWidget);
      expect(find.text('Explore My Insights'), findsOneWidget);
      expect(find.text('TaraVerse Premium Active'), findsNothing);
      expect(find.textContaining('Valid until'), findsNothing);
      razorpay.dispose();
      product.dispose();
    },
  );

  testWidgets('verified payment renders the selected twelve-month plan', (
    tester,
  ) async {
    final product = _controller();
    final entitlements = _RazorpayEntitlements()
      ..value = CareerEligibilityState.eligible;
    final razorpay = RazorpayCareerPremiumController(
      api: _RazorpayApi(false),
      checkout: _RazorpayCheckout(),
      entitlements: entitlements,
    );
    await razorpay.start(
      birthProfileId: 'profile-a',
      logicalSku: 'career_premium_razorpay_12_month',
    );

    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: product,
          razorpayController: razorpay,
          razorpayProfileId: 'profile-a',
          dedicatedRazorpaySurface: true,
          hasAccess: false,
          entitlementMode: 'NONE',
          activeProfileLabel: 'Aarav',
          onSubscribePressed: () {},
          onContinuePressed: () {},
        ),
      ),
    );

    expect(find.text('12-Month Plan'), findsOneWidget);
    expect(find.text('6-Month Plan'), findsNothing);
    razorpay.dispose();
    product.dispose();
  });

  testWidgets('verified payment uses the selected Hinglish success copy', (
    tester,
  ) async {
    final product = _controller();
    final entitlements = _RazorpayEntitlements()
      ..value = CareerEligibilityState.eligible;
    final razorpay = RazorpayCareerPremiumController(
      api: _RazorpayApi(false),
      checkout: _RazorpayCheckout(),
      entitlements: entitlements,
    );
    final language = CareerExplanationLanguageController(_LanguageStorage());
    await language.setLanguage(CareerExplanationLanguage.hinglish);
    await razorpay.start(
      birthProfileId: 'profile-a',
      logicalSku: 'career_premium_razorpay_6_month',
    );

    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: product,
          razorpayController: razorpay,
          razorpayProfileId: 'profile-a',
          dedicatedRazorpaySurface: true,
          hasAccess: false,
          entitlementMode: 'NONE',
          activeProfileLabel: 'Aarav',
          languageController: language,
          onSubscribePressed: () {},
          onContinuePressed: () {},
        ),
      ),
    );

    expect(find.text('Premium ab active hai'), findsOneWidget);
    expect(
      find.text('TaraVerse Premium Aarav ke liye activate ho gaya hai.'),
      findsOneWidget,
    );
    expect(find.text('Ab unlock hai'), findsOneWidget);
    expect(find.text('Mere Insights Dekhein'), findsOneWidget);
    language.dispose();
    razorpay.dispose();
    product.dispose();
  });

  testWidgets(
    'observes local purchase success and invokes the paywall return callback once',
    (tester) async {
      final session = DebugLocalStoreKitEntitlementSession(enabled: true);
      final h = await _PaywallHarness.create(localDebugSession: session);
      var dismissed = 0;
      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: h.product,
            purchaseController: h.purchase,
            hasAccess: false,
            onSubscribePressed: h.purchase.startPurchase,
            onContinuePressed: () {},
            onLocalDebugEntitlementActivated: () => dismissed++,
          ),
        ),
      );

      await tester.tap(find.text('Continue'));
      h.store.events.add(
        StorePurchaseUpdate(
          productId: _productId,
          status: StorePurchaseStatus.purchased,
          serverVerificationData: _xcodeJws(),
          pendingCompletePurchase: true,
          transactionId: 'paywall-local-transaction',
        ),
      );
      await tester.pump();
      await tester.pump();

      expect(dismissed, 1);
      h.dispose();
    },
  );

  testWidgets(
    'renders safely when a Razorpay profile is present before its controller',
    (tester) async {
      final product = _controller(localizedPrice: r'$7.99');
      await product.load();

      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: product,
            hasAccess: false,
            entitlementMode: 'NONE',
            razorpayProfileId: 'new-profile',
            dedicatedRazorpaySurface: true,
            onSubscribePressed: () {},
            onContinuePressed: () {},
          ),
        ),
      );

      expect(tester.takeException(), isNull);
      expect(find.text('TaraVerse Premium'), findsOneWidget);
      expect(find.text('Continue'), findsOneWidget);
      product.dispose();
    },
  );

  testWidgets(
    'dedicated Razorpay paywall safely evaluates a controller for its profile',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(800, 1000));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final product = _controller();
      final razorpay = _razorpayController();

      await tester.pumpWidget(
        _app(
          CareerPremiumPaywall(
            productController: product,
            razorpayController: razorpay,
            razorpayProfileId: 'profile-a',
            dedicatedRazorpaySurface: true,
            hasAccess: false,
            entitlementMode: 'NONE',
            onSubscribePressed: () {},
            onContinuePressed: () {},
            onRazorpayStart: () {},
          ),
        ),
      );

      expect(tester.takeException(), isNull);
      expect(find.text('Continue'), findsOneWidget);
      razorpay.dispose();
      product.dispose();
    },
  );

  testWidgets('Razorpay plan selector starts only the selected server plan', (
    tester,
  ) async {
    await tester.binding.setSurfaceSize(const Size(800, 1200));
    addTearDown(() => tester.binding.setSurfaceSize(null));
    final product = _controller();
    final razorpay = _razorpayController();
    String? selected;
    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: product,
          razorpayController: razorpay,
          dedicatedRazorpaySurface: true,
          razorpayProfileId: 'profile-a',
          hasAccess: false,
          onSubscribePressed: () {},
          onContinuePressed: () {},
          onRazorpayStartForPlan: (value) => selected = value,
        ),
      ),
    );
    await tester.tap(find.text('6 Months'));
    await tester.tap(find.text('Continue'));
    expect(selected, 'career_premium_razorpay_6_month');
    razorpay.dispose();
    product.dispose();
  });

  testWidgets('Razorpay unknown state has recovery but no retry action', (
    tester,
  ) async {
    final product = _controller();
    final razorpay = _razorpayController(verifyFails: true);
    await razorpay.start(birthProfileId: 'profile-a');
    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: product,
          razorpayController: razorpay,
          razorpayState: RazorpayCareerPremiumState.paymentStatusUnknown,
          hasAccess: false,
          entitlementMode: 'NONE',
          onSubscribePressed: () {},
          onContinuePressed: () {},
        ),
      ),
    );

    expect(find.text('CHECK PREMIUM STATUS'), findsOneWidget);
    expect(find.text('Try Again'), findsNothing);
    expect(find.text('Unlock TaraVerse Premium — ₹588.82'), findsNothing);
    razorpay.dispose();
    product.dispose();
  });

  testWidgets('Razorpay retry-safe failure shows only Try Again', (
    tester,
  ) async {
    final product = _controller();
    final api = _RazorpayApi(false)..failCreate = true;
    final razorpay = RazorpayCareerPremiumController(
      api: api,
      checkout: _RazorpayCheckout(),
      entitlements: _RazorpayEntitlements(),
    );
    await razorpay.start(birthProfileId: 'profile-a');
    var starts = 0;

    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: product,
          razorpayController: razorpay,
          razorpayProfileId: 'profile-a',
          razorpayState: RazorpayCareerPremiumState.definitiveFailure,
          hasAccess: false,
          entitlementMode: 'NONE',
          onSubscribePressed: () {},
          onContinuePressed: () {},
          onRazorpayStart: () => starts++,
        ),
      ),
    );

    expect(find.text('TRY AGAIN'), findsOneWidget);
    expect(find.text('CHECK PAYMENT STATUS'), findsNothing);
    await tester.tap(find.text('TRY AGAIN'));
    expect(starts, 1);
    expect(api.statusCalls, 0);
    razorpay.dispose();
    product.dispose();
  });

  testWidgets('known-order Razorpay failure only offers safe status recovery', (
    tester,
  ) async {
    final product = _controller();
    final api = _RazorpayApi(false);
    final entitlements = _RazorpayEntitlements();
    final razorpay = RazorpayCareerPremiumController(
      api: api,
      checkout: _RazorpayCheckout(cancelled: true),
      entitlements: entitlements,
    );
    await razorpay.start(birthProfileId: 'profile-a');
    expect(razorpay.canRetryFor('profile-a'), isFalse);

    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: product,
          razorpayController: razorpay,
          razorpayProfileId: 'profile-a',
          razorpayState: RazorpayCareerPremiumState.definitiveFailure,
          hasAccess: false,
          entitlementMode: 'NONE',
          onSubscribePressed: () {},
          onContinuePressed: () {},
          onRazorpayRecover: () =>
              unawaited(razorpay.recover(birthProfileId: 'profile-a')),
        ),
      ),
    );

    expect(find.text('TRY AGAIN'), findsNothing);
    expect(find.text('CHECK PREMIUM STATUS'), findsOneWidget);
    expect(find.text('Choose Another Payment Method'), findsNothing);
    await tester.tap(find.text('CHECK PREMIUM STATUS'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 1));
    expect(api.statusCalls, 1);
    expect(api.createCalls, 1);
    expect(
      razorpay.stateFor('profile-a'),
      RazorpayCareerPremiumState.paymentStatusUnknown,
    );
    razorpay.dispose();
    product.dispose();
  });

  testWidgets('known-order recovery shows success without another order', (
    tester,
  ) async {
    final product = _controller();
    final api = _RazorpayApi(false);
    final entitlements = _RazorpayEntitlements();
    final razorpay = RazorpayCareerPremiumController(
      api: api,
      checkout: _RazorpayCheckout(cancelled: true),
      entitlements: entitlements,
    );
    await razorpay.start(birthProfileId: 'profile-a');
    entitlements.value = CareerEligibilityState.eligible;
    await razorpay.recover(birthProfileId: 'profile-a');

    await tester.pumpWidget(
      _app(
        CareerPremiumPaywall(
          productController: product,
          razorpayController: razorpay,
          razorpayProfileId: 'profile-a',
          dedicatedRazorpaySurface: true,
          hasAccess: false,
          entitlementMode: 'NONE',
          onSubscribePressed: () {},
          onContinuePressed: () {},
        ),
      ),
    );

    expect(find.text('Premium is now active'), findsOneWidget);
    expect(find.text('Explore My Insights'), findsOneWidget);
    expect(api.createCalls, 1);
    razorpay.dispose();
    product.dispose();
  });
}

class _AnalyticsProvider implements AnalyticsProvider {
  final events = <(String, Map<String, Object?>)>[];
  @override
  Future<void> track(String eventName, Map<String, Object?> properties) async {
    events.add((eventName, properties));
  }
}

Widget _app(Widget child) => MaterialApp(home: Scaffold(body: child));

CareerPremiumPaywall _lockedPaywall(
  CareerPremiumProductController controller,
) => CareerPremiumPaywall(
  productController: controller,
  hasAccess: false,
  entitlementMode: 'NONE',
  onSubscribePressed: () {},
  onContinuePressed: () {},
);

CareerPremiumProductController _controller({
  String localizedPrice = r'$7.99',
  StoreSubscriptionPeriod? subscriptionPeriod,
  _StoreClient? client,
}) => CareerPremiumProductController(
  AppleStorePurchaseService(
    client:
        client ??
        _StoreClient(
          localizedPrice: localizedPrice,
          subscriptionPeriod: subscriptionPeriod,
        ),
    careerPremiumAnnualAppleProductId: _productId,
  ),
);

CareerPremiumProductController _twoPlanController() =>
    CareerPremiumProductController(
      AppleStorePurchaseService(
        client: _StoreClient(
          products: const [
            StoreProductDetails(
              id: 'six',
              title: 'Six',
              description: '',
              localizedPrice: r'$3.99',
              rawPrice: 3.99,
              currencyCode: 'USD',
              subscriptionPeriod: StoreSubscriptionPeriod(
                value: 6,
                unit: StoreSubscriptionPeriodUnit.month,
              ),
            ),
            StoreProductDetails(
              id: 'twelve',
              title: 'Twelve',
              description: '',
              localizedPrice: r'$6.99',
              rawPrice: 6.99,
              currencyCode: 'USD',
              subscriptionPeriod: StoreSubscriptionPeriod(
                value: 1,
                unit: StoreSubscriptionPeriodUnit.year,
              ),
            ),
          ],
        ),
        careerPremiumAnnualAppleProductId: null,
        careerPremium6MonthAppleProductId: 'six',
        careerPremium12MonthAppleProductId: 'twelve',
      ),
    );

CareerPremiumProductController _addOnTwoPlanController() =>
    CareerPremiumProductController(
      AppleStorePurchaseService(
        client: _StoreClient(
          products: const [
            StoreProductDetails(
              id: 'addon-six',
              title: 'Six',
              description: '',
              localizedPrice: r'$3.99',
              rawPrice: 3.99,
              currencyCode: 'USD',
              subscriptionPeriod: StoreSubscriptionPeriod(
                value: 6,
                unit: StoreSubscriptionPeriodUnit.month,
              ),
            ),
            StoreProductDetails(
              id: 'addon-twelve',
              title: 'Twelve',
              description: '',
              localizedPrice: r'$6.99',
              rawPrice: 6.99,
              currencyCode: 'USD',
              subscriptionPeriod: StoreSubscriptionPeriod(
                value: 1,
                unit: StoreSubscriptionPeriodUnit.year,
              ),
            ),
          ],
        ),
        careerPremiumAnnualAppleProductId: null,
        careerPremiumAddOn6MonthAppleProductId: 'addon-six',
        careerPremiumAddOn12MonthAppleProductId: 'addon-twelve',
      ),
    );

CareerPremiumProductController _modeAwarePlanController() =>
    CareerPremiumProductController(
      AppleStorePurchaseService(
        client: _StoreClient(
          products: const [
            StoreProductDetails(
              id: 'primary-six',
              title: 'Primary six',
              description: '',
              localizedPrice: r'$3.99',
              rawPrice: 3.99,
              currencyCode: 'USD',
              subscriptionPeriod: StoreSubscriptionPeriod(
                value: 6,
                unit: StoreSubscriptionPeriodUnit.month,
              ),
            ),
            StoreProductDetails(
              id: 'primary-twelve',
              title: 'Primary twelve',
              description: '',
              localizedPrice: r'$6.99',
              rawPrice: 6.99,
              currencyCode: 'USD',
              subscriptionPeriod: StoreSubscriptionPeriod(
                value: 1,
                unit: StoreSubscriptionPeriodUnit.year,
              ),
            ),
            StoreProductDetails(
              id: 'addon-six',
              title: 'Add-on six',
              description: '',
              localizedPrice: r'$3.99',
              rawPrice: 3.99,
              currencyCode: 'USD',
              subscriptionPeriod: StoreSubscriptionPeriod(
                value: 6,
                unit: StoreSubscriptionPeriodUnit.month,
              ),
            ),
            StoreProductDetails(
              id: 'addon-twelve',
              title: 'Add-on twelve',
              description: '',
              localizedPrice: r'$6.99',
              rawPrice: 6.99,
              currencyCode: 'USD',
              subscriptionPeriod: StoreSubscriptionPeriod(
                value: 1,
                unit: StoreSubscriptionPeriodUnit.year,
              ),
            ),
          ],
        ),
        careerPremiumAnnualAppleProductId: null,
        careerPremium6MonthAppleProductId: 'primary-six',
        careerPremium12MonthAppleProductId: 'primary-twelve',
        careerPremiumAddOn6MonthAppleProductId: 'addon-six',
        careerPremiumAddOn12MonthAppleProductId: 'addon-twelve',
      ),
    );

class _StoreClient implements StorePurchaseClient {
  _StoreClient({
    this.available = true,
    this.localizedPrice = r'$7.99',
    this.throwOnQuery = false,
    this.waitForQuery = false,
    this.subscriptionPeriod,
    this.products,
  });

  final bool available;
  final String localizedPrice;
  final bool throwOnQuery;
  final bool waitForQuery;
  final StoreSubscriptionPeriod? subscriptionPeriod;
  final List<StoreProductDetails>? products;
  final query = Completer<StoreProductQueryResult>();

  @override
  Stream<StorePurchaseUpdate> get purchaseUpdates => const Stream.empty();

  @override
  Future<bool> buyNonConsumable(String productId) async => false;

  @override
  Future<void> restorePurchases() async {}

  @override
  Future<void> completePurchase(StorePurchaseUpdate purchase) async {}

  @override
  Future<bool> isAvailable() async => available;

  @override
  Future<StoreProductQueryResult> queryProductDetails(Set<String> productIds) {
    if (throwOnQuery) throw StateError('store query failed');
    if (waitForQuery) return query.future;
    return Future.value(
      StoreProductQueryResult(
        products:
            products ??
            [
              StoreProductDetails(
                id: _productId,
                title: 'Career Premium',
                description: 'Annual access',
                localizedPrice: localizedPrice,
                rawPrice: 7.99,
                currencyCode: 'USD',
                subscriptionPeriod: subscriptionPeriod,
              ),
            ],
        notFoundIds: const {},
      ),
    );
  }
}

CareerPremiumPaywall _paywall(_PaywallHarness h, VoidCallback subscribe) =>
    CareerPremiumPaywall(
      productController: h.product,
      purchaseController: h.purchase,
      hasAccess: false,
      entitlementMode: 'NONE',
      onSubscribePressed: subscribe,
      onContinuePressed: () {},
    );

StorePurchaseUpdate _restored(String evidence) => StorePurchaseUpdate(
  productId: _productId,
  status: StorePurchaseStatus.restored,
  serverVerificationData: evidence,
  pendingCompletePurchase: false,
);

class _PaywallHarness {
  _PaywallHarness._(
    this.store,
    this.product,
    this.purchase,
    this.api,
    this._subject,
    this._profile,
  );
  final _PaywallStore store;
  final CareerPremiumProductController product;
  final CareerPremiumPurchaseController purchase;
  final _PaywallApi api;
  final ValueNotifier<String?> _subject;
  final ValueNotifier<String?> _profile;
  static Future<_PaywallHarness> create({
    bool restoreFails = false,
    bool restorePending = false,
    DebugLocalStoreKitEntitlementSession? localDebugSession,
  }) async {
    final store = _PaywallStore();
    final service = AppleStorePurchaseService(
      client: store,
      careerPremiumAnnualAppleProductId: _productId,
    );
    final product = CareerPremiumProductController(service);
    await product.load();
    final api = _PaywallApi(fails: restoreFails, pending: restorePending);
    final subject = ValueNotifier<String?>('user-a');
    final profile = ValueNotifier<String?>('profile-a');
    return _PaywallHarness._(
      store,
      product,
      CareerPremiumPurchaseController(
        service: service,
        paymentApi: api,
        productController: product,
        entitlementRefresher: _PaywallEntitlement(),
        applePaymentEnvironment: 'SANDBOX',
        debugLocalStoreKitEntitlementSession: localDebugSession,
        activeAuthenticatedSubject: () => subject.value,
        activeBirthProfileId: () => profile.value,
        entitlementScope: Listenable.merge([subject, profile]),
      ),
      api,
      subject,
      profile,
    );
  }

  void dispose() {
    purchase.dispose();
    product.dispose();
    _subject.dispose();
    _profile.dispose();
    store.events.close();
  }
}

String _xcodeJws() {
  final payload = base64Url
      .encode(utf8.encode('{"environment":"Xcode","productId":"$_productId"}'))
      .replaceAll('=', '');
  return 'header.$payload.signature';
}

class _PaywallStore extends _StoreClient {
  final events = StreamController<StorePurchaseUpdate>.broadcast(sync: true);
  final restore = Completer<void>();
  int restoreCalls = 0;
  @override
  Future<bool> buyNonConsumable(String productId) async => true;
  @override
  Stream<StorePurchaseUpdate> get purchaseUpdates => events.stream;
  @override
  Future<void> restorePurchases() {
    restoreCalls++;
    return restore.future;
  }
}

RazorpayCareerPremiumController _razorpayController({
  bool verifyFails = false,
}) => RazorpayCareerPremiumController(
  api: _RazorpayApi(verifyFails),
  checkout: _RazorpayCheckout(),
  entitlements: _RazorpayEntitlements(),
);

class _RazorpayApi extends PaymentApiClient {
  _RazorpayApi(this.verifyFails);

  final bool verifyFails;
  bool failCreate = false;
  int createCalls = 0;
  int statusCalls = 0;

  @override
  Future<void> verifyApplePurchase({
    required String environment,
    required String productId,
    required String evidence,
  }) async {}

  @override
  Future<void> restoreApplePurchases({
    required String environment,
    required List<String> signedTransactions,
  }) async {}

  @override
  Future<void> verifyGooglePurchase({
    required String productId,
    required String purchaseToken,
    String? birthProfileId,
  }) async {}

  @override
  Future<Map<String, dynamic>> createRazorpayOrder({
    required String logicalSku,
    String? birthProfileId,
  }) async {
    createCalls++;
    if (failCreate) throw StateError('synthetic order failure');
    return const {
      'orderId': 'order_1',
      'keyId': 'rzp_test_public',
      'amountMinor': 47082,
      'baseAmountMinor': 39900,
      'gstAmountMinor': 7182,
      'gstRateBasisPoints': 1800,
      'currency': 'INR',
    };
  }

  @override
  Future<void> verifyRazorpayPayment({
    required String razorpayOrderId,
    required String razorpayPaymentId,
    required String razorpaySignature,
  }) async {
    if (verifyFails) throw StateError('synthetic verification failure');
  }

  @override
  Future<Map<String, dynamic>> getRazorpayOrderStatus(String orderId) async {
    statusCalls++;
    return const {'status': 'CREATED', 'finalized': false};
  }
}

class _RazorpayCheckout implements RazorpayCheckout {
  _RazorpayCheckout({this.cancelled = false});
  final bool cancelled;
  @override
  Future<RazorpayPaymentEvidence> open({
    required String keyId,
    required String orderId,
    required int amountMinor,
    required String currency,
  }) async {
    if (cancelled) throw const RazorpayCheckoutCancelled();
    return const RazorpayPaymentEvidence(
      orderId: 'order_1',
      paymentId: 'payment_1',
      signature: 'signature_1',
    );
  }

  @override
  void dispose() {}
}

class _RazorpayEntitlements implements CareerPremiumEntitlementRefresher {
  CareerEligibilityState value = CareerEligibilityState.ineligible;
  @override
  CareerEligibilityState get eligibilityState => value;

  @override
  Future<void> refreshEligibility() async {}
}

class _LanguageStorage implements CareerExplanationLanguageStorage {
  @override
  Future<String?> readLanguage() async => null;

  @override
  Future<void> writeLanguage(CareerExplanationLanguage language) async {}
}

class _PaywallApi implements PaymentApiClient {
  _PaywallApi({required this.fails, required this.pending});
  final bool fails, pending;
  final restore = Completer<void>();
  @override
  Future<void> verifyApplePurchase({
    required String environment,
    required String productId,
    required String evidence,
  }) async {
    return;
  }

  @override
  Future<void> restoreApplePurchases({
    required String environment,
    required List<String> signedTransactions,
  }) async {
    if (fails) throw StateError('synthetic restore failure');
    if (pending) await restore.future;
  }

  @override
  Future<void> verifyGooglePurchase({
    required String productId,
    required String purchaseToken,
    String? birthProfileId,
  }) async {}

  @override
  Future<Map<String, dynamic>> createRazorpayOrder({
    required String logicalSku,
    String? birthProfileId,
  }) async => const {};

  @override
  Future<void> verifyRazorpayPayment({
    required String razorpayOrderId,
    required String razorpayPaymentId,
    required String razorpaySignature,
  }) async {}

  @override
  Future<Map<String, dynamic>> getRazorpayOrderStatus(String orderId) async =>
      const {};

  @override
  Future<Map<String, dynamic>> getLatestUnresolvedRazorpayOrder({
    required String birthProfileId,
    String? logicalSku,
  }) async => const {'order': null};
}

class _PaywallEntitlement implements CareerPremiumEntitlementRefresher {
  @override
  CareerEligibilityState get eligibilityState =>
      CareerEligibilityState.ineligible;
  @override
  Future<void> refreshEligibility() async {}
}
