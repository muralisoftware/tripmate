import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { COLORS } from '../src/constants/colors';
import { ModernSplashScreen } from '../src/components/common/ModernSplashScreen';
import { PinLockScreen } from '../src/components/common/PinLockScreen';
import { isPinEnabled } from '../src/services/pinService';
import { LockContext } from '../src/context/LockContext';

// Keep native splash screen visible while JS loads
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [pinEnabled, setPinEnabled] = useState(false);
  const [showSetupPin, setShowSetupPin] = useState(false);
  const appStateRef = useRef<string>(AppState.currentState ?? 'active');

  const refreshPinStatus = useCallback(async () => {
    const enabled = await isPinEnabled();
    setPinEnabled(enabled);
  }, []);

  const lockApp = useCallback(async () => {
    const enabled = await isPinEnabled();
    setPinEnabled(enabled);
    if (enabled) {
      setIsLocked(true);
    } else {
      setShowSetupPin(true);
    }
  }, []);

  useEffect(() => {
    // Hide native OS splash screen immediately so our custom branded splash is visible
    SplashScreen.hideAsync().catch(() => {});

    isPinEnabled()
      .then((enabled) => {
        setPinEnabled(enabled);
        if (enabled) setIsLocked(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextState) => {
      if (
        appStateRef.current.match(/background/) &&
        nextState === 'active'
      ) {
        const enabled = await isPinEnabled();
        setPinEnabled(enabled);
        if (enabled) {
          setIsLocked(true);
        }
      }
      appStateRef.current = nextState;
    });

    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <LockContext.Provider value={{ pinEnabled, lockApp, refreshPinStatus }}>
        <StatusBar style={showSplash ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: COLORS.background },
            animation: 'slide_from_right',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="trip/create" options={{ headerShown: false }} />
          <Stack.Screen name="trip/[id]" options={{ headerShown: false }} />
          <Stack.Screen name="trip/itinerary" options={{ headerShown: false }} />
          <Stack.Screen name="trip/destinations" options={{ headerShown: false }} />
          <Stack.Screen name="trip/packing" options={{ headerShown: false }} />
          <Stack.Screen name="trip/notes" options={{ headerShown: false }} />
          <Stack.Screen name="trip/group-expenses" options={{ headerShown: false }} />
          <Stack.Screen name="split-calculator" options={{ headerShown: false }} />
          <Stack.Screen name="countdown" options={{ headerShown: false }} />
          <Stack.Screen name="document-locker" options={{ headerShown: false }} />
          <Stack.Screen name="savings-goals" options={{ headerShown: false }} />
          <Stack.Screen name="settings/index" options={{ headerShown: false }} />
        </Stack>

        {/* Modern High-Tech Branded Splash Screen Overlay */}
        {showSplash && (
          <ModernSplashScreen
            onFinish={() => setShowSplash(false)}
            minDurationMs={2400}
          />
        )}

        {/* 4-Digit PIN Lock Screen */}
        <PinLockScreen
          visible={isLocked && !showSplash}
          mode="unlock"
          onSuccess={() => setIsLocked(false)}
        />

        {/* Quick PIN Setup when tapping Lock in Header before PIN is configured */}
        <PinLockScreen
          visible={showSetupPin}
          mode="setup"
          onCancel={() => setShowSetupPin(false)}
          onSuccess={() => {
            setShowSetupPin(false);
            setPinEnabled(true);
            setIsLocked(true);
          }}
        />
      </LockContext.Provider>
    </SafeAreaProvider>
  );
}
