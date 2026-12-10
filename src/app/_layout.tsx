import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { DATABASE_NAME, initializeDatabase } from '@/db/client';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  const pushAnimation = reducedMotion ? 'fade' : 'ios_from_right';
  const modalAnimation = reducedMotion ? 'fade' : 'slide_from_bottom';

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.warmAlabaster }}>
      <SafeAreaProvider>
        <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.warmAlabaster },
              animation: pushAnimation,
              animationDuration: 260,
              animationMatchesGesture: true,
              gestureEnabled: true,
            }}
          >
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen
              name="transaction/new"
              options={{
                presentation: 'modal',
                animation: modalAnimation,
                animationDuration: 260,
              }}
            />
            <Stack.Screen name="transaction/[id]" />
            <Stack.Screen name="transactions" />
            <Stack.Screen
              name="wallet/form"
              options={{
                presentation: 'modal',
                animation: modalAnimation,
                animationDuration: 260,
              }}
            />
            <Stack.Screen name="wallet/[id]" />
            <Stack.Screen name="categories" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="budgets" />
            <Stack.Screen
              name="recurring/form"
              options={{
                presentation: 'modal',
                animation: modalAnimation,
                animationDuration: 260,
              }}
            />
            <Stack.Screen name="debt/[id]" />
          </Stack>
        </SQLiteProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
