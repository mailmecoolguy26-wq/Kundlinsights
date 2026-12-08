enum ChartExposure { publicFacts, validatedPublic, notPublic }

class TraditionalChartDescriptor {
  const TraditionalChartDescriptor({
    required this.chartId,
    required this.title,
    required this.traditionalPurpose,
    required this.exposure,
  });
  final String chartId;
  final String title;
  final String traditionalPurpose;
  final ChartExposure exposure;
  bool get isPublic => exposure != ChartExposure.notPublic;
}

class PlanetaryFact {
  const PlanetaryFact({
    required this.planet,
    required this.sign,
    required this.ownSign,
    required this.moolatrikona,
    required this.exalted,
    required this.debilitated,
    required this.retrograde,
    required this.combust,
  });
  final String planet;
  final String sign;
  final bool? ownSign, moolatrikona, exalted, debilitated, retrograde, combust;
}

class TraditionalYoga {
  const TraditionalYoga({required this.name, required this.detected});
  final String name;
  final bool detected;
}

class AshtakavargaValue {
  const AshtakavargaValue({
    required this.label,
    required this.value,
    this.unit = 'marks',
  });
  final String label;
  final num value;
  final String unit;
}

class NakshatrafalView {
  const NakshatrafalView({
    required this.available,
    this.nakshatra,
    this.pada,
    this.temperament,
    this.guidance,
    this.reason,
  });
  final bool available;
  final String? nakshatra;
  final int? pada;
  final String? temperament;
  final String? guidance;
  final String? reason;
}

class VargFaladeshView {
  const VargFaladeshView({
    required this.chartId,
    required this.scope,
    required this.available,
    this.reason,
  });
  final String chartId;
  final String scope;
  final bool available;
  final String? reason;
}
