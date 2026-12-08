import React from 'react';
import { Tabs } from 'expo-router';
import { Home, Compass, Wallet, User } from 'lucide-react-native';
import { View, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../src/constants/colors';

interface TabIconProps {
  focused: boolean;
  color?: string | any;
  icon: (color: string, focused: boolean) => React.ReactNode;
}

function TabIcon({ focused, color, icon }: TabIconProps) {
  return (
    <View style={[styles.iconWrapper, focused && styles.iconWrapperActive]}>
      {icon(focused ? '#059669' : color, focused)}
    </View>
  );
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, Platform.OS === 'ios' ? 14 : 10) + 4;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#059669',
        tabBarInactiveTintColor: '#64748B',
        tabBarStyle: {
          position: 'absolute',
          bottom: bottomOffset,
          left: 0,
          right: 0,
          marginHorizontal: 22,
          height: 56,
          borderRadius: 28,
          backgroundColor: 'rgba(255, 255, 255, 0.94)',
          borderTopWidth: 0,
          borderWidth: 1,
          borderColor: 'rgba(16, 185, 129, 0.12)',
          paddingTop: 5,
          paddingBottom: 5,
          paddingHorizontal: 6,
          elevation: 6,
          shadowColor: '#064E3B',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
        },
        tabBarItemStyle: {
          borderRadius: 22,
          paddingVertical: 2,
        },
        tabBarLabelStyle: {
          fontSize: 9.5,
          fontWeight: '700',
          marginTop: 0,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon={(c, f) => (
                <Home color={c} size={18} strokeWidth={f ? 2.3 : 1.8} />
              )}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="trips"
        options={{
          title: 'Trips',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon={(c, f) => (
                <Compass color={c} size={18} strokeWidth={f ? 2.3 : 1.8} />
              )}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="expenses"
        options={{
          title: 'Expenses',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon={(c, f) => (
                <Wallet color={c} size={18} strokeWidth={f ? 2.3 : 1.8} />
              )}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              focused={focused}
              color={color}
              icon={(c, f) => (
                <User color={c} size={18} strokeWidth={f ? 2.3 : 1.8} />
              )}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    width: 34,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapperActive: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
});
