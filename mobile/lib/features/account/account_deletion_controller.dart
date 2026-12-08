import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/errors/api_failure.dart';
import '../../core/storage/secure_state_store.dart';
import '../auth/auth_controller.dart';
import 'domain/account_deletion_repository.dart';

enum AccountDeletionState { idle, deleting, failed, completed }

class AccountDeletionController extends ChangeNotifier {
  AccountDeletionController(this._repository, this._store, this._auth);
  final AccountDeletionRepository _repository;
  final SecureStateStore _store;
  final AuthController _auth;

  AccountDeletionState state = AccountDeletionState.idle;
  String? errorMessage;

  Future<bool> deleteAccount(String confirmation) async {
    if (state == AccountDeletionState.deleting) return false;
    state = AccountDeletionState.deleting;
    errorMessage = null;
    notifyListeners();
    try {
      await _repository.deleteAccount(confirmation: confirmation);
      await _store.clearAppOwnedState();
      state = AccountDeletionState.completed;
      notifyListeners();
      await _auth.logout();
      return true;
    } on ApiFailure catch (error) {
      state = AccountDeletionState.failed;
      errorMessage = error.code == 'RECENT_AUTHENTICATION_REQUIRED'
          ? 'For security, sign out and sign in again before deleting your account.'
          : error.code == 'ACCOUNT_DELETION_IDENTITY_PENDING'
          ? 'Deletion is pending. Please retry; your personal data cannot be recreated while deletion is pending.'
          : 'Account deletion could not be completed. Please try again.';
      notifyListeners();
      return false;
    } catch (_) {
      state = AccountDeletionState.failed;
      errorMessage =
          'Account deletion could not be completed. Please try again.';
      notifyListeners();
      return false;
    }
  }
}

final accountDeletionRepositoryProvider = Provider<AccountDeletionRepository>((
  ref,
) {
  return const UnavailableAccountDeletionRepository();
});

final accountDeletionControllerProvider =
    Provider.family<AccountDeletionController, AuthController>((ref, auth) {
      return AccountDeletionController(
        ref.read(accountDeletionRepositoryProvider),
        ref.read(secureStateStoreProvider),
        auth,
      );
    });
