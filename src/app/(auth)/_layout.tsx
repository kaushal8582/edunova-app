import { Stack } from 'expo-router';

import { Lumina } from '@/constants/theme';

export const unstable_settings = {
  initialRouteName: 'login',
};

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: Lumina.background },
        animation: 'fade',
      }}
    />
  );
}
