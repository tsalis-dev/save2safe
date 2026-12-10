import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon } from '@/components/app-icon';
import { SafeVaultCard } from '@/components/safe-vault-card';
import { ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import type { WalletType } from '@/db/types';
import {
  adjustWalletBalance,
  createWallet,
  getWalletById,
} from '@/services/ledger-service';
import {
  archiveWallet,
  getDefaultWalletIcon,
  updateWallet,
  WALLET_TYPE_LABELS,
} from '@/services/wallet-category-service';
import {
  getTypography,
  radius,
  shadows,
  spacing,
  WALLET_SOLID_COLORS,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah, parseRupiahInput } from '@/utils/currency';
import { createId } from '@/utils/id';

const WALLET_TYPES: readonly WalletType[] = ['cash', 'bank', 'ewallet', 'savings'];

export function WalletFormScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEditing = Boolean(id);

  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('cash');
  const [balanceInput, setBalanceInput] = useState('0');
  const [originalBalance, setOriginalBalance] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string>(WALLET_SOLID_COLORS[0].hex);
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    let mounted = true;
    getWalletById(db, id)
      .then((wallet) => {
        if (!mounted || !wallet) return;
        setName(wallet.name);
        setType(wallet.type);
        setBalanceInput(String(wallet.balance));
        setOriginalBalance(wallet.balance);
        setSelectedColor(wallet.color);
        setIncludeInTotal(wallet.include_in_total === 1);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [db, id]);

  const parsedBalance = (() => {
    try {
      return parseRupiahInput(balanceInput);
    } catch {
      return 0;
    }
  })();

  const handleBalanceChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '');
    setBalanceInput(cleaned);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Nama Dompet Wajib Diisi', 'Masukkan nama dompet, misalnya Tunai Dapur atau BCA Gaji.');
      return;
    }

    setSaving(true);
    try {
      const icon = getDefaultWalletIcon(type);
      if (isEditing && id) {
        await updateWallet(db, id, {
          name: trimmed,
          type,
          icon,
          color: selectedColor,
          includeInTotal,
        });
        if (parsedBalance !== originalBalance) {
          await adjustWalletBalance(db, {
            id: createId('tx'),
            walletId: id,
            targetBalance: parsedBalance,
            note: 'Penyesuaian saldo dari Edit Dompet',
            transactionDate: new Date().toISOString(),
          });
        }
      } else {
        await createWallet(db, {
          id: createId('wal'),
          name: trimmed,
          type,
          initialBalance: parsedBalance,
          icon,
          color: selectedColor,
          includeInTotal,
        });
      }
      router.back();
    } catch (err) {
      Alert.alert('Gagal Menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = () => {
    if (!id) return;
    Alert.alert(
      'Arsipkan Dompet?',
      'Dompet yang diarsipkan disembunyikan dari daftar aktif dan tidak lagi dihitung ke total saldo. Riwayat transaksi tetap aman.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Arsipkan',
          style: 'destructive',
          onPress: async () => {
            await archiveWallet(db, id, true);
            router.replace('/(tabs)/wallets');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title={isEditing ? 'Edit Dompet' : 'Tambah Dompet'}
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Live Safe Vault Preview (Screen 08) */}
          <SafeVaultCard
            variant="hero"
            name={name.trim() || 'Nama Dompet'}
            subtitle={WALLET_TYPE_LABELS[type]}
            balance={parsedBalance}
            color={selectedColor}
            icon={getDefaultWalletIcon(type)}
            badgeText={isEditing ? 'Pratinjau' : 'Dompet Baru'}
          />

          {/* Nama Dompet */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Nama Dompet</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Contoh: Tunai Dapur, BCA Gaji, GoPay"
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
              maxLength={40}
            />
          </View>

          {/* Tipe Dompet */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Tipe Dompet</Text>
            <View style={styles.typeRow}>
              {WALLET_TYPES.map((item) => {
                const active = type === item;
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setType(item)}
                    style={[
                      styles.typeChip,
                      active && styles.typeChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeChipText,
                        active && styles.typeChipTextActive,
                      ]}
                    >
                      {WALLET_TYPE_LABELS[item]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Saldo Awal / Penyesuaian */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>
              {isEditing ? 'Saldo Saat Ini (Penyesuaian Otomatis)' : 'Saldo Awal (Rp)'}
            </Text>
            <View style={styles.amountInputRow}>
              <Text style={styles.rpPrefix}>Rp</Text>
              <TextInput
                value={parsedBalance > 0 ? formatRupiah(parsedBalance).replace('Rp ', '') : ''}
                onChangeText={handleBalanceChange}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                style={styles.amountInput}
              />
            </View>
            {isEditing && parsedBalance !== originalBalance ? (
              <Text style={styles.adjustHint}>
                Selisih {formatRupiah(parsedBalance - originalBalance, { signed: true })} akan otomatis tercatat sebagai transaksi penyesuaian saldo.
              </Text>
            ) : null}
          </View>

          {/* Pilih Warna Brankas Solid */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Pilih Warna Brankas Solid</Text>
            <View style={styles.colorRow}>
              {WALLET_SOLID_COLORS.map((swatch) => {
                const active = selectedColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <Pressable
                    key={swatch.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Warna ${swatch.label}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setSelectedColor(swatch.hex)}
                    style={[
                      styles.colorSwatch,
                      { backgroundColor: swatch.hex },
                    ]}
                  >
                    {active ? (
                      <AppIcon name="check" size={20} color={colors.textOnSolid} strokeWidth={2.6} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Toggle Include in Total Balance */}
          <WhiteCard style={styles.toggleCard}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={typography.cardTitle}>Hitung dalam Total Saldo Aktif</Text>
              <Text style={typography.subtext}>
                Tampilkan pada total saldo gabungan di Beranda
              </Text>
            </View>
            <Switch
              value={includeInTotal}
              onValueChange={setIncludeInTotal}
              trackColor={{ false: colors.surfaceMuted, true: colors.forestEmerald }}
              thumbColor={colors.surfaceWhite}
            />
          </WhiteCard>

          <SolidButton
            title={isEditing ? 'Simpan Perubahan' : 'Simpan Dompet'}
            variant="primary"
            loading={saving}
            onPress={handleSave}
            style={{ marginTop: spacing.xs }}
          />

          {isEditing ? (
            <SolidButton
              title="Arsipkan Dompet"
              variant="danger"
              icon="trash"
              onPress={handleArchive}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(
  colors: AppThemeColors,
  _typography: ReturnType<typeof getTypography>
) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.warmAlabaster,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  fieldGroup: {
    gap: spacing.sm,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  textInput: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md + 2,
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    boxShadow: shadows.card,
  },
  typeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  typeChip: {
    flex: 1,
    paddingVertical: spacing.md - 1,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.card,
  },
  typeChipActive: {
    backgroundColor: colors.ctaBg,
  },
  typeChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  typeChipTextActive: {
    color: colors.ctaText,
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    boxShadow: shadows.card,
  },
  rpPrefix: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textMuted,
  },
  amountInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
    paddingVertical: spacing.xs,
  },
  adjustHint: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.indigoAccent,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  colorSwatch: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
});
}
