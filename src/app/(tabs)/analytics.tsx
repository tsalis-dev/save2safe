import React from 'react';
import { PlaceholderTabScreen } from '@/screens/placeholder-tab-screen';
import { colors } from '@/theme';

export default function AnalyticsTabRoute() {
  return (
    <PlaceholderTabScreen
      title="Analisis & Safe Meter"
      phaseBadge="FASE 4 BERIKUTNYA"
      icon="safe_shield"
      accentColor={colors.charcoalPrimary}
      heading="Laporan Visual & Safe Meter"
      description="Grafik arus kas 6 bulan, skor kesehatan keuangan Safe Meter, rincian pengeluaran per kategori, dan pengaturan tanggal gajian fleksibel akan aktif di Fase 4."
    />
  );
}
