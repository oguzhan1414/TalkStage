import { useCallback, useEffect, useState } from 'react';

import {
  disableNotifications,
  enableNotifications,
  loadPrefs,
  NOTIFICATIONS_UNAVAILABLE,
  reminderTime,
  setNotificationAuto,
  setNotificationTime,
  type NotificationPrefs,
} from '../lib/notifications';

/**
 * Settings-side handle of the smart reminders (see `lib/notifications.ts`): on/off and the preferred time.
 * The notifications themselves are (re)scheduled from Home, which knows today's progress.
 */
export function useDailyReminder(_displayName?: string) {
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  /** The time reminders actually go out (the learned habit when following it). */
  const [effective, setEffective] = useState<{ hour: number; minute: number; fromHabit: boolean } | null>(null);
  const refresh = useCallback(async () => {
    const p = await loadPrefs();
    setPrefs(p);
    setEffective(await reminderTime(p));
  }, []);

  useEffect(() => {
    if (NOTIFICATIONS_UNAVAILABLE) return;
    void refresh();
  }, [refresh]);

  const toggle = useCallback(async () => {
    if (NOTIFICATIONS_UNAVAILABLE || !prefs) return;
    if (prefs.enabled) {
      await disableNotifications();
    } else {
      await enableNotifications();
    }
    await refresh();
  }, [prefs, refresh]);

  const setTime = useCallback(async (hour: number, minute: number) => {
    await setNotificationTime(hour, minute);
    await refresh();
  }, [refresh]);

  const setAuto = useCallback(async () => {
    await setNotificationAuto();
    await refresh();
  }, [refresh]);

  return {
    enabled: prefs?.enabled ?? false,
    hour: prefs?.hour ?? 19,
    minute: prefs?.minute ?? 30,
    /** Following the learner's usual time (the default) rather than a time picked by hand. */
    auto: prefs ? prefs.auto !== false : true,
    effective,
    setAuto,
    loading: !NOTIFICATIONS_UNAVAILABLE && prefs === null,
    toggle,
    setTime,
    unavailable: NOTIFICATIONS_UNAVAILABLE,
  };
}
