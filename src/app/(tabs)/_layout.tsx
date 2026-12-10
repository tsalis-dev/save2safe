import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import { SplitFloatingDock, type DockTabKey } from '@/components/split-floating-dock';
import { useAppTheme } from '@/theme-context';

const TAB_ROUTES: Record<DockTabKey, '/(tabs)' | '/(tabs)/wallets' | '/(tabs)/analytics' | '/(tabs)/plan'> = {
  index: '/(tabs)',
  wallets: '/(tabs)/wallets',
  analytics: '/(tabs)/analytics',
  plan: '/(tabs)/plan',
};

export default function TabsLayout() {
  const router = useRouter();
  const { colors } = useAppTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        sceneStyle: { backgroundColor: colors.warmAlabaster },
      }}
      tabBar={({ state }) => {
        const currentRoute = state.routes[state.index]?.name as DockTabKey | undefined;
        const activeTab: DockTabKey =
          currentRoute === 'wallets' ||
          currentRoute === 'analytics' ||
          currentRoute === 'plan'
            ? currentRoute
            : 'index';

        return (
          <SplitFloatingDock
            activeTab={activeTab}
            onSelectTab={(tab) => {
              if (tab !== activeTab) {
                router.replace(TAB_ROUTES[tab]);
              }
            }}
            onPressQuickAdd={() => {
              router.push('/transaction/new');
            }}
          />
        );
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
      <Tabs.Screen name="wallets" options={{ title: 'Dompet' }} />
      <Tabs.Screen name="analytics" options={{ title: 'Analisis' }} />
      <Tabs.Screen name="plan" options={{ title: 'Rencana' }} />
    </Tabs>
  );
}
