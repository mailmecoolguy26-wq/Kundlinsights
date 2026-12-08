class AccountDeletionResult {
  const AccountDeletionResult({required this.status});
  final String status;
}

abstract interface class AccountDeletionRepository {
  Future<AccountDeletionResult> deleteAccount({required String confirmation});
}

class UnavailableAccountDeletionRepository
    implements AccountDeletionRepository {
  const UnavailableAccountDeletionRepository();
  @override
  Future<AccountDeletionResult> deleteAccount({required String confirmation}) =>
      Future<AccountDeletionResult>.error(
        StateError('Configuration is required.'),
      );
}
