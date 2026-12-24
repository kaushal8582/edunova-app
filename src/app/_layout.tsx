import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, useColorScheme, View } from 'react-native';

import { AuthProvider, useAuth } from '@/auth/AuthContext';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { ToastProvider } from '@/components/ui/Toast';
import { Lumina } from '@/constants/theme';

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { bootstrapping, isAuthenticated } = useAuth();

  useEffect(() => {
    if (!bootstrapping) {
      SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [bootstrapping]);

  return (
    <View style={styles.root}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Lumina.background } }}>
        <Stack.Protected guard={isAuthenticated} redirectTo="/(auth)/login">
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="book/[bookId]/index" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="book/[bookId]/reader" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="pyq/paper/[paperId]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="quiz/[setId]/index" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="quiz/[setId]/leaderboard" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="quiz/attempt/[attemptId]" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="quiz/attempt/[attemptId]/result" options={{ animation: 'slide_from_right' }} />
        </Stack.Protected>
        <Stack.Protected guard={!isAuthenticated} redirectTo="/">
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
      {bootstrapping ? (
        <View style={styles.boot}>
          <ActivityIndicator color={Lumina.primary} size="large" />
        </View>
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <AuthProvider>
      <ToastProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AnimatedSplashOverlay />
          <RootNavigator />
        </ThemeProvider>
      </ToastProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Lumina.background,
  },
  boot: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Lumina.background,
  },
});
