import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kundlinsights_mobile/core/errors/api_failure.dart';
import 'package:kundlinsights_mobile/core/storage/secure_state_store.dart';
import 'package:kundlinsights_mobile/features/account/account_deletion_controller.dart';
import 'package:kundlinsights_mobile/features/account/domain/account_deletion_repository.dart';
import 'package:kundlinsights_mobile/features/account/profile_screen.dart';
import 'package:kundlinsights_mobile/features/auth/auth_controller.dart';
import 'package:kundlinsights_mobile/features/auth/domain/auth_repository.dart';
import 'package:kundlinsights_mobile/features/profiles/domain/birth_profile_repository.dart';
import 'package:kundlinsights_mobile/features/profiles/profile_controller.dart';
import 'package:kundlinsights_mobile/l10n/app_localizations.dart';

void main() {
  test(
    'successful deletion clears app-owned state and signs out locally',
    () async {
      final authRepo = _AuthRepo();
      final auth = AuthController(authRepo);
      await auth.restore();
      final deletionRepo = _DeletionRepo();
      final store = _Store();
      final controller = AccountDeletionController(deletionRepo, store, auth);

      expect(await controller.deleteAccount('DELETE'), isTrue);
      expect(deletionRepo.confirmations, ['DELETE']);
      expect(store.cleared, isTrue);
      expect(authRepo.signOutCalls, 1);
      expect(controller.state, AccountDeletionState.completed);
      auth.dispose();
      authRepo.dispose();
    },
  );

  test(
    'failure preserves local state and exposes only a safe retry message',
    () async {
      final authRepo = _AuthRepo();
      final auth = AuthController(authRepo);
      await auth.restore();
      final deletionRepo = _DeletionRepo()
        ..failure = const ApiFailure(
          ApiFailureKind.unauthenticated,
          code: 'RECENT_AUTHENTICATION_REQUIRED',
        );
      final store = _Store();
      final controller = AccountDeletionController(deletionRepo, store, auth);

      expect(await controller.deleteAccount('DELETE'), isFalse);
      expect(store.cleared, isFalse);
      expect(authRepo.signOutCalls, 0);
      expect(controller.errorMessage, contains('sign out and sign in again'));
      auth.dispose();
      authRepo.dispose();
    },
  );

  testWidgets('Profile requires consequences and exact typed confirmation', (
    tester,
  ) async {
    final authRepo = _AuthRepo();
    final auth = AuthController(authRepo);
    await auth.restore();
    final profiles = ProfileController(
      const UnavailableBirthProfileRepository(),
      auth,
    );
    final deletionRepo = _DeletionRepo();
    final deletion = AccountDeletionController(deletionRepo, _Store(), auth);
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: ProfileScreen(
          authController: auth,
          profileController: profiles,
          accountDeletion: deletion,
          privacyPolicyUrl: Uri.parse('https://example.test/privacy'),
          termsOfServiceUrl: Uri.parse('https://example.test/terms'),
          accountDeletionUrl: Uri.parse(
            'https://example.test/account-deletion',
          ),
        ),
      ),
    );
    await tester.scrollUntilVisible(
      find.byKey(const ValueKey('delete-account-button')),
      300,
    );
    expect(find.text('Privacy Policy'), findsOneWidget);
    expect(find.text('Terms of Service'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('delete-account-button')));
    await tester.pumpAndSettle();
    expect(find.textContaining('not automatically cancelled'), findsOneWidget);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(deletionRepo.confirmations, isEmpty);
    await tester.tap(find.byKey(const ValueKey('delete-account-button')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('continue-account-deletion')));
    await tester.pumpAndSettle();
    final confirm = tester.widget<TextButton>(
      find.byKey(const ValueKey('confirm-account-deletion')),
    );
    expect(confirm.onPressed, isNull);
    await tester.enterText(
      find.byKey(const ValueKey('delete-account-confirmation')),
      'DELETE',
    );
    await tester.pump();
    await tester.tap(find.byKey(const ValueKey('confirm-account-deletion')));
    await tester.pumpAndSettle();
    expect(deletionRepo.confirmations, ['DELETE']);
    profiles.dispose();
    auth.dispose();
    authRepo.dispose();
  });
}

class _DeletionRepo implements AccountDeletionRepository {
  Object? failure;
  final confirmations = <String>[];
  @override
  Future<AccountDeletionResult> deleteAccount({
    required String confirmation,
  }) async {
    confirmations.add(confirmation);
    if (failure != null) throw failure!;
    return const AccountDeletionResult(status: 'COMPLETED');
  }
}

class _Store extends SecureStateStore {
  bool cleared = false;
  @override
  Future<void> clearAppOwnedState() async {
    cleared = true;
  }
}

class _AuthRepo implements AuthRepository {
  final controller = StreamController<AuthSnapshot>.broadcast();
  var authenticated = true;
  var signOutCalls = 0;
  @override
  Stream<AuthSnapshot> get states => controller.stream;
  @override
  Future<String?> accessToken() async => null;
  @override
  Future<String?> refreshAccessToken() async => null;
  @override
  Future<AuthSnapshot> restore() async => authenticated
      ? const AuthSnapshot(AuthStatus.authenticated, subject: 'qa')
      : const AuthSnapshot(AuthStatus.unauthenticated);
  @override
  Future<void> signIn({
    required String email,
    required String password,
  }) async {}
  @override
  Future<bool> signUp({
    required String email,
    required String password,
  }) async => true;
  @override
  Future<void> signOut() async {
    signOutCalls += 1;
    authenticated = false;
    controller.add(const AuthSnapshot(AuthStatus.unauthenticated));
  }

  void dispose() => controller.close();
}
