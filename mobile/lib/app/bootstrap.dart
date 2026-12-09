import 'dart:async';

import 'package:flutter/widgets.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../core/config/app_config.dart';
import '../core/config/development_flags.dart';
import '../core/api/api_client.dart';
import '../core/analytics/analytics.dart';
import '../core/storage/secure_state_store.dart';
import '../core/push/push_notification_service.dart';
import '../core/push/push_notification_api_repository.dart';
import '../features/auth/auth_controller.dart';
import '../features/auth/data/auth_api_token_source.dart';
import '../features/auth/data/supabase_auth_repository.dart';
import '../features/auth/domain/auth_repository.dart';
import '../features/account/account_deletion_controller.dart';
import '../features/account/data/account_deletion_api_repository.dart';
import '../features/account/domain/account_deletion_repository.dart';
import '../features/profiles/data/birth_profile_api_repository.dart';
import '../features/profiles/domain/birth_profile_repository.dart';
import '../features/profiles/profile_controller.dart';
import '../features/natal/data/natal_summary_api_repository.dart';
import '../features/natal/domain/natal_summary_repository.dart';
import '../features/natal/natal_summary_controller.dart';
import '../features/divisional/data/divisional_chart_api_repository.dart';
import '../features/divisional/domain/divisional_chart_repository.dart';
import '../features/divisional/divisional_chart_controller.dart';
import '../features/vimshottari/data/vimshottari_api_repository.dart';
import '../features/vimshottari/domain/vimshottari_repository.dart';
import '../features/vimshottari/vimshottari_controller.dart';
import '../features/transits/data/transit_snapshot_api_repository.dart';
import '../features/transits/domain/transit_snapshot_repository.dart';
import '../features/transits/transit_snapshot_controller.dart';
import '../features/ashtakavarga/data/ashtakavarga_repository.dart';
import '../features/ashtakavarga/domain/ashtakavarga.dart';
import '../features/ashtakavarga/domain/ashtakavarga_repository.dart';
import '../features/ashtakavarga/ashtakavarga_controller.dart';
import '../features/readings/data/reading_api_repository.dart';
import '../features/readings/domain/reading_repository.dart';
import '../features/readings/reading_controller.dart';
import '../features/readings/data/career_reading_generation_api_repository.dart';
import '../features/readings/domain/career_reading_generation.dart';
import '../features/readings/career_reading_generation_controller.dart';
import '../features/career_events/data/career_event_api_repository.dart';
import '../features/career_events/domain/career_event_repository.dart';
import '../features/career_events/career_event_controller.dart';
import '../features/life_events/data/life_event_api_repository.dart';
import '../features/life_events/domain/life_event_repository.dart';
import '../features/life_events/life_event_controller.dart';
import '../features/payments/data/apple_store_purchase_service.dart';
import '../features/payments/data/debug_local_storekit_entitlement_session.dart';
import '../features/payments/data/google_play_purchase_service.dart';
import '../features/payments/data/career_premium_product_loader.dart';
import '../features/payments/career_premium_product_controller.dart';
import '../features/payments/data/payment_api_client.dart';
import '../features/payments/data/razorpay_purchase_service.dart';
import '../features/career_chat/data/career_chat_api_repository.dart';
import '../features/career_chat/career_chat_controller.dart';
import '../features/career_chat/domain/career_chat_repository.dart';
import '../features/career_answers/data/career_answer_api_repository.dart';
import '../features/career_answers/data/career_decision_api_repository.dart';
import '../features/career_answers/data/debug_job_favourability_preview_repository.dart';
import '../features/career_answers/domain/career_answer_repository.dart';
import '../features/career_answers/career_answer_controller.dart';
import '../features/career_answers/career_decision_controller.dart';
import '../features/vehicle/data/vehicle_answer_api_repository.dart';
import '../features/vehicle/domain/vehicle_answer_repository.dart';
import '../features/vehicle/vehicle_answer_controller.dart';
import '../features/property/data/property_answer_api_repository.dart';
import '../features/property/domain/property_answer_repository.dart';
import '../features/property/property_answer_controller.dart';
import '../features/wealth/data/wealth_answer_api_repository.dart';
import '../features/wealth/domain/wealth_answer_repository.dart';
import '../features/wealth/wealth_answer_controller.dart';
import '../features/relationships/data/relationship_answer_api_repository.dart';
import '../features/relationships/domain/relationship_answer_repository.dart';
import '../features/relationships/relationship_answer_controller.dart';
import '../features/family_expansion/family_expansion_answer_api_repository.dart';
import '../features/family_expansion/family_expansion_answer_repository.dart';
import '../features/family_expansion/family_expansion_answer_controller.dart';
import '../features/favourable_time/data/favourable_time_api_repository.dart';
import '../features/favourable_time/domain/favourable_time_repository.dart';
import '../features/favourable_time/favourable_time_controller.dart';
import '../features/tarot/data/tarot_api_repository.dart';
import '../features/tarot/domain/tarot_repository.dart';
import '../features/tarot/tarot_controller.dart';
import 'app.dart';

Future<void> bootstrap() async {
  WidgetsFlutterBinding.ensureInitialized();
  final config = AppConfig.fromEnvironment();

  if (kDebugMode && config == null) {
    throw StateError(
      'TaraVerse mobile configuration is missing. '
      'Run the app with ./scripts/run-mobile-dev.sh so SUPABASE_URL, '
      'SUPABASE_ANON_KEY, and API_BASE_URL are provided.',
    );
  }
  final AuthRepository repository;
  final BirthProfileRepository profileRepository;
  final NatalSummaryRepository natalSummaryRepository;
  final DivisionalChartRepository divisionalChartRepository;
  final VimshottariRepository vimshottariRepository;
  final TransitSnapshotRepository transitSnapshotRepository;
  final AshtakavargaRepository ashtakavargaRepository;
  final ReadingRepository readingRepository;
  final CareerReadingGenerationRepository generationRepository;
  final CareerEventRepository careerEventRepository;
  final LifeEventRepository lifeEventRepository;
  final PaymentApiClient paymentApi;
  final CareerChatRepository careerChatRepository;
  final CareerAnswerRepository careerAnswerRepository;
  final CareerDecisionRepository careerDecisionRepository;
  final VehicleAnswerRepository vehicleAnswerRepository;
  final PropertyAnswerRepository propertyAnswerRepository;
  final WealthAnswerRepository wealthAnswerRepository;
  final RelationshipAnswerRepository relationshipAnswerRepository;
  final FamilyExpansionAnswerRepository familyExpansionAnswerRepository;
  final FavourableTimeRepository favourableTimeRepository;
  final TarotRepository tarotRepository;
  final AccountDeletionRepository accountDeletionRepository;
  FirebasePushNotificationService? pushNotifications;
  final storePurchaseService = AppleStorePurchaseService(
    client: InAppPurchaseStorePurchaseClient(InAppPurchase.instance),
    careerPremiumAnnualAppleProductId:
        config?.careerPremiumAnnualAppleProductId,
    careerPremium6MonthAppleProductId:
        config?.careerPremium6MonthAppleProductId,
    careerPremium12MonthAppleProductId:
        config?.careerPremium12MonthAppleProductId,
    careerPremiumAddOn6MonthAppleProductId:
        config?.careerPremiumAddOn6MonthAppleProductId,
    careerPremiumAddOn12MonthAppleProductId:
        config?.careerPremiumAddOn12MonthAppleProductId,
  );
  final googlePlayPurchaseService = GooglePlayPurchaseService(
    client: InAppPurchaseStorePurchaseClient(InAppPurchase.instance),
    careerPremiumAnnualGoogleProductId:
        config?.careerPremiumAnnualGoogleProductId,
    careerPremium6MonthGoogleProductId:
        config?.careerPremium6MonthGoogleProductId,
    careerPremium12MonthGoogleProductId:
        config?.careerPremium12MonthGoogleProductId,
    careerPremiumAddOn6MonthGoogleProductId:
        config?.careerPremiumAddOn6MonthGoogleProductId,
    careerPremiumAddOn12MonthGoogleProductId:
        config?.careerPremiumAddOn12MonthGoogleProductId,
  );
  final premiumProductLoader = selectCareerPremiumProductLoader(
    platform: defaultTargetPlatform == TargetPlatform.android
        ? CareerPremiumStorePlatform.googlePlay
        : CareerPremiumStorePlatform.apple,
    apple: storePurchaseService,
    googlePlay: googlePlayPurchaseService,
  );
  if (config == null) {
    repository = _UnavailableAuthRepository();
    profileRepository = const UnavailableBirthProfileRepository();
    natalSummaryRepository = const UnavailableNatalSummaryRepository();
    divisionalChartRepository = const UnavailableDivisionalChartRepository();
    vimshottariRepository = const UnavailableVimshottariRepository();
    transitSnapshotRepository = const UnavailableTransitSnapshotRepository();
    ashtakavargaRepository = const _UnavailableAshtakavargaRepository();
    readingRepository = const UnavailableReadingRepository();
    generationRepository = _UnavailableGenerationRepository();
    careerEventRepository = const UnavailableCareerEventRepository();
    lifeEventRepository = const UnavailableLifeEventRepository();
    paymentApi = const UnavailablePaymentApiClient();
    careerChatRepository = const UnavailableCareerChatRepository();
    careerAnswerRepository = const UnavailableCareerAnswerRepository();
    careerDecisionRepository = const UnavailableCareerDecisionRepository();
    vehicleAnswerRepository = const UnavailableVehicleAnswerRepository();
    propertyAnswerRepository = const UnavailablePropertyAnswerRepository();
    wealthAnswerRepository = const UnavailableWealthAnswerRepository();
    relationshipAnswerRepository =
        const UnavailableRelationshipAnswerRepository();
    familyExpansionAnswerRepository =
        const UnavailableFamilyExpansionAnswerRepository();
    favourableTimeRepository = const UnavailableFavourableTimeRepository();
    tarotRepository = const UnavailableTarotRepository();
    accountDeletionRepository = const UnavailableAccountDeletionRepository();
  } else {
    await Supabase.initialize(
      url: config.supabaseUrl,
      publishableKey: config.supabaseAnonKey,
    );
    repository = SupabaseAuthRepository(Supabase.instance.client);
    final apiClient = ApiClient(
      config: config,
      tokens: AuthApiTokenSource(repository),
    );
    profileRepository = BirthProfileApiRepository(apiClient);
    natalSummaryRepository = NatalSummaryApiRepository(apiClient);
    divisionalChartRepository = DivisionalChartApiRepository(apiClient);
    vimshottariRepository = VimshottariApiRepository(apiClient);
    transitSnapshotRepository = TransitSnapshotApiRepository(apiClient);
    ashtakavargaRepository = AshtakavargaApiRepository(apiClient);
    readingRepository = ReadingApiRepository(apiClient);
    generationRepository = CareerReadingGenerationApiRepository(apiClient);
    careerEventRepository = CareerEventApiRepository(apiClient);
    lifeEventRepository = LifeEventApiRepository(apiClient);
    paymentApi = AuthenticatedPaymentApiClient(apiClient);
    careerChatRepository = CareerChatApiRepository(apiClient);
    final answerApiRepository = CareerAnswerApiRepository(apiClient);
    careerDecisionRepository = CareerDecisionApiRepository(apiClient);
    vehicleAnswerRepository = VehicleAnswerApiRepository(apiClient);
    propertyAnswerRepository = PropertyAnswerApiRepository(apiClient);
    wealthAnswerRepository = WealthAnswerApiRepository(apiClient);
    relationshipAnswerRepository = RelationshipAnswerApiRepository(apiClient);
    familyExpansionAnswerRepository = FamilyExpansionAnswerApiRepository(
      apiClient,
    );
    favourableTimeRepository = FavourableTimeApiRepository(apiClient);
    tarotRepository = TarotApiRepository(apiClient);
    accountDeletionRepository = AccountDeletionApiRepository(apiClient);
    careerAnswerRepository = DevelopmentFlags.careerPremiumUiPreviewEnabled
        ? DebugJobFavourabilityPreviewRepository(answerApiRepository)
        : answerApiRepository;
    pushNotifications = FirebasePushNotificationService(
      store: const SecureStateStore(),
      api: PushNotificationApiRepository(apiClient),
    );
  }
  final analytics = Analytics(const NoopAnalyticsProvider());
  final debugLocalStoreKitEntitlementSession = kDebugMode
      ? DebugLocalStoreKitEntitlementSession(
          enabled: DevelopmentFlags.appleLocalStoreKitTestingEnabled,
        )
      : null;
  final controller = AuthController(
    repository,
    analytics: analytics,
    beforeLogout: () async {
      try {
        await pushNotifications?.logout();
      } catch (_) {}
    },
  );
  await controller.restore();
  // Firebase and registration are best-effort: neither may block sign-in or app startup.
  if (pushNotifications != null && await pushNotifications.initialize()) {
    await pushNotifications.captureInitialMessage();
    if (controller.state.status == AuthStatus.authenticated) {
      try {
        await pushNotifications.registerAuthenticatedUser();
      } catch (_) {}
    }
    controller.addListener(() async {
      if (controller.state.status == AuthStatus.authenticated) {
        try {
          await pushNotifications?.registerAuthenticatedUser();
        } catch (_) {}
      }
    });
  }
  runApp(
    ProviderScope(
      overrides: [
        analyticsProvider.overrideWithValue(analytics),
        secureStateStoreProvider.overrideWithValue(const SecureStateStore()),
        birthProfileRepositoryProvider.overrideWithValue(profileRepository),
        natalSummaryRepositoryProvider.overrideWithValue(
          natalSummaryRepository,
        ),
        divisionalChartRepositoryProvider.overrideWithValue(
          divisionalChartRepository,
        ),
        vimshottariRepositoryProvider.overrideWithValue(vimshottariRepository),
        transitSnapshotRepositoryProvider.overrideWithValue(
          transitSnapshotRepository,
        ),
        ashtakavargaRepositoryProvider.overrideWithValue(
          ashtakavargaRepository,
        ),
        readingRepositoryProvider.overrideWithValue(readingRepository),
        careerReadingGenerationRepositoryProvider.overrideWithValue(
          generationRepository,
        ),
        careerEventRepositoryProvider.overrideWithValue(careerEventRepository),
        lifeEventRepositoryProvider.overrideWithValue(lifeEventRepository),
        appleStorePurchaseServiceProvider.overrideWithValue(
          storePurchaseService,
        ),
        googlePlayPurchaseServiceProvider.overrideWithValue(
          googlePlayPurchaseService,
        ),
        careerPremiumProductLoaderProvider.overrideWithValue(
          premiumProductLoader,
        ),
        paymentApiClientProvider.overrideWithValue(paymentApi),
        debugLocalStoreKitEntitlementSessionProvider.overrideWithValue(
          debugLocalStoreKitEntitlementSession,
        ),
        careerChatRepositoryProvider.overrideWithValue(careerChatRepository),
        careerAnswerRepositoryProvider.overrideWithValue(
          careerAnswerRepository,
        ),
        careerDecisionRepositoryProvider.overrideWithValue(
          careerDecisionRepository,
        ),
        vehicleAnswerRepositoryProvider.overrideWithValue(
          vehicleAnswerRepository,
        ),
        propertyAnswerRepositoryProvider.overrideWithValue(
          propertyAnswerRepository,
        ),
        wealthAnswerRepositoryProvider.overrideWithValue(
          wealthAnswerRepository,
        ),
        relationshipAnswerRepositoryProvider.overrideWithValue(
          relationshipAnswerRepository,
        ),
        familyExpansionAnswerRepositoryProvider.overrideWithValue(
          familyExpansionAnswerRepository,
        ),
        favourableTimeRepositoryProvider.overrideWithValue(
          favourableTimeRepository,
        ),
        tarotRepositoryProvider.overrideWithValue(tarotRepository),
        accountDeletionRepositoryProvider.overrideWithValue(
          accountDeletionRepository,
        ),
      ],
      child: KundlInsightsApp(
        authController: controller,
        pushNotifications: pushNotifications,
        razorpayPaymentApi:
            config?.isRazorpayCareerPremiumEligible == true &&
                defaultTargetPlatform == TargetPlatform.android
            ? paymentApi
            : null,
        razorpayCheckout:
            config?.isRazorpayCareerPremiumEligible == true &&
                defaultTargetPlatform == TargetPlatform.android
            ? RazorpayPurchaseService()
            : null,
        privacyPolicyUrl: config?.privacyPolicyUrl,
        termsOfServiceUrl: config?.termsOfServiceUrl,
        accountDeletionUrl: config?.accountDeletionUrl,
      ),
    ),
  );
}

class _UnavailableGenerationRepository
    implements CareerReadingGenerationRepository {
  @override
  Future<CareerEligibility> getCareerEligibility({
    required String birthProfileId,
  }) => Future.error(StateError('Configuration is required.'));
  @override
  Future<CreatedCareerReading> createCareerReading({
    required String birthProfileId,
    required String idempotencyKey,
  }) => Future.error(StateError('Configuration is required.'));
}

class _UnavailableAshtakavargaRepository implements AshtakavargaRepository {
  const _UnavailableAshtakavargaRepository();

  @override
  Future<Ashtakavarga> getAshtakavarga({required String birthProfileId}) =>
      Future<Ashtakavarga>.error(StateError('Configuration is required.'));
}

class _UnavailableAuthRepository implements AuthRepository {
  final _states = StreamController<AuthSnapshot>.broadcast();
  @override
  Stream<AuthSnapshot> get states => _states.stream;
  @override
  Future<String?> accessToken() async => null;
  @override
  Future<String?> refreshAccessToken() async => null;
  @override
  Future<AuthSnapshot> restore() async =>
      const AuthSnapshot(AuthStatus.unauthenticated);
  @override
  Future<void> signIn({
    required String email,
    required String password,
  }) async => throw StateError('Configuration is required.');
  @override
  Future<bool> signUp({
    required String email,
    required String password,
  }) async => throw StateError('Configuration is required.');
  @override
  Future<void> signOut() async {}
}
