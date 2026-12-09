import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../profiles/profile_controller.dart';
import 'domain/favourable_time.dart';
import 'domain/favourable_time_repository.dart';

enum FavourableTimeLoadState { initial, loading, loaded, error }

final favourableTimeRepositoryProvider = Provider<FavourableTimeRepository>(
  (ref) => const UnavailableFavourableTimeRepository(),
);
final favourableTimeControllerProvider =
    Provider.family<FavourableTimeController, ProfileController>((
      ref,
      profiles,
    ) {
      final value = FavourableTimeController(
        ref.watch(favourableTimeRepositoryProvider),
        profiles,
      );
      ref.onDispose(value.dispose);
      return value;
    });

class FavourableTimeController extends ChangeNotifier {
  FavourableTimeController(this._repository, this._profiles) {
    _profiles.addListener(_profileChanged);
  }
  final FavourableTimeRepository _repository;
  final ProfileController _profiles;
  final Map<String, FavourableTime> _cache = {};
  FavourableTimeLoadState state = FavourableTimeLoadState.initial;
  FavourableTime? result;
  Object? error;
  int _generation = 0;
  String? _profileId;
  bool _disposed = false;
  bool get hasActiveProfile => _profiles.activeProfile?.id.isNotEmpty == true;
  Future<void> load({bool force = false}) async {
    final id = _profiles.activeProfile?.id;
    if (id == null || id.isEmpty) {
      result = null;
      state = FavourableTimeLoadState.initial;
      notifyListeners();
      return;
    }
    final generation = ++_generation;
    _profileId = id;
    final cached = _cache[id];
    if (!force && cached != null) {
      result = cached;
      state = FavourableTimeLoadState.loaded;
      notifyListeners();
      return;
    }
    result = cached;
    error = null;
    state = cached == null
        ? FavourableTimeLoadState.loading
        : FavourableTimeLoadState.loaded;
    notifyListeners();
    try {
      final value = await _repository.get(birthProfileId: id);
      if (!_current(generation, id)) return;
      _cache[id] = value;
      result = value;
      state = FavourableTimeLoadState.loaded;
    } catch (value) {
      if (!_current(generation, id)) return;
      error = value;
      result = cached;
      state = cached == null
          ? FavourableTimeLoadState.error
          : FavourableTimeLoadState.loaded;
    }
    if (!_disposed) notifyListeners();
  }

  bool _current(int generation, String id) =>
      !_disposed &&
      generation == _generation &&
      _profileId == id &&
      _profiles.activeProfile?.id == id;
  void _profileChanged() {
    final id = _profiles.activeProfile?.id;
    if (id == _profileId) return;
    _generation++;
    _profileId = id;
    result = id == null ? null : _cache[id];
    error = null;
    state = result == null
        ? FavourableTimeLoadState.initial
        : FavourableTimeLoadState.loaded;
    if (!_disposed) notifyListeners();
    if (id != null && id.isNotEmpty) unawaited(load());
  }

  void invalidateProfile(String profileId) {
    _cache.remove(profileId);
    if (_profiles.activeProfile?.id != profileId) return;
    _generation++;
    result = null;
    error = null;
    state = FavourableTimeLoadState.initial;
    notifyListeners();
    unawaited(load(force: true));
  }

  @override
  void dispose() {
    _disposed = true;
    _profiles.removeListener(_profileChanged);
    super.dispose();
  }
}
