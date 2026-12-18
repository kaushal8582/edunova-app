import { StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthContext';
import { PrimaryButton } from '@/components/auth/AuthUI';
import { Screen } from '@/components/ui/Screen';
import { BRAND } from '@/constants/brand';
import { Lumina, Radius, Spacing } from '@/constants/theme';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const name = user?.profile?.fullName || user?.email || 'Learner';

  return (
    <Screen title="Profile">
      <View style={styles.card}>
        <Text style={styles.brand}>{BRAND.name}</Text>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.meta}>{user?.email}</Text>
        <Text style={styles.meta}>
          Role · {user?.role} · {user?.status}
        </Text>
        <PrimaryButton label="Sign out" onPress={() => void logout()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Lumina.surfaceLowest,
    borderRadius: Radius.lg,
    padding: Spacing.four,
    gap: 8,
  },
  brand: {
    color: Lumina.primary,
    fontWeight: '800',
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: Lumina.text,
  },
  meta: {
    color: Lumina.textSecondary,
    marginBottom: 4,
  },
});
