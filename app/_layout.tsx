import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { TaskProvider } from '@/context/TaskContext';
import { UserProvider, useUser } from '@/context/UserContext';
import { Stack, useRouter } from 'expo-router';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/modal` keeps a back button present.
  initialRouteName: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

import { LanguageProvider } from '@/context/LanguageContext';

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <LanguageProvider>
      <UserProvider>
        <TaskProvider>
          <RootLayoutNav />
        </TaskProvider>
      </UserProvider>
    </LanguageProvider>
  );
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const { isInitialized, hasOnboarded } = useUser();
  const router = useRouter();

  // Guard: only redirect ONCE per app lifecycle state
  // These refs ensure we never trigger multiple redirects
  const hasRedirectedToOnboarding = useRef(false);
  const hasRedirectedToMain = useRef(false);

  useEffect(() => {
    console.log(`[RootLayout] Effect run. isInitialized: ${isInitialized}, hasOnboarded: ${hasOnboarded}`);

    if (!isInitialized) return;

    // Redirect to onboarding if needed (only once)
    if (hasOnboarded === false && !hasRedirectedToOnboarding.current) {
      console.log('[RootLayout] Redirecting to /onboarding');
      hasRedirectedToOnboarding.current = true;
      router.replace('/onboarding');
      return;
    }

    // Redirect to main app after onboarding completes (only once)
    if (hasOnboarded === true && !hasRedirectedToMain.current) {
      console.log('[RootLayout] Redirecting to /(tabs)');
      hasRedirectedToMain.current = true;
      router.replace('/(tabs)');
      return;
    }
  }, [isInitialized, hasOnboarded, router]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal', headerShown: false }} />
        <Stack.Screen name="availability" options={{ presentation: 'modal', title: 'Availability' }} />
        <Stack.Screen name="chat" options={{ title: 'Coach' }} />
      </Stack>
    </ThemeProvider>
  );
}

