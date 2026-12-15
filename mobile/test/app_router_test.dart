import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:kundlinsights_mobile/app/router/app_router.dart';
import 'package:kundlinsights_mobile/features/career_answers/domain/career_answer.dart';

void main() {
  test(
    'premium return destinations are allowlisted and preserve Career defaults',
    () {
      expect(
        validatedPremiumReturnDestination('/relationships'),
        '/relationships',
      );
      expect(validatedPremiumReturnDestination('https://example.com'), isNull);
      expect(
        premiumSuccessFallbackDestination(returnTo: '/relationships'),
        '/relationships',
      );
      expect(premiumSuccessFallbackDestination(), '/career');
      expect(
        premiumSuccessFallbackDestination(
          returnQuestion: CareerQuestionType.jobFavourabilityTiming,
          returnTo: '/relationships',
        ),
        '/career/answer/${CareerQuestionType.jobFavourabilityTiming.wireName}',
      );
    },
  );

  testWidgets('reopening a timeline route uses separate route-instance keys', (
    tester,
  ) async {
    final router = GoRouter(
      initialLocation: '/career',
      routes: [
        GoRoute(
          path: '/career',
          builder: (context, state) => Scaffold(
            body: TextButton(
              onPressed: () => context.push('/career/timeline/reading-a'),
              child: const Text('Open timeline'),
            ),
          ),
          routes: [
            GoRoute(
              path: 'timeline/:id',
              pageBuilder: (context, state) => MaterialPage<void>(
                key: state.pageKey,
                child: Scaffold(
                  appBar: AppBar(),
                  body: const Text('Career Timeline'),
                ),
              ),
            ),
          ],
        ),
      ],
    );
    addTearDown(router.dispose);

    await tester.pumpWidget(MaterialApp.router(routerConfig: router));
    await tester.tap(find.text('Open timeline'));
    await tester.pumpAndSettle();
    expect(find.text('Career Timeline'), findsOneWidget);

    router.pop();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Open timeline'));
    await tester.pumpAndSettle();

    expect(tester.takeException(), isNull);
    expect(find.text('Career Timeline'), findsOneWidget);
  });
}
