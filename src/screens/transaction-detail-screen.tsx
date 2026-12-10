import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, IconBadge } from '@/components/app-icon';
import { EmptyState, ScreenHeader, SolidButton, WhiteCard } from '@/components/ui-primitives';
import { deleteTransaction, updateTransaction } from '@/services/ledger-service';
import {
  deleteReceiptFile,
  getReceiptDisplayMeta,
  pickReceiptFromCamera,
  pickReceiptFromGallery,
} from '@/services/receipt-service';
import {
  getTransactionDetailById,
  type TransactionListItem,
} from '@/services/wallet-category-service';
import {
  getTypography,
  radius,
  spacing,
  type AppThemeColors,
} from '@/theme';
import { useAppTheme } from '@/theme-context';
import { formatRupiah } from '@/utils/currency';
import { formatFullDateTimeId } from '@/utils/date-format';

export function TransactionDetailScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const { colors, typography } = useAppTheme();
  const styles = useMemo(() => createStyles(colors, typography), [colors, typography]);
  const { id } = useLocalSearchParams<{ id: string }>();

  const [tx, setTx] = useState<TransactionListItem | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState<1 | 2>(1);
  const [deleting, setDeleting] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    const found = await getTransactionDetailById(db, id);
    setTx(found);
  }, [db, id]);

  useFocusEffect(
    useCallback(() => {
      loadDetail().catch(() => {});
    }, [loadDetail])
  );

  const handleReplaceReceipt = () => {
    if (!tx || tx.type === 'adjustment') return;
    Alert.alert('Lampiran Foto Struk', 'Pilih sumber foto struk belanja:', [
      {
        text: 'Kamera',
        onPress: async () => {
          try {
            const saved = await pickReceiptFromCamera();
            if (!saved) return;
            const prevUri = tx.receipt_uri;
            await updateTransaction(db, tx.id, { receiptUri: saved.uri });
            if (prevUri && prevUri !== saved.uri) deleteReceiptFile(prevUri);
            await loadDetail();
          } catch (err) {
            Alert.alert('Gagal', err instanceof Error ? err.message : 'Gagal mengambil foto.');
          }
        },
      },
      {
        text: 'Galeri HP',
        onPress: async () => {
          try {
            const saved = await pickReceiptFromGallery();
            if (!saved) return;
            const prevUri = tx.receipt_uri;
            await updateTransaction(db, tx.id, { receiptUri: saved.uri });
            if (prevUri && prevUri !== saved.uri) deleteReceiptFile(prevUri);
            await loadDetail();
          } catch (err) {
            Alert.alert('Gagal', err instanceof Error ? err.message : 'Gagal memilih foto.');
          }
        },
      },
      ...(tx.receipt_uri
        ? [
            {
              text: 'Hapus Foto Struk',
              style: 'destructive' as const,
              onPress: async () => {
                const prevUri = tx.receipt_uri;
                await updateTransaction(db, tx.id, { receiptUri: null });
                deleteReceiptFile(prevUri);
                await loadDetail();
              },
            },
          ]
        : []),
      { text: 'Batal', style: 'cancel' },
    ]);
  };

  const handleDelete = () => {
    if (!tx) return;
    Alert.alert(
      'Hapus Transaksi?',
      'Saldo dompet akan otomatis dikembalikan ke posisi sebelumnya dan foto struk (jika ada) ikut terhapus.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              const { deletedReceiptUri } = await deleteTransaction(db, tx.id);
              deleteReceiptFile(deletedReceiptUri);
              router.back();
            } catch (err) {
              Alert.alert('Gagal Menghapus', err instanceof Error ? err.message : 'Terjadi kesalahan.');
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  if (!tx) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <ScreenHeader title="Detail Transaksi" onBack={() => router.back()} />
        <View style={{ padding: spacing.lg }}>
          <EmptyState
            icon="receipt"
            iconColor={colors.slateMuted}
            title="Transaksi tidak ditemukan"
            description="Transaksi ini mungkin sudah dihapus."
          />
        </View>
      </SafeAreaView>
    );
  }

  const isTransfer = tx.type === 'transfer';
  const isAdjustment = tx.type === 'adjustment';
  const isPositive =
    tx.type === 'income' || (isAdjustment && tx.adjustment_sign > 0);

  const typeLabel = isTransfer
    ? 'Transfer Antar-Dompet'
    : isAdjustment
      ? 'Penyesuaian Saldo'
      : tx.type === 'income'
        ? 'Pemasukan'
        : 'Pengeluaran';

  const heroTitle = isTransfer
    ? typeLabel
    : isAdjustment
      ? typeLabel
      : `${tx.category_name ?? 'Tanpa Kategori'} • ${typeLabel}`;

  const heroIcon = isTransfer
    ? 'transfer'
    : isAdjustment
      ? 'wallet'
      : (tx.category_icon ?? 'wallet');

  const heroColor = isTransfer
    ? colors.oceanBlue
    : isAdjustment
      ? colors.slateMuted
      : (tx.category_color ?? colors.indigoAccent);

  const heroAmount = isTransfer
    ? formatRupiah(tx.amount)
    : formatRupiah(isPositive ? tx.amount : -tx.amount, { signed: true });

  const receiptMeta = tx.receipt_uri ? getReceiptDisplayMeta(tx.receipt_uri) : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Detail Transaksi"
        onBack={() => router.back()}
        rightIcon={!isAdjustment ? 'edit' : undefined}
        rightLabel="Edit transaksi"
        onRightPress={
          !isAdjustment
            ? () =>
                router.push({
                  pathname: '/transaction/new',
                  params: { editId: tx.id },
                })
            : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Category Icon & Amount */}
        <View style={styles.heroBlock}>
          <IconBadge icon={heroIcon} backgroundColor={heroColor} size={58} iconSize={26} />
          <Text style={styles.heroSub}>{heroTitle}</Text>
          <Text
            style={[
              styles.heroAmount,
              isPositive && { color: colors.forestEmerald },
              isTransfer && { color: colors.oceanBlue },
            ]}
          >
            {heroAmount}
          </Text>
        </View>

        {/* Metadata White Card */}
        <WhiteCard style={{ gap: spacing.md }}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>
              {isTransfer ? 'Dompet Asal' : 'Dompet'}
            </Text>
            <Text style={styles.metaValue}>{tx.wallet_name}</Text>
          </View>

          {isTransfer && tx.to_wallet_name ? (
            <>
              <View style={styles.divider} />
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Dompet Tujuan</Text>
                <Text style={styles.metaValue}>{tx.to_wallet_name}</Text>
              </View>
            </>
          ) : null}

          {isTransfer && tx.transfer_fee > 0 ? (
            <>
              <View style={styles.divider} />
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Biaya Admin</Text>
                <Text style={[styles.metaValue, { color: colors.warmTerracotta }]}>
                  {formatRupiah(tx.transfer_fee)}
                </Text>
              </View>
            </>
          ) : null}

          <View style={styles.divider} />
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Tanggal & Jam</Text>
            <Text style={styles.metaValue}>{formatFullDateTimeId(tx.transaction_date)}</Text>
          </View>

          <View style={styles.divider} />
          <View style={{ gap: spacing.xs }}>
            <Text style={styles.metaLabel}>Catatan</Text>
            <Text style={styles.noteValue}>
              {tx.note?.trim() || 'Tidak ada catatan'}
            </Text>
          </View>
        </WhiteCard>

        {/* Receipt Attachment Section */}
        {!isAdjustment ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={typography.sectionTitle}>
              Lampiran Foto Struk (Terkompresi)
            </Text>

            {tx.receipt_uri && receiptMeta ? (
              <WhiteCard style={styles.receiptCard}>
                <Pressable
                  onPress={() => {
                    setZoomScale(1);
                    setZoomOpen(true);
                  }}
                >
                  <Image
                    source={{ uri: tx.receipt_uri }}
                    style={styles.receiptPreview}
                    contentFit="cover"
                  />
                </Pressable>

                <View style={styles.receiptMetaCol}>
                  <Text style={typography.cardTitle} numberOfLines={1}>
                    {receiptMeta.fileName}
                  </Text>
                  <Text style={[typography.subtext, { color: colors.forestEmerald }]}>
                    {receiptMeta.sizeLabel}
                  </Text>

                  <View style={styles.receiptBtnGroup}>
                    <Pressable
                      onPress={() => {
                        setZoomScale(1);
                        setZoomOpen(true);
                      }}
                      style={[styles.miniPill, { backgroundColor: colors.ctaBg }]}
                    >
                      <Text style={[styles.miniPillText, { color: colors.ctaText }]}>
                        Perbesar Foto
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleReplaceReceipt}
                      style={[styles.miniPill, { backgroundColor: colors.warmAlabaster }]}
                    >
                      <Text style={[styles.miniPillText, { color: colors.textPrimary }]}>
                        Ganti Foto
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </WhiteCard>
            ) : (
              <WhiteCard style={styles.emptyReceiptCard}>
                <IconBadge icon="camera" backgroundColor={colors.surfaceMuted} iconColor={colors.textSecondary} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={typography.cardTitle}>Belum ada foto struk</Text>
                  <Text style={typography.subtext}>
                    Tambahkan foto nota belanja yang terkompresi lokal
                  </Text>
                </View>
                <Pressable
                  onPress={handleReplaceReceipt}
                  style={[styles.miniPill, { backgroundColor: colors.ctaBg }]}
                >
                  <Text style={[styles.miniPillText, { color: colors.ctaText }]}>
                    Tambah
                  </Text>
                </Pressable>
              </WhiteCard>
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom Action Row matching Screen 05 */}
      <View style={styles.bottomRow}>
        <SolidButton
          title="Hapus Transaksi"
          variant="danger"
          loading={deleting}
          onPress={handleDelete}
          style={{ flex: 1 }}
        />
        {!isAdjustment ? (
          <SolidButton
            title="Edit Transaksi"
            variant="primary"
            onPress={() =>
              router.push({
                pathname: '/transaction/new',
                params: { editId: tx.id },
              })
            }
            style={{ flex: 1 }}
          />
        ) : null}
      </View>

      {/* Fullscreen Zoomable Receipt Preview Modal */}
      <Modal
        visible={zoomOpen && Boolean(tx.receipt_uri)}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomOpen(false)}
      >
        <View style={styles.zoomOverlay}>
          <SafeAreaView style={styles.zoomTopBar} edges={['top']}>
            <Text style={styles.zoomHint}>
              Ketuk foto untuk {zoomScale === 1 ? 'perbesar 2x' : 'kembali normal'}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup preview foto"
              onPress={() => setZoomOpen(false)}
              style={styles.zoomCloseBtn}
            >
              <AppIcon name="close" size={20} color={colors.textOnSolid} />
            </Pressable>
          </SafeAreaView>

          <ScrollView
            contentContainerStyle={styles.zoomScrollContent}
            maximumZoomScale={3}
            minimumZoomScale={1}
            centerContent
          >
            <Pressable onPress={() => setZoomScale((s) => (s === 1 ? 2 : 1))}>
              {tx.receipt_uri ? (
                <Image
                  source={{ uri: tx.receipt_uri }}
                  style={[
                    styles.zoomImage,
                    zoomScale === 2 && { width: 640, height: 920 },
                  ]}
                  contentFit="contain"
                />
              ) : null}
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function createStyles(
  colors: AppThemeColors,
  typography: ReturnType<typeof getTypography>
) {
  return StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.warmAlabaster,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  heroBlock: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  heroSub: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  heroAmount: {
    ...typography.heroAmount,
    fontSize: 34,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  metaLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textMuted,
  },
  metaValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  noteValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: colors.divider,
  },
  receiptCard: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  receiptPreview: {
    width: 108,
    height: 126,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  receiptMetaCol: {
    flex: 1,
    gap: spacing.xs,
  },
  receiptBtnGroup: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  miniPill: {
    paddingVertical: spacing.sm + 1,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyReceiptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bottomRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.warmAlabaster,
  },
  zoomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(17, 19, 21, 0.95)',
  },
  zoomTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  zoomHint: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textOnSolidMuted,
  },
  zoomCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.glassWhite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  zoomImage: {
    width: 340,
    height: 520,
  },
});
}
