import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoadingScreen } from './components/LoadingScreen';
import { EmptyState } from './components/EmptyState';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SessionProviders } from './components/SessionProviders';
import { AuthProvider } from './context/AuthContext';
import { IntroProvider } from './context/IntroContext';
import { InviteLinkProvider } from './context/InviteLinkContext';
import { NetworkProvider } from './context/NetworkContext';
import { NotificationSettingsProvider } from './context/NotificationSettingsContext';
import { ThemeProvider } from './context/ThemeContext';
import { useTheme } from './hooks/useTheme';
import RootNavigator from './screens/RootNavigator';
import { NotificationService } from './services/NotificationService';
import { getDatabase } from './services/db/Database';

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

/** Opens the phone's database (creating or updating it on first launch) before anything reads from it. */
function DatabaseGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  useEffect(() => {
    getDatabase().then(
      () => setState('ready'),
      (e) => {
        console.error('Opening the database failed', e);
        setState('failed');
      },
    );
  }, []);
  if (state === 'ready') return <>{children}</>;
  if (state === 'loading') return <LoadingScreen />;
  return (
    <EmptyState
      tone="error"
      title="TripHub can't open its saved data"
      body="Close the app and open it again. If this keeps happening, free up some storage on the phone."
    />
  );
}

/** Holds the app until the title font is ready (or has failed, in which case the system font stands in). */
function FontGate({ children }: { children: ReactNode }) {
  const [loaded, error] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });
  return loaded || error ? <>{children}</> : <LoadingScreen />;
}

export default function App() {
  useEffect(() => {
    void NotificationService.configure();
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ErrorBoundary>
          <FontGate>
            <DatabaseGate>
              <NetworkProvider>
                <InviteLinkProvider>
                  <NotificationSettingsProvider>
                    <IntroProvider>
                      <AuthProvider>
                        <SessionProviders>
                          <RootNavigator />
                        </SessionProviders>
                      </AuthProvider>
                    </IntroProvider>
                  </NotificationSettingsProvider>
                </InviteLinkProvider>
              </NetworkProvider>
            </DatabaseGate>
          </FontGate>
        </ErrorBoundary>
        <ThemedStatusBar />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
