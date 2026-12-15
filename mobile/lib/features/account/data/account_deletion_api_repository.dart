import '../../../core/api/api_client.dart';
import '../domain/account_deletion_repository.dart';

class AccountDeletionApiRepository implements AccountDeletionRepository {
  const AccountDeletionApiRepository(this._api);
  final ApiClient _api;

  @override
  Future<AccountDeletionResult> deleteAccount({
    required String confirmation,
  }) async {
    final response = await _api.delete<Map<String, dynamic>>(
      '/v1/me',
      data: {'confirmation': confirmation},
    );
    final deletion = response.data?['deletion'];
    if (deletion is! Map || deletion['status'] != 'COMPLETED') {
      throw const FormatException('Invalid account deletion response.');
    }
    return AccountDeletionResult(status: deletion['status'] as String);
  }
}
