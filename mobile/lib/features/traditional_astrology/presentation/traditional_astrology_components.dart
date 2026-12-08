import 'package:flutter/material.dart';

import '../domain/traditional_astrology.dart';

class TraditionalChartHeader extends StatelessWidget {
  const TraditionalChartHeader({super.key, required this.chart});
  final TraditionalChartDescriptor chart;
  @override
  Widget build(BuildContext context) => Semantics(
    label: '${chart.title}. ${chart.traditionalPurpose}',
    child: ListTile(
      title: Text(chart.title),
      subtitle: Text(chart.traditionalPurpose),
      trailing: Chip(
        label: Text(
          chart.isPublic ? 'Calculated placements' : 'Not publicly certified',
        ),
      ),
    ),
  );
}

class PlanetaryFactsPanel extends StatelessWidget {
  const PlanetaryFactsPanel({super.key, required this.facts});
  final List<PlanetaryFact> facts;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final fact in facts)
        ListTile(
          title: Text('${fact.planet} · ${fact.sign}'),
          subtitle: Text(_labels(fact).join(' · ')),
        ),
      const Padding(
        padding: EdgeInsets.all(8),
        child: Text(
          'Traditional indicators are shown separately; this is not Shadbala or a combined strength score.',
        ),
      ),
    ],
  );
  List<String> _labels(PlanetaryFact f) => [
    if (f.ownSign == true) 'Own sign',
    if (f.moolatrikona == true) 'Moolatrikona',
    if (f.exalted == true) 'Exalted',
    if (f.debilitated == true) 'Debilitated',
    if (f.retrograde == true) 'Retrograde',
    if (f.combust == true) 'Combust',
    if (![
      f.ownSign,
      f.moolatrikona,
      f.exalted,
      f.debilitated,
      f.retrograde,
      f.combust,
    ].contains(true))
      'No highlighted indicator',
  ];
}

class YogaDetectionPanel extends StatelessWidget {
  const YogaDetectionPanel({super.key, required this.yogas});
  final List<TraditionalYoga> yogas;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final yoga in yogas)
        ListTile(
          title: Text(yoga.name),
          trailing: Text(yoga.detected ? 'Detected' : 'Not detected'),
        ),
      const Padding(
        padding: EdgeInsets.all(8),
        child: Text(
          'A detected Yoga is a rule match, not a guarantee of life outcomes.',
        ),
      ),
    ],
  );
}

class AshtakavargaValuesPanel extends StatelessWidget {
  const AshtakavargaValuesPanel({super.key, required this.values});
  final List<AshtakavargaValue> values;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final item in values)
        ListTile(
          title: Text(item.label),
          trailing: Text('${item.value} ${item.unit}'),
        ),
      const Padding(
        padding: EdgeInsets.all(8),
        child: Text(
          'Values preserve their source calculation conventions; no interpretation thresholds are applied.',
        ),
      ),
    ],
  );
}

class NakshatrafalPanel extends StatelessWidget {
  const NakshatrafalPanel({super.key, required this.view});
  final NakshatrafalView view;

  @override
  Widget build(BuildContext context) {
    if (!view.available) {
      return ListTile(
        title: const Text('Birth Nakshatra reflection unavailable'),
        subtitle: Text(
          view.reason ?? 'Canonical Moon placement is unavailable.',
        ),
      );
    }
    return ExpansionTile(
      title: Text('${view.nakshatra} · Pada ${view.pada}'),
      children: [
        ListTile(
          title: const Text('Traditional reflection'),
          subtitle: Text(view.temperament ?? 'Unavailable'),
        ),
        ListTile(
          title: const Text('Constructive guidance'),
          subtitle: Text(view.guidance ?? 'Unavailable'),
        ),
        const Padding(
          padding: EdgeInsets.all(12),
          child: Text(
            'This is a traditional reflection prompt, not a medical claim or guaranteed outcome.',
          ),
        ),
      ],
    );
  }
}

class VargFaladeshPanel extends StatelessWidget {
  const VargFaladeshPanel({super.key, required this.view});
  final VargFaladeshView view;

  @override
  Widget build(BuildContext context) => ExpansionTile(
    title: Text('${view.chartId} · ${view.scope}'),
    children: [
      Padding(
        padding: const EdgeInsets.all(12),
        child: Text(
          view.available
              ? 'Traditional interpretation available.'
              : view.reason ?? 'Traditional interpretation is unavailable pending methodology approval.',
        ),
      ),
    ],
  );
}
