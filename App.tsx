import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect } from 'react';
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
import { firebaseConfigError } from './services/firebase/firebase';

function ThemedStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

/** Stops with a plain message if the Firebase settings (`.env`) are missing, instead of failing on the first save. */
function FirebaseGate({ children }: { children: ReactNode }) {
  if (!firebaseConfigError) return <>{children}</>;
  return (
    <EmptyState
      tone="error"
      title="TripPal isn't set up yet"
      body="The app needs its Firebase settings. Copy .env.example to .env, fill in your Firebase project, and restart."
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
            <FirebaseGate>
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
            </FirebaseGate>
          </FontGate>
        </ErrorBoundary>
        <ThemedStatusBar />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
