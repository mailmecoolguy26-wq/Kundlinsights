import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart';
import 'package:url_launcher/url_launcher.dart';

import '../auth/auth_controller.dart';
import '../../l10n/app_localizations.dart';
import '../profiles/profile_controller.dart';
import '../readings/career_explanation_language.dart';
import '../../core/push/push_notification_service.dart';
import 'account_deletion_controller.dart';

import 'package:go_router/go_router.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({
    super.key,
    required this.authController,
    required this.profileController,
    this.careerExplanationLanguage,
    this.pushNotifications,
    this.accountDeletion,
    this.privacyPolicyUrl,
    this.termsOfServiceUrl,
    this.accountDeletionUrl,
  });

  final AuthController authController;
  final ProfileController profileController;
  final CareerExplanationLanguageController? careerExplanationLanguage;
  final PushRuntime? pushNotifications;
  final AccountDeletionController? accountDeletion;
  final Uri? privacyPolicyUrl;
  final Uri? termsOfServiceUrl;
  final Uri? accountDeletionUrl;

  static const _midnight = Color(0xFF061A1A);
  static const _alabaster = Color(0xFFF7F4EC);
  static const _slate = Color(0xFFA8B7B4);
  static const _gold = Color(0xFFD6B15A);

  @override
  Widget build(BuildContext context) {
    final listenables = <Listenable>[authController, profileController];
    if (careerExplanationLanguage != null) {
      listenables.add(careerExplanationLanguage!);
    }
    if (accountDeletion != null) listenables.add(accountDeletion!);
    return AnimatedBuilder(
      animation: Listenable.merge(listenables),
      builder: (context, child) {
        final t = AppLocalizations.of(context)!;
        final activeProfile = profileController.activeProfile;
        final profileLabel = activeProfile?.label ?? t.unavailable;
        return Scaffold(
          backgroundColor: _midnight,
          body: SafeArea(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 28),
              children: [
                const Text(
                  'PROFILE',
                  style: TextStyle(
                    color: _gold,
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.8,
                  ),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Profile & Settings',
                  style: TextStyle(
                    color: _alabaster,
                    fontFamily: 'EBGaramond',
                    fontSize: 32,
                    height: 1.05,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 8),
                const Text(
                  'Manage your birth profiles and account',
                  style: TextStyle(color: _slate, fontSize: 14, height: 1.45),
                ),
                const SizedBox(height: 28),
                Semantics(
                  button: true,
                  label: 'Active birth profile: $profileLabel',
                  child: _ActiveProfileCard(
                    profileLabel: profileLabel,
                    onTap: () => context.push('/profiles'),
                  ),
                ),
                const SizedBox(height: 16),
                _SettingsRow(
                  title: t.birthProfiles,
                  subtitle: 'Manage saved birth profiles',
                  onTap: () => context.push('/profiles'),
                ),
                const SizedBox(height: 12),
                _SettingsRow(
                  title: 'Life Events',
                  subtitle: 'Manage milestones for this birth profile',
                  onTap: () => context.push('/life-events'),
                ),
                if (careerExplanationLanguage != null) ...[
                  const SizedBox(height: 12),
                  _CareerReadingLanguageSelector(
                    controller: careerExplanationLanguage!,
                  ),
                ],
                if (pushNotifications?.preferencesApi != null) ...[
                  const SizedBox(height: 12),
                  _NotificationSettings(service: pushNotifications!),
                ],
                if (privacyPolicyUrl != null ||
                    termsOfServiceUrl != null ||
                    accountDeletionUrl != null) ...[
                  const SizedBox(height: 12),
                  if (privacyPolicyUrl != null)
                    _SettingsRow(
                      title: 'Privacy Policy',
                      subtitle: 'How TaraVerse handles your data',
                      onTap: () => _open(privacyPolicyUrl!),
                    ),
                  if (termsOfServiceUrl != null) ...[
                    const SizedBox(height: 12),
                    _SettingsRow(
                      title: 'Terms of Service',
                      subtitle: 'Terms for using TaraVerse',
                      onTap: () => _open(termsOfServiceUrl!),
                    ),
                  ],
                  if (accountDeletionUrl != null) ...[
                    const SizedBox(height: 12),
                    _SettingsRow(
                      title: 'Account deletion help',
                      subtitle: 'Open the public account deletion page',
                      onTap: () => _open(accountDeletionUrl!),
                    ),
                  ],
                ],
                const SizedBox(height: 44),
                if (accountDeletion != null) ...[
                  if (accountDeletion!.errorMessage != null)
                    Semantics(
                      liveRegion: true,
                      child: Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: Text(
                          accountDeletion!.errorMessage!,
                          style: const TextStyle(
                            color: Color(0xFFE98686),
                            fontSize: 13,
                          ),
                        ),
                      ),
                    ),
                  OutlinedButton.icon(
                    key: const ValueKey('delete-account-button'),
                    onPressed:
                        accountDeletion!.state == AccountDeletionState.deleting
                        ? null
                        : () => _confirmDeletion(context, accountDeletion!),
                    icon:
                        accountDeletion!.state == AccountDeletionState.deleting
                        ? const SizedBox.square(
                            dimension: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Color(0xFFE98686),
                            ),
                          )
                        : const Icon(Icons.delete_forever_outlined),
                    label: Text(
                      accountDeletion!.state == AccountDeletionState.deleting
                          ? 'Deleting account…'
                          : 'Delete Account',
                    ),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size.fromHeight(50),
                      foregroundColor: const Color(0xFFE98686),
                      side: const BorderSide(color: Color(0x66E98686)),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (authController.signOutError != null)
                  Semantics(
                    liveRegion: true,
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: Text(
                        authController.signOutError!,
                        style: const TextStyle(
                          color: Color(0xFFE98686),
                          fontSize: 13,
                        ),
                      ),
                    ),
                  ),
                OutlinedButton.icon(
                  onPressed: authController.isSigningOut
                      ? null
                      : authController.logout,
                  icon: authController.isSigningOut
                      ? const SizedBox.square(
                          dimension: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: _gold,
                          ),
                        )
                      : const Icon(Icons.logout_outlined, color: _alabaster),
                  label: Text(
                    authController.isSigningOut ? t.signingOut : t.signOut,
                  ),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size.fromHeight(50),
                    foregroundColor: _alabaster,
                    side: const BorderSide(color: Color(0x66255C57)),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(14),
                    ),
                    textStyle: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _open(Uri uri) =>
      launchUrl(uri, mode: LaunchMode.externalApplication);

  Future<void> _confirmDeletion(
    BuildContext context,
    AccountDeletionController controller,
  ) async {
    final understood = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Permanently delete account?'),
        content: const Text(
          'This deletes your birth profiles, readings, Ask Tara conversations, Life Events, Tarot history, and personalized entitlements. This cannot be undone.\n\nApple or Google subscriptions are managed separately and are not automatically cancelled. Limited payment records may be retained where legally required.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Cancel'),
          ),
          TextButton(
            key: const ValueKey('continue-account-deletion'),
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Continue'),
          ),
        ],
      ),
    );
    if (understood != true || !context.mounted) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (_) => const _DeleteConfirmationDialog(),
    );
    if (confirmed == true) await controller.deleteAccount('DELETE');
  }
}

class _DeleteConfirmationDialog extends StatefulWidget {
  const _DeleteConfirmationDialog();

  @override
  State<_DeleteConfirmationDialog> createState() =>
      _DeleteConfirmationDialogState();
}

class _DeleteConfirmationDialogState extends State<_DeleteConfirmationDialog> {
  final input = TextEditingController();

  @override
  void dispose() {
    input.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: const Text('Confirm account deletion'),
    content: TextField(
      key: const ValueKey('delete-account-confirmation'),
      controller: input,
      autofocus: true,
      autocorrect: false,
      decoration: const InputDecoration(labelText: 'Type DELETE to confirm'),
      onChanged: (_) => setState(() {}),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context, false),
        child: const Text('Cancel'),
      ),
      TextButton(
        key: const ValueKey('confirm-account-deletion'),
        onPressed: input.text == 'DELETE'
            ? () => Navigator.pop(context, true)
            : null,
        child: const Text('Delete permanently'),
      ),
    ],
  );
}

class _CareerReadingLanguageSelector extends StatelessWidget {
  const _CareerReadingLanguageSelector({required this.controller});
  final CareerExplanationLanguageController controller;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: const Color(0xFF082625),
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: const Color(0x33255C57)),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Astrology Language',
          style: TextStyle(
            color: Color(0xFFF7F4EC),
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
        const SizedBox(height: 10),
        SegmentedButton<CareerExplanationLanguage>(
          segments: const [
            ButtonSegment(
              value: CareerExplanationLanguage.english,
              label: Text('English'),
            ),
            ButtonSegment(
              value: CareerExplanationLanguage.hinglish,
              label: Text('Hinglish'),
            ),
          ],
          selected: {controller.language},
          onSelectionChanged: (selection) =>
              controller.setLanguage(selection.first),
          style: ButtonStyle(
            foregroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.selected)
                  ? const Color(0xFF061A1A)
                  : const Color(0xFFF7F4EC),
            ),
            backgroundColor: WidgetStateProperty.resolveWith(
              (states) => states.contains(WidgetState.selected)
                  ? const Color(0xFF35B9AC)
                  : const Color(0xFF0D312F),
            ),
          ),
        ),
      ],
    ),
  );
}

class _NotificationSettings extends StatefulWidget {
  const _NotificationSettings({required this.service});
  final PushRuntime service;

  @override
  State<_NotificationSettings> createState() => _NotificationSettingsState();
}

class _NotificationSettingsState extends State<_NotificationSettings> {
  PushNotificationPreferences? _preferences;
  PushPermissionState _permission = PushPermissionState.unavailable;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final results = await Future.wait([
        widget.service.preferencesApi!.getPreferences(),
        widget.service.permissionState(),
      ]);
      if (!mounted) return;
      setState(() {
        _preferences = results[0] as PushNotificationPreferences;
        _permission = results[1] as PushPermissionState;
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _update(PushNotificationPreferences next) async {
    final old = _preferences;
    if (old == null) return;
    setState(() => _preferences = next);
    try {
      final saved = await widget.service.preferencesApi!.updatePreferences(
        next,
      );
      if (mounted) setState(() => _preferences = saved);
    } catch (_) {
      if (!mounted) return;
      setState(() => _preferences = old);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Notification settings could not be saved.'),
        ),
      );
    }
  }

  String get _permissionLabel => switch (_permission) {
    PushPermissionState.granted || PushPermissionState.provisional => 'Enabled',
    PushPermissionState.denied => 'Disabled',
    _ => 'Not yet enabled',
  };

  @override
  Widget build(BuildContext context) {
    final value = _preferences;
    return Material(
      color: Colors.transparent,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: const Color(0xFF082625),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0x33255C57)),
        ),
        child: Material(
          color: Colors.transparent,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Notifications',
                style: TextStyle(
                  color: Color(0xFFF7F4EC),
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 6),
              Text(
                'Push notifications  ·  $_permissionLabel',
                style: const TextStyle(color: Color(0xFFA8B7B4), fontSize: 13),
              ),
              const SizedBox(height: 8),
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                activeThumbColor: const Color(0xFF35B9AC),
                activeTrackColor: const Color(0x6635B9AC),
                title: const Text('Reading updates'),
                value: value?.readingUpdates ?? false,
                onChanged: _loading || value == null
                    ? null
                    : (next) => _update(value.copyWith(readingUpdates: next)),
              ),
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                activeThumbColor: const Color(0xFF35B9AC),
                activeTrackColor: const Color(0x6635B9AC),
                title: const Text('Career reminders'),
                value: value?.careerReminders ?? false,
                onChanged: _loading || value == null
                    ? null
                    : (next) => _update(value.copyWith(careerReminders: next)),
              ),
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                activeThumbColor: const Color(0xFF35B9AC),
                activeTrackColor: const Color(0x6635B9AC),
                title: const Text('Offers & updates'),
                value: value?.offersAndUpdates ?? false,
                onChanged: _loading || value == null
                    ? null
                    : (next) => _update(value.copyWith(offersAndUpdates: next)),
              ),
              if (kDebugMode) _PushDiagnostics(service: widget.service),
            ],
          ),
        ),
      ),
    );
  }
}

class _PushDiagnostics extends StatelessWidget {
  const _PushDiagnostics({required this.service});

  final PushRuntime service;

  Widget _content() => Padding(
    padding: const EdgeInsets.only(top: 8),
    child: Text(
      'Push diagnostics\nFirebase initialized: ${service.initialized}\n'
      'FCM token acquired: ${service.tokenAcquired}\n'
      'Backend registration: ${service.registrationSucceeded}\n'
      'Token refresh listener: ${service.tokenRefreshActive}\n'
      'Last push type: ${service.lastPushType ?? 'None'}\n'
      'Last destination: ${service.lastResolvedDestination ?? 'None'}\n'
      'Pending intent: ${service.hasPendingIntent}',
      style: const TextStyle(color: Color(0xFFA8B7B4), fontSize: 11),
    ),
  );

  @override
  Widget build(BuildContext context) {
    if (service is! Listenable) {
      return _content();
    }

    final listenable = service as Listenable;

    return AnimatedBuilder(
      animation: listenable,
      builder: (_, _) => _content(),
    );
  }
}

class _ActiveProfileCard extends StatelessWidget {
  const _ActiveProfileCard({required this.profileLabel, required this.onTap});

  final String profileLabel;
  final VoidCallback onTap;

  static const _surface = Color(0xFF0D312F);
  static const _alabaster = Color(0xFFF7F4EC);
  static const _gold = Color(0xFFD6B15A);

  @override
  Widget build(BuildContext context) => Material(
    color: _surface,
    borderRadius: BorderRadius.circular(18),
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: const Color(0x66D6B15A)),
        ),
        child: Row(
          children: [
            Container(
              width: 48,
              height: 48,
              alignment: Alignment.center,
              decoration: const BoxDecoration(
                color: Color(0xFF114A46),
                shape: BoxShape.circle,
              ),
              child: Text(
                _initials(profileLabel),
                style: const TextStyle(
                  color: _gold,
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    profileLabel,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: _alabaster,
                      fontSize: 17,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 5),
                  const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.circle, size: 7, color: _gold),
                      SizedBox(width: 6),
                      Text(
                        'ACTIVE PROFILE',
                        style: TextStyle(
                          color: _gold,
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 1.25,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: _gold),
          ],
        ),
      ),
    ),
  );

  static String _initials(String label) {
    final words = label
        .trim()
        .split(RegExp(r'\s+'))
        .where((word) => word.isNotEmpty);
    final initials = words.take(2).map((word) => word[0]).join();
    return initials.isEmpty ? '?' : initials.toUpperCase();
  }
}

class _SettingsRow extends StatelessWidget {
  const _SettingsRow({
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: const Color(0xFF082625),
    borderRadius: BorderRadius.circular(16),
    child: InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0x33255C57)),
        ),
        child: Row(
          children: [
            const Icon(Icons.account_circle_outlined, color: Color(0xFFD6B15A)),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      color: Color(0xFFF7F4EC),
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      color: Color(0xFFA8B7B4),
                      fontSize: 13,
                    ),
                  ),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: Color(0xFFD6B15A)),
          ],
        ),
      ),
    ),
  );
}
