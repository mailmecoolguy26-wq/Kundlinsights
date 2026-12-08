import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kundlinsights_mobile/features/traditional_astrology/domain/traditional_astrology.dart';
import 'package:kundlinsights_mobile/features/traditional_astrology/presentation/traditional_astrology_components.dart';

void main() {
  testWidgets('components disclose eligibility and non-predictive boundaries', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SingleChildScrollView(
            child: Column(
              children: [
                TraditionalChartHeader(
                  chart: TraditionalChartDescriptor(
                    chartId: 'D60',
                    title: 'Shashtiamsha (D60)',
                    traditionalPurpose: 'High-resolution chart.',
                    exposure: ChartExposure.notPublic,
                  ),
                ),
                PlanetaryFactsPanel(
                  facts: const [
                    PlanetaryFact(
                      planet: 'Sun',
                      sign: 'Aries',
                      ownSign: false,
                      moolatrikona: true,
                      exalted: true,
                      debilitated: false,
                      retrograde: false,
                      combust: false,
                    ),
                  ],
                ),
                YogaDetectionPanel(
                  yogas: const [
                    TraditionalYoga(name: 'Gaja Kesari', detected: true),
                  ],
                ),
                AshtakavargaValuesPanel(
                  values: const [AshtakavargaValue(label: 'SAV', value: 337)],
                ),
                const NakshatrafalPanel(
                  view: NakshatrafalView(
                    available: false,
                    reason: 'Canonical Moon placement is unavailable.',
                  ),
                ),
                const VargFaladeshPanel(
                  view: VargFaladeshView(
                    chartId: 'D4',
                    scope: 'Property',
                    available: false,
                    reason: 'Methodology approval required.',
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    expect(find.text('Not publicly certified'), findsOneWidget);
    expect(find.textContaining('not Shadbala'), findsOneWidget);
    expect(find.textContaining('not a guarantee'), findsOneWidget);
    expect(find.text('337 marks'), findsOneWidget);
    expect(find.text('Birth Nakshatra reflection unavailable'), findsOneWidget);
    expect(find.text('D4 · Property'), findsOneWidget);
  });
}
