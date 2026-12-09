import '../../../core/api/api_client.dart';
import '../domain/favourable_time.dart';
import '../domain/favourable_time_repository.dart';

class FavourableTimeApiRepository implements FavourableTimeRepository {
  const FavourableTimeApiRepository(this._client);
  final ApiClient _client;
  @override
  Future<FavourableTime> get({required String birthProfileId}) async {
    final response = await _client.get<Map<String, dynamic>>(
      '/v1/birth-profiles/${Uri.encodeComponent(birthProfileId)}/favourable-time',
    );
    final raw = response.data?['favourableTime'];
    if (raw is! Map<String, dynamic>) {
      throw const FormatException('Malformed Favourable Time response.');
    }
    return FavourableTime.fromJson(raw);
  }
}
