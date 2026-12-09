import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppIcon,
  IconBadge,
  SELECTABLE_CATEGORY_ICONS,
  type AppIconName,
} from '@/components/app-icon';
import { ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import type { Category, CategoryKind } from '@/db/types';
import {
  archiveCategory,
  createCategory,
  listCategories,
  updateCategory,
} from '@/services/wallet-category-service';
import {
  CATEGORY_SOLID_COLORS,
  colors,
  radius,
  shadows,
  spacing,
  typography,
} from '@/theme';
import { createId } from '@/utils/id';

export function CategoriesScreen() {
  const db = useSQLiteContext();
  const router = useRouter();

  const [kind, setKind] = useState<CategoryKind>('expense');
  const [categories, setCategories] = useState<Category[]>([]);

  // Form modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState<AppIconName>('grocery');
  const [selectedColor, setSelectedColor] = useState<string>(CATEGORY_SOLID_COLORS[0]);
  const [saving, setSaving] = useState(false);

  const loadCategories = useCallback(async () => {
    const rows = await listCategories(db, kind, false);
    setCategories(rows);
  }, [db, kind]);

  useFocusEffect(
    useCallback(() => {
      loadCategories().catch(() => {});
    }, [loadCategories])
  );

  const openCreateModal = () => {
    setEditingCat(null);
    setName('');
    setSelectedIcon(kind === 'income' ? 'income' : 'grocery');
    setSelectedColor(kind === 'income' ? colors.forestEmerald : colors.indigoAccent);
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCat(cat);
    setName(cat.name);
    setSelectedIcon((cat.icon as AppIconName) || 'grocery');
    setSelectedColor(cat.color);
    setModalOpen(true);
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert('Nama Kategori Wajib Diisi', 'Masukkan nama kategori terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      if (editingCat) {
        await updateCategory(db, editingCat.id, {
          name: trimmed,
          icon: selectedIcon,
          color: selectedColor,
        });
      } else {
        await createCategory(db, {
          id: createId('cat'),
          name: trimmed,
          kind,
          icon: selectedIcon,
          color: selectedColor,
        });
      }
      setModalOpen(false);
      await loadCategories();
    } catch (err) {
      Alert.alert('Gagal Menyimpan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = (cat: Category) => {
    Alert.alert(
      'Arsipkan Kategori?',
      `Kategori "${cat.name}" tidak akan muncul pada form input baru, namun riwayat transaksi lama tetap tersimpan rapi.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Arsipkan',
          style: 'destructive',
          onPress: async () => {
            await archiveCategory(db, cat.id, true);
            setModalOpen(false);
            await loadCategories();
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Kelola Kategori"
        onBack={() => router.back()}
        rightIcon="plus"
        rightLabel="Tambah kategori"
        onRightPress={openCreateModal}
      />

      {/* Segment Switcher */}
      <View style={styles.switcherWrap}>
        <View style={styles.switcher}>
          {(['expense', 'income'] as const).map((tab) => {
            const active = kind === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setKind(tab)}
                style={[styles.switchPill, active && styles.switchPillActive]}
              >
                <Text style={[styles.switchText, active && styles.switchTextActive]}>
                  {tab === 'expense' ? 'Pengeluaran' : 'Pemasukan'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <WhiteCard padded={false} style={{ overflow: 'hidden' }}>
          {categories.map((cat, idx) => (
            <View key={cat.id}>
              <Pressable
                accessibilityRole="button"
                onPress={() => openEditModal(cat)}
                style={({ pressed }) => [styles.catRow, pressed && { backgroundColor: colors.warmAlabaster }]}
              >
                <IconBadge icon={cat.icon} backgroundColor={cat.color} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={typography.cardTitle}>{cat.name}</Text>
                  <Text style={typography.subtext}>
                    {cat.is_system === 1 ? 'Kategori Bawaan' : 'Kategori Custom'}
                  </Text>
                </View>
                <AppIcon name="edit" size={18} color={colors.textMuted} />
              </Pressable>
              {idx < categories.length - 1 ? <View style={styles.divider} /> : null}
            </View>
          ))}
        </WhiteCard>

        <SolidButton
          title={`+ Tambah Kategori ${kind === 'expense' ? 'Pengeluaran' : 'Pemasukan'}`}
          variant="primary"
          onPress={openCreateModal}
        />
      </ScrollView>

      {/* Add / Edit Category Modal Sheet */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setModalOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <View style={styles.sheetHandle} />
            <View style={styles.modalHeaderRow}>
              <IconBadge icon={selectedIcon} backgroundColor={selectedColor} size={46} />
              <View style={{ flex: 1 }}>
                <Text style={typography.title}>
                  {editingCat ? 'Edit Kategori' : 'Kategori Baru'}
                </Text>
                <Text style={typography.subtext}>
                  {kind === 'expense' ? 'Kategori Pengeluaran' : 'Kategori Pemasukan'}
                </Text>
              </View>
            </View>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Nama kategori (mis. Susu Anak, Arisan)"
              placeholderTextColor={colors.textMuted}
              style={styles.textInput}
              maxLength={36}
            />

            <Text style={styles.sheetLabel}>Pilih Warna Solid</Text>
            <View style={styles.swatchRow}>
              {CATEGORY_SOLID_COLORS.map((hex) => {
                const active = selectedColor === hex;
                return (
                  <Pressable
                    key={hex}
                    onPress={() => setSelectedColor(hex)}
                    style={[styles.swatch, { backgroundColor: hex }]}
                  >
                    {active ? <AppIcon name="check" size={16} color={colors.textOnSolid} /> : null}
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sheetLabel}>Pilih Ikon Vektor SVG</Text>
            <View style={styles.iconGrid}>
              {SELECTABLE_CATEGORY_ICONS.map((item) => {
                const active = selectedIcon === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setSelectedIcon(item.key)}
                    style={[
                      styles.iconChoice,
                      active && { backgroundColor: selectedColor },
                    ]}
                  >
                    <AppIcon
                      name={item.key}
                      size={20}
                      color={active ? colors.textOnSolid : colors.charcoalPrimary}
                    />
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.modalActions}>
              {editingCat ? (
                <SolidButton
                  title="Arsipkan"
                  variant="danger"
                  onPress={() => handleArchive(editingCat)}
                  style={{ flex: 0.9 }}
                />
              ) : (
                <SolidButton
                  title="Batal"
                  variant="secondary"
                  onPress={() => setModalOpen(false)}
                  style={{ flex: 0.9 }}
                />
              )}
              <SolidButton
                title="Simpan"
                variant="primary"
                loading={saving}
                onPress={handleSave}
                style={{ flex: 1.3 }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.warmAlabaster,
  },
  switcherWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  switcher: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.full,
    padding: spacing.xs,
    boxShadow: shadows.card,
  },
  switchPill: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
    alignItems: 'center',
  },
  switchPillActive: {
    backgroundColor: colors.charcoalPrimary,
  },
  switchText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  switchTextActive: {
    color: colors.textOnSolid,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
    marginHorizontal: spacing.lg,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 21, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.warmAlabaster,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.divider,
    alignSelf: 'center',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  textInput: {
    backgroundColor: colors.surfaceWhite,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    boxShadow: shadows.card,
  },
  sheetLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  swatch: {
    flex: 1,
    height: 36,
    borderRadius: radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  iconChoice: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceWhite,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.card,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
