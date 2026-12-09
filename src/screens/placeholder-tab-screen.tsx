import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { IconBadge, type AppIconName } from '@/components/app-icon';
import { ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import { colors, DOCK_CLEARANCE, radius, spacing, typography } from '@/theme';

interface PlaceholderTabScreenProps {
  title: string;
  phaseBadge: string;
  icon: AppIconName;
  accentColor: string;
  heading: string;
  description: string;
}

export function PlaceholderTabScreen({
  title,
  phaseBadge,
  icon,
  accentColor,
  heading,
  description,
}: PlaceholderTabScreenProps) {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title={title} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.heroCard, { backgroundColor: accentColor }]}>
          <IconBadge icon={icon} backgroundColor={colors.glassWhite} size={50} />
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{phaseBadge}</Text>
          </View>
          <Text style={styles.heroHeading}>{heading}</Text>
          <Text style={styles.heroDesc}>{description}</Text>
        </View>

        <WhiteCard style={{ gap: spacing.md }}>
          <Text style={typography.cardTitle}>Yang Sudah Bisa Dipakai Sekarang</Text>
          <Text style={typography.subtext}>
            Anda sudah dapat mencatat transaksi cepat dengan kalkulator, transfer antar-dompet, melampirkan foto struk terkompresi, dan melihat riwayat lengkap.
          </Text>
          <SolidButton
            title="Buka Riwayat Transaksi"
            variant="primary"
            icon="receipt"
            onPress={() => router.push('/transactions')}
          />
        </WhiteCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.warmAlabaster,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: DOCK_CLEARANCE,
    gap: spacing.lg,
  },
  heroCard: {
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.xl,
    gap: spacing.sm + 2,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.glassWhite,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.textOnSolid,
    letterSpacing: 0.4,
  },
  heroHeading: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.textOnSolid,
  },
  heroDesc: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 20,
    color: colors.textOnSolidMuted,
  },
});
