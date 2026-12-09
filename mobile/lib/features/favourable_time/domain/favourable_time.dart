enum FavourableDisplayCategory {
  supportive,
  conditional,
  contextual,
  unavailable,
  premiumRequired,
}

class FavourableWindow {
  const FavourableWindow({
    required this.start,
    required this.end,
    required this.status,
    this.originalClassification,
  });
  final DateTime start;
  final DateTime end;
  final String status;
  final String? originalClassification;
  factory FavourableWindow.fromJson(Map<String, dynamic> json) {
    final start = DateTime.tryParse(json['start'] as String? ?? ''),
        end = DateTime.tryParse(json['end'] as String? ?? '');
    if (start == null || end == null || !end.isAfter(start)) {
      throw const FormatException('Invalid favourable-time window.');
    }
    return FavourableWindow(
      start: start.toUtc(),
      end: end.toUtc(),
      status: json['status'] as String? ?? 'UPCOMING',
      originalClassification: json['originalClassification'] as String?,
    );
  }
}

class FavourableDomainItem {
  const FavourableDomainItem({
    required this.domain,
    required this.displayCategory,
    required this.availability,
    required this.limitations,
    required this.actionRoute,
    this.originalClassification,
    this.currentPhase,
    this.window,
    this.explanation,
  });
  final String domain;
  final String? originalClassification;
  final FavourableDisplayCategory displayCategory;
  final String? currentPhase;
  final FavourableWindow? window;
  final String? explanation;
  final List<String> limitations;
  final String availability;
  final String actionRoute;
  factory FavourableDomainItem.fromJson(Map<String, dynamic> json) {
    final raw = json['displayCategory'] as String? ?? 'UNAVAILABLE';
    final category = switch (raw) {
      'SUPPORTIVE' => FavourableDisplayCategory.supportive,
      'CONDITIONAL' => FavourableDisplayCategory.conditional,
      'CONTEXTUAL' => FavourableDisplayCategory.contextual,
      'PREMIUM_REQUIRED' => FavourableDisplayCategory.premiumRequired,
      _ => FavourableDisplayCategory.unavailable,
    };
    final action = json['action'] is Map
        ? Map<String, dynamic>.from(json['action'] as Map)
        : const <String, dynamic>{};
    return FavourableDomainItem(
      domain: json['domain'] as String? ?? 'UNKNOWN',
      originalClassification: json['originalClassification'] as String?,
      displayCategory: category,
      currentPhase: json['currentPhase'] as String?,
      window: json['window'] is Map
          ? FavourableWindow.fromJson(
              Map<String, dynamic>.from(json['window'] as Map),
            )
          : null,
      explanation: json['explanation'] as String?,
      limitations: List<String>.unmodifiable(
        (json['limitations'] as List? ?? const []).whereType<String>(),
      ),
      availability:
          json['availability'] as String? ?? 'TEMPORARILY_UNAVAILABLE',
      actionRoute: action['route'] as String? ?? '/home',
    );
  }
}

class FavourableTime {
  const FavourableTime({
    required this.contractVersion,
    required this.generatedAt,
    required this.partial,
    required this.domains,
    required this.limitations,
  });
  final String contractVersion;
  final DateTime generatedAt;
  final bool partial;
  final List<FavourableDomainItem> domains;
  final List<String> limitations;
  factory FavourableTime.fromJson(Map<String, dynamic> json) => FavourableTime(
    contractVersion: json['contractVersion'] as String? ?? '',
    generatedAt: DateTime.parse(json['generatedAt'] as String).toUtc(),
    partial: json['partial'] == true,
    domains: List<FavourableDomainItem>.unmodifiable(
      (json['domains'] as List? ?? const []).whereType<Map>().map(
        (item) =>
            FavourableDomainItem.fromJson(Map<String, dynamic>.from(item)),
      ),
    ),
    limitations: List<String>.unmodifiable(
      (json['limitations'] as List? ?? const []).whereType<String>(),
    ),
  );
}
