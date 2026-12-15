import 'favourable_time.dart';

abstract interface class FavourableTimeRepository {
  Future<FavourableTime> get({required String birthProfileId});
}

class UnavailableFavourableTimeRepository implements FavourableTimeRepository {
  const UnavailableFavourableTimeRepository();
  @override
  Future<FavourableTime> get({required String birthProfileId}) =>
      Future.error(StateError('Favourable Time is unavailable.'));
}
