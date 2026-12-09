import React from 'react';
import { PlaceholderTabScreen } from '@/screens/placeholder-tab-screen';
import { colors } from '@/theme';

export default function PlanTabRoute() {
  return (
    <PlaceholderTabScreen
      title="Rencana Keuangan"
      phaseBadge="FASE 5 & 6 BERIKUTNYA"
      icon="calendar"
      accentColor={colors.indigoAccent}
      heading="Budget, Tagihan Rutin, Tabungan & Hutang"
      description="Pos budget bulanan, pengingat tagihan rutin 1-klik, target dana darurat, dan catatan hutang/cicilan terhubung saldo dompet akan dibangun di Fase 5 & 6."
    />
  );
}
