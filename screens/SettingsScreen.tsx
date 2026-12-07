import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import appConfig from '../app.json';
import { AppText } from '../components/AppText';
import { Avatar } from '../components/Avatar';
import { Reveal } from '../components/Reveal';
import { InlineBanner } from '../components/InlineBanner';
import { Icon, IconName } from '../components/Icon';
import { ListRow } from '../components/ListRow';
import { ListSection } from '../components/ListSection';
import { Screen } from '../components/Screen';
import { SwitchRow } from '../components/SwitchRow';
import { ThemePreference } from '../context/ThemeContext';
import { useAuth } from '../hooks/useAuth';
import { useDisplayName } from '../hooks/useDisplayName';
import { useNotificationSettings } from '../hooks/useNotificationSettings';
import { useTheme } from '../hooks/useTheme';
import { useTrip } from '../hooks/useTrip';
import { REMINDER_LEAD_MINUTES } from '../models/ReminderModel';
import { DemoService } from '../services/DemoService';
import { getErrorMessage } from '../services/errors';
import { confirmDestructive } from '../utils/confirm';
import { TabScreenNavigation } from './types';

/** Reminder switches, plus what to do when the phone has notifications turned off for TripPal. */
function NotificationSettings() {
  const { prefs, setPref, permission, requestPermission } = useNotificationSettings();
  const unsupported = permission === 'unsupported';

  // Turning a switch on is the moment to ask the phone for permission, if it hasn't been asked yet.
  const toggle = (key: 'activityReminders' | 'expenseAlerts') => (on: boolean) => {
    setPref(key, on);
    if (on && permission === 'undetermined') void requestPermission();
  };

  return (
    <>
      {permission === 'denied' ? (
        <InlineBanner
          tone="warning"
          message="Notifications are turned off for TripPal in your phone's settings, so reminders can't appear."
          action={{ label: 'Open Settings', onPress: () => void Linking.openSettings() }}
        />
      ) : null}
      <ListSection
        header="Reminders"
        footer={
          unsupported
            ? 'Reminders work in the TripPal app on a phone, not in a web browser.'
            : 'Expense alerts appear while TripPal is open or running. Reminders are scheduled for the trip you have open.'
        }
      >
        <SwitchRow
          leading={<Icon name="alarm-outline" size={24} color="accent" />}
          title="Activity reminders"
          subtitle={`${REMINDER_LEAD_MINUTES} minutes before activities that have a start time`}
          value={prefs.activityReminders && !unsupported}
          onValueChange={toggle('activityReminders')}
          disabled={unsupported}
        />
        <SwitchRow
          leading={<Icon name="receipt-outline" size={24} color="accent" />}
          title="New expense alerts"
          subtitle="When someone else on your trip logs an expense"
          value={prefs.expenseAlerts && !unsupported}
          onValueChange={toggle('expenseAlerts')}
          disabled={unsupported}
        />
        {permission === 'undetermined' && (prefs.activityReminders || prefs.expenseAlerts) ? (
          <ListRow
            leading={<Icon name="notifications-outline" size={24} color="accent" />}
            title="Allow Notifications"
            subtitle="Your phone asks once whether TripPal may notify you."
            trailing="chevron"
            onPress={() => void requestPermission()}
          />
        ) : null}
      </ListSection>
    </>
  );
}

const appearanceOptions: { value: ThemePreference; label: string; icon: IconName }[] = [
  { value: 'system', label: 'Device Setting', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

export default function SettingsScreen() {
  const { colors, spacing, radii, preference, setPreference } = useTheme();
  const { email, signOut, deleteAccount } = useAuth();
  const navigation = useNavigation<TabScreenNavigation>();
  const { activeTrip, upsertTrip, refresh: refreshTrips } = useTrip();
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const name = useDisplayName(); // as other members see it

  const loadDemo = async () => {
    setLoadingDemo(true);
    setDemoError(null);
    try {
      const demo = await DemoService.loadDemoTrip();
      // Reload the list: loading adds a second trip and replaces any earlier demo trips.
      await refreshTrips();
      upsertTrip(demo);
    } catch (e) {
      console.error('Loading the demo trip failed', e);
      setDemoError(getErrorMessage(e));
    } finally {
      setLoadingDemo(false);
    }
  };

  const doSignOut = async () => {
    setSigningOut(true);
    setSignOutError(null);
    try {
      await signOut();
    } catch (e) {
      setSigningOut(false);
      setSignOutError(getErrorMessage(e));
    }
  };

  const confirmSignOut = () =>
    confirmDestructive({
      title: 'Sign out of TripPal?',
      message: 'Your trips stay saved on this phone. Sign back in any time to see them.',
      confirmLabel: 'Sign Out',
      onConfirm: doSignOut,
    });

  const doDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount(); // signing out of the deleted account sends the app back to Sign In
    } catch (e) {
      setDeleting(false);
      setDeleteError(getErrorMessage(e));
    }
  };

  const confirmDelete = () =>
    confirmDestructive({
      title: 'Delete your account?',
      message:
        'This permanently deletes your account, removes you from your trips, and deletes expenses you paid. It can’t be undone.',
      confirmLabel: 'Delete Account',
      onConfirm: doDelete,
    });

  return (
    <Screen>
      <Reveal>
        <View
          accessible
          accessibilityLabel={`Signed in${name ? ` as ${name}` : ''}, ${email ?? 'email unknown'}`}
          style={{
            backgroundColor: colors.hero,
            borderRadius: radii.xl,
            padding: spacing.lg,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
          }}
        >
          <Avatar name={name} size={56} />
          <View style={{ flexShrink: 1, gap: spacing.xxs }}>
            <AppText variant="title2" color="onHero">
              {name ?? 'Your account'}
            </AppText>
            <AppText variant="subhead" color="onHeroSecondary">
              {email ?? 'Unknown'}
            </AppText>
          </View>
        </View>
      </Reveal>

      <ListSection header="Account">
        <ListRow
          leading={<Icon name="person-outline" size={24} color="accent" />}
          title="Your Name"
          subtitle="The name other members see"
          value={name ?? undefined}
          trailing="chevron"
          accessibilityHint="Opens a form to change your name"
          onPress={() => navigation.navigate('EditName')}
        />
      </ListSection>

      {activeTrip ? (
        <ListSection header="Current Trip">
          <ListRow
            leading={<Icon name="airplane-outline" size={24} color="accent" />}
            title={activeTrip.name}
            subtitle="Details, members, leave or delete"
            trailing="chevron"
            accessibilityHint="Opens trip settings"
            onPress={() => navigation.navigate('TripSettings')}
          />
        </ListSection>
      ) : null}

      <NotificationSettings />

      <ListSection header="Appearance" footer="Device Setting follows your phone's light or dark mode.">
        {appearanceOptions.map((o) => (
          <ListRow
            key={o.value}
            leading={<Icon name={o.icon} size={24} color="accent" />}
            title={o.label}
            trailing={preference === o.value ? 'check' : undefined}
            selected={preference === o.value}
            onPress={() => setPreference(o.value)}
          />
        ))}
      </ListSection>

      {demoError ? <InlineBanner tone="error" message={`Couldn't load the demo trip. ${demoError}`} /> : null}

      <ListSection
        header="Demo"
        footer="Adds a sample trip (Smoky Mountains Weekend, invite code DEMO26) with a crew of seven, so you can see every tab filled in, plus Spring Break 2027, still being voted on. Loading again replaces them."
      >
        <ListRow
          leading={
            loadingDemo ? (
              <ActivityIndicator color={colors.accent} accessibilityLabel="Loading demo trip" />
            ) : (
              <Icon name="sparkles-outline" size={24} color="accent" />
            )
          }
          title="Load Demo Trip"
          trailing="chevron"
          accessibilityHint="Adds a sample trip to this phone"
          onPress={loadingDemo ? undefined : () => void loadDemo()}
        />
      </ListSection>

      <ListSection header="About" footer="Made for the FBLA Mobile Application Development event.">
        <ListRow
          leading={<Icon name="help-circle-outline" size={24} color="accent" />}
          title="How TripPal Works"
          subtitle="Trips, invite codes and joining, in three steps"
          trailing="chevron"
          onPress={() => navigation.navigate('Intro')}
        />
        <ListRow
          leading={<Icon name="information-circle-outline" size={24} color="accent" />}
          title="TripPal"
          value={`Version ${appConfig.expo.version}`}
        />
      </ListSection>

      {signOutError ? <InlineBanner tone="error" message={`Couldn't sign out. ${signOutError}`} /> : null}

      <ListSection>
        <ListRow
          leading={
            signingOut ? (
              <ActivityIndicator color={colors.danger} accessibilityLabel="Signing out" />
            ) : (
              <Icon name="log-out-outline" size={24} color="danger" />
            )
          }
          title="Sign Out"
          destructive
          accessibilityHint="Asks before signing you out"
          onPress={signingOut ? undefined : confirmSignOut}
        />
      </ListSection>

      {deleteError ? <InlineBanner tone="error" message={`Couldn't delete your account. ${deleteError}`} /> : null}

      <ListSection footer="Permanently deletes your account and your data. If you're the only organizer of a trip with other members, make someone else an organizer first.">
        <ListRow
          leading={
            deleting ? (
              <ActivityIndicator color={colors.danger} accessibilityLabel="Deleting account" />
            ) : (
              <Icon name="trash-outline" size={24} color="danger" />
            )
          }
          title="Delete Account"
          destructive
          accessibilityHint="Asks before permanently deleting your account"
          onPress={deleting ? undefined : confirmDelete}
        />
      </ListSection>
    </Screen>
  );
}
