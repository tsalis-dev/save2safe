import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import type { RecurringTemplateRow } from '@/services/recurring-service';
import { formatRupiah } from '@/utils/currency';

const REMINDER_CHANNEL_ID = 'save2safe-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function configureLocalNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
        name: 'Pengingat Tagihan & Jadwal Rutin',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 200, 150, 200],
      });
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;

    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

function getRecurringNotificationId(templateId: string): string {
  return `recurring_${templateId}`;
}

export async function cancelRecurringNotification(templateId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(
      getRecurringNotificationId(templateId)
    );
  } catch {
    // Ignore if no scheduled notification exists
  }
}

/**
 * Schedules a 100% local offline notification at 08:00 local time on (next_due_date - reminder_days_before).
 * Safe no-op if reminder_days_before === 0 and already past 08:00 or permission denied.
 */
export async function scheduleRecurringNotification(
  template: Pick<
    RecurringTemplateRow,
    'id' | 'title' | 'type' | 'amount' | 'next_due_date' | 'reminder_days_before' | 'auto_record' | 'is_active'
  >
): Promise<void> {
  if (Platform.OS === 'web') return;

  const identifier = getRecurringNotificationId(template.id);
  await cancelRecurringNotification(template.id);

  if (template.is_active === 0) return;

  const granted = await configureLocalNotifications();
  if (!granted) return;

  const [y, m, d] = template.next_due_date.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return;

  const triggerDate = new Date(y, m - 1, d - template.reminder_days_before, 8, 0, 0, 0);
  if (triggerDate.getTime() <= Date.now()) {
    return;
  }

  const isIncome = template.type === 'income';
  const amountLabel = formatRupiah(template.amount);
  const title = isIncome
    ? `Jadwal Pemasukan: ${template.title}`
    : `Pengingat Tagihan: ${template.title}`;
  const body =
    template.auto_record === 1
      ? `${amountLabel} akan tercatat otomatis pada ${template.next_due_date}.`
      : `${amountLabel} jatuh tempo ${template.next_due_date}. Buka save2safe untuk konfirmasi 1-klik.`;

  try {
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title,
        body,
        data: { templateId: template.id, kind: 'recurring' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: Platform.OS === 'android' ? REMINDER_CHANNEL_ID : undefined,
      },
    });
  } catch {
    // Ignore local scheduling errors on unsupported emulators
  }
}
