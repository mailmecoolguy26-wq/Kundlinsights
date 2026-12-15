import 'package:flutter_test/flutter_test.dart';
import 'package:kundlinsights_mobile/features/favourable_time/domain/favourable_time.dart';

void main() {
  test(
    'parses preserved classifications, dates, partial state and navigation',
    () {
      final value = FavourableTime.fromJson({
        'contractVersion': 'favourable-time-v1',
        'generatedAt': '2026-12-09T00:00:00.000Z',
        'partial': true,
        'limitations': ['NO_CROSS_DOMAIN_STRENGTH_RANKING'],
        'domains': [
          {
            'domain': 'MARRIAGE',
            'originalClassification': 'SUPPORTIVE_WITH_CONDITIONS',
            'displayCategory': 'CONDITIONAL',
            'currentPhase': 'Mixed',
            'window': {
              'start': '2027-01-01T00:00:00.000Z',
              'end': '2027-02-01T00:00:00.000Z',
              'status': 'UPCOMING',
              'originalClassification': 'SUPPORTIVE_WITH_CONDITIONS',
            },
            'explanation': 'Conditional support.',
            'limitations': ['CONDITIONAL_SUPPORT_ONLY'],
            'availability': 'AVAILABLE',
            'action': {'route': '/relationships'},
          },
        ],
      });
      expect(value.partial, isTrue);
      expect(
        value.domains.single.displayCategory,
        FavourableDisplayCategory.conditional,
      );
      expect(value.domains.single.window!.start, DateTime.utc(2027));
      expect(value.domains.single.actionRoute, '/relationships');
    },
  );
  test('unknown display category fails conservatively', () {
    final value = FavourableDomainItem.fromJson({
      'domain': 'MARRIAGE',
      'displayCategory': 'FUTURE_UNKNOWN',
      'availability': 'AVAILABLE',
      'limitations': [],
      'action': {'route': '/relationships'},
    });
    expect(value.displayCategory, FavourableDisplayCategory.unavailable);
  });
}
