import AsyncStorage from '@react-native-async-storage/async-storage';
import { isRunningInExpoGo } from 'expo';
import { Alert, Platform } from 'react-native';

import { t } from '../i18n';

/**
 * Smart local reminders (no push server). Every time the app learns something new (Today opens, a step is done) the
 * pending notifications are thrown away and a fresh small set is scheduled. At most ONE notification a day:
 *   - not practised today -> today (or tomorrow if the time has passed): the next step, with a story hook; a streak
 *     of 2+ days is named ("bu gece bozulmasın")
 *   - practised today     -> tomorrow: yesterday's stars and the next step
 *   - then a short "start again" the day after, a concrete easy invitation three days later and one last story
 *     reminder a week later; after that nothing until the app is opened again
 *   - Sunday: the week in numbers (days, steps, new words) takes that day's slot
 * The time follows the learner's habit: the first opening of the day is recorded, and once there are a few days the
 * reminder goes out a little before their usual time (inside 08:30–21:30). A time picked by hand in the profile wins.
 *
 * `expo-notifications` throws on Android the instant it is imported inside Expo Go, so it is loaded lazily and
 * everything here quietly does nothing in that environment (works in development / production builds).
 */
export const NOTIFICATIONS_UNAVAILABLE = Platform.OS === 'android' && isRunningInExpoGo();

const PREFS_KEY = 'spekvia.notifications.v2';
const CTX_KEY = 'spekvia.notifications.ctx.v2';
const OPENS_KEY = 'spekvia.notifications.opens';
const OLD_KEY = 'talkstage.daily_reminder.v1';
const CHANNEL_ID = 'reminders';

export type NotificationPrefs = {
  enabled: boolean;
  hour: number;
  minute: number;
  asked: boolean;
  /** Follow the learner's usual opening time (true) or the time they picked by hand in the profile (false). */
  auto?: boolean;
  /** When the permission was last asked and how often (asked again once, a week after a "not now"). */
  askedAt?: number;
  askCount?: number;
  /** The learner turned reminders off themselves: never turn them back on by ourselves. */
  optedOut?: boolean;
};
export type NotificationContext = {
  name: string;
  streak: number;
  todayDone: boolean;
  /** "Topic · step", the fallback line. */
  nextSummary: string;
  /** The next step's kind and title (story title, scene title…) and its unit, for step-specific texts. */
  nextKind?: 'lesson' | 'reading' | 'scene' | 'writing' | 'review' | 'listening' | 'vocab';
  nextTitle?: string;
  topicTitle?: string;
  /** What happened last in the story (the next episode's recap), for the hook. */
  nextRecap?: string;
  nextMinutes?: number;
  /** The level's story title ("Maya Bristol'da"), for the week-later reminder. */
  storyTitle?: string;
  /** Stars on the step finished last (0–3). */
  lastStars?: number;
  /** Vocabulary cards due for review. */
  wordsDue?: number;
  /** This week (Monday–Sunday) so far, for the Sunday summary. */
  week?: { days: number; activities: number; words: number };
};

const DEFAULT_PREFS: NotificationPrefs = { enabled: false, hour: 19, minute: 30, asked: false, auto: true };

/** Never schedule inside quiet hours (22:00–08:00): the presets below all sit outside them. */
export const TIME_PRESETS: { hour: number; minute: number; label: string }[] = [
  { hour: 8, minute: 30, label: t("Sabah") },
  { hour: 12, minute: 30, label: t("Öğle") },
  { hour: 19, minute: 30, label: t("Akşam") },
  { hour: 21, minute: 0, label: t("Gece") },
];

let handlerConfigured = false;
let channelReady = false;
async function loadNotifications() {
  const Notifications = await import('expo-notifications');
  if (!handlerConfigured) {
    handlerConfigured = true;
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }
  if (Platform.OS === 'android' && !channelReady) {
    channelReady = true;
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t("Hatırlatıcılar"),
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
  return Notifications;
}

export async function loadPrefs(): Promise<NotificationPrefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (raw) return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    // Migrate the old on/off flag from the single fixed 19:00 reminder.
    const old = await AsyncStorage.getItem(OLD_KEY);
    if (old === 'true') return { ...DEFAULT_PREFS, enabled: true, asked: true };
  } catch {
    // fall through
  }
  return DEFAULT_PREFS;
}

async function savePrefs(prefs: NotificationPrefs): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // best effort
  }
}

async function loadContext(): Promise<NotificationContext | null> {
  try {
    const raw = await AsyncStorage.getItem(CTX_KEY);
    return raw ? (JSON.parse(raw) as NotificationContext) : null;
  } catch {
    return null;
  }
}

/* ---------------- The learner's habit ---------------- */

type OpenLog = { day: string; minute: number }[];
const localDayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** Records the first opening of the day (minute of the day), keeping the last 21 days. */
export async function noteAppOpen(now = new Date()): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(OPENS_KEY);
    const log: OpenLog = raw ? JSON.parse(raw) : [];
    const day = localDayKey(now);
    if (log.some((x) => x.day === day)) return;
    log.push({ day, minute: now.getHours() * 60 + now.getMinutes() });
    await AsyncStorage.setItem(OPENS_KEY, JSON.stringify(log.slice(-21)));
  } catch {
    // best effort
  }
}

/**
 * The learner's usual time: the median first opening of the day over the last days (needs 4 days), minus 20 minutes
 * so the reminder lands just before it, kept inside 08:30–21:30 and rounded to 5 minutes. Null until there is enough.
 */
export async function habitTime(): Promise<{ hour: number; minute: number } | null> {
  try {
    const raw = await AsyncStorage.getItem(OPENS_KEY);
    const log: OpenLog = raw ? JSON.parse(raw) : [];
    if (log.length < 4) return null;
    const minutes = log.slice(-14).map((x) => x.minute).sort((a, b) => a - b);
    const mid = minutes[Math.floor(minutes.length / 2)];
    const at = Math.min(21 * 60 + 30, Math.max(8 * 60 + 30, Math.round((mid - 20) / 5) * 5));
    return { hour: Math.floor(at / 60), minute: at % 60 };
  } catch {
    return null;
  }
}

/** The time reminders go out: the habit when following it and known, else the chosen (or onboarding) time. */
export async function reminderTime(prefs?: NotificationPrefs): Promise<{ hour: number; minute: number; fromHabit: boolean }> {
  const p = prefs ?? (await loadPrefs());
  if (p.auto !== false) {
    const habit = await habitTime();
    if (habit) return { ...habit, fromHabit: true };
  }
  return { hour: p.hour, minute: p.minute, fromHabit: false };
}

/* ---------------- The texts ---------------- */

type Content = { title: string; body: string };

/** Day number, so a text pool rotates by date but stays the same when the same day is rescheduled. */
function dayNo(date: Date): number {
  return Math.floor(new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86_400_000);
}

function pick<T>(pool: T[], date: Date, salt = 0): T {
  return pool[(dayNo(date) + salt) % pool.length];
}

/** The next step as a sentence with a hook: where the story stopped, then what comes; never a raw label. */
function stepHook(ctx: NotificationContext, date: Date): string {
  const title = ctx.nextTitle ?? '';
  switch (ctx.nextKind) {
    case 'reading':
      if (ctx.nextRecap) {
        return pick(
          [
            t("Son bölümde: {{recap}} Sırada “{{title}}” var.", { recap: ctx.nextRecap, title }),
            t("{{recap}} Peki sonra? “{{title}}” seni bekliyor.", { recap: ctx.nextRecap, title }),
          ],
          date
        );
      }
      return t("Sıradaki bölüm: “{{title}}”. {{minutes}} dakikalık bir hikâye.", { title, minutes: ctx.nextMinutes ?? 4 });
    case 'scene':
      return t("Ünitenin sonu geldi: “{{title}}”. Mivo rolüne girdi, öğrendiklerini konuşarak dene.", { title });
    case 'vocab':
      return t("Sırada kısa bir kelime molası var: “{{title}}”. Dinle, eşleştir, cebe koy.", { title });
    default:
      return t("Sıradaki adım: {{summary}}.", { summary: ctx.nextSummary });
  }
}

/** Today, not practised yet. */
function pendingText(ctx: NotificationContext, date: Date): Content {
  const title =
    ctx.streak >= 2
      ? pick([t("🔥 {{n}} gün oldu, bu gece bozulmasın", { n: ctx.streak }), t("🔥 {{n}}. gün seni bekliyor", { n: ctx.streak + 1 })], date)
      : ctx.nextKind === 'scene'
        ? t("🎭 Mivo sahnede seni bekliyor")
        : ctx.nextKind === 'vocab'
          ? t("🧠 3 dakikalık kelime molası")
          : pick([t("📖 Hikâye kaldığı yerden devam ediyor"), t("📖 Bugünkü bölüm hazır"), t("☕ Küçük bir İngilizce molası?")], date);
  return { title, body: stepHook(ctx, date) };
}

/** Tomorrow, after a day with practice. */
function planText(ctx: NotificationContext, date: Date): Content {
  const title =
    (ctx.lastStars ?? 0) >= 3
      ? t("Dün 3 yıldızı da topladın ⭐⭐⭐")
      : ctx.streak >= 2
        ? t("🔥 {{n}}. gün seni bekliyor", { n: ctx.streak + 1 })
        : pick([t("Yeni gün, yeni bölüm ☀️"), t("Dün harikaydın, devam? 🌟")], date);
  return { title, body: stepHook(ctx, date) };
}

/** The day after a day without practice: start again small (or a word review when words are waiting). */
function gentleText(ctx: NotificationContext, date: Date): Content {
  if ((ctx.wordsDue ?? 0) >= 5) {
    return {
      title: t("🧠 {{count}} kelimen tekrar bekliyor", { count: ctx.wordsDue }),
      body: t("Unutmadan önce 2 dakikalık bir tekrar. Hafızana yerleşsinler."),
    };
  }
  return {
    title: pick([t("Tek bir bölüm yeter 🌱"), t("Yeniden başlamak 3 dakika 🌱")], date),
    body: stepHook(ctx, date),
  };
}

/** Three days without practice: a concrete, easy invitation (not "we miss you"). */
function missText(ctx: NotificationContext, date: Date): Content {
  return pick(
    [
      { title: t("☕ 3 dakikalık kolay bir tur?"), body: t("{{name}}, kaldığın yer: “{{title}}”. Kısa tutacağım, söz.", { name: ctx.name, title: ctx.nextTitle ?? ctx.nextSummary }) },
      { title: t("🎧 Mivo'dan kısa bir not"), body: t("{{name}}, İngilizcen paslanmasın: “{{title}}” 3 dakikada biter.", { name: ctx.name, title: ctx.nextTitle ?? ctx.nextSummary }) },
    ],
    date
  );
}

/** A week without practice: one last reminder of the story, then silence until the app is opened. */
function comebackText(ctx: NotificationContext): Content {
  return {
    title: t("📖 Hikâye yarım kaldı"),
    body: ctx.storyTitle
      ? t("“{{story}}” seni bekliyor. Tek bölümle kaldığın yerden dön.", { story: ctx.storyTitle })
      : t("Kaldığın yerden tek bölümle dön: “{{title}}”.", { title: ctx.nextTitle ?? ctx.nextSummary }),
  };
}

/** Sunday: the week in numbers. */
function weeklyText(ctx: NotificationContext): Content | null {
  const week = ctx.week;
  if (!week || week.days === 0) return null;
  const parts = [t("{{n}} gün", { n: week.days }), t("{{n}} adım", { n: week.activities })];
  if (week.words > 0) parts.push(t("{{n}} yeni kelime", { n: week.words }));
  return {
    title: t("🏆 Bu hafta: {{parts}}", { parts: parts.join(' · ') }),
    body: ctx.todayDone
      ? t("{{name}}, harika bir haftaydı. Yarın yeni hafta, yeni bölümler!", { name: ctx.name })
      : t("{{name}}, haftayı tek bir bölümle kapatalım mı?", { name: ctx.name }),
  };
}

/* ---------------- Scheduling ---------------- */

// Runs are serialized: two overlapping "cancel everything, then schedule" passes would leave duplicates behind.
let scheduleChain: Promise<void> = Promise.resolve();

/** Throws away everything pending and schedules the fresh set for the given context (and remembers the context). */
export function scheduleSmartNotifications(ctx: NotificationContext): Promise<void> {
  scheduleChain = scheduleChain.then(() => runSchedule(ctx)).catch(() => {});
  return scheduleChain;
}

async function runSchedule(ctx: NotificationContext): Promise<void> {
  if (NOTIFICATIONS_UNAVAILABLE) return;
  try {
    await AsyncStorage.setItem(CTX_KEY, JSON.stringify(ctx));
    const prefs = await loadPrefs();
    if (!prefs.enabled) return;
    const Notifications = await loadNotifications();
    if (!(await Notifications.getPermissionsAsync()).granted) return;

    await Notifications.cancelAllScheduledNotificationsAsync();

    const time = await reminderTime(prefs);
    const now = new Date();
    const slot = (dayOffset: number) => {
      const d = new Date(now);
      d.setDate(d.getDate() + dayOffset);
      d.setHours(time.hour, time.minute, 0, 0);
      return d;
    };
    const todaySlotAhead = slot(0).getTime() > now.getTime() + 60_000;

    // [dayOffset, its text] — never more than one a day.
    const plan: { offset: number; content: Content }[] = [];
    if (!ctx.todayDone) {
      const offset = todaySlotAhead ? 0 : 1;
      plan.push({ offset, content: pendingText(ctx, slot(offset)) });
      plan.push({ offset: offset + 1, content: gentleText(ctx, slot(offset + 1)) });
      plan.push({ offset: offset + 3, content: missText(ctx, slot(offset + 3)) });
      plan.push({ offset: offset + 7, content: comebackText(ctx) });
    } else {
      plan.push({ offset: 1, content: planText(ctx, slot(1)) });
      plan.push({ offset: 2, content: gentleText(ctx, slot(2)) });
      plan.push({ offset: 4, content: missText(ctx, slot(4)) });
      plan.push({ offset: 8, content: comebackText(ctx) });
    }

    // Sunday's slot carries the week's summary (this week's Sunday only, never a stale week).
    const weekly = weeklyText(ctx);
    const daysToSunday = (7 - now.getDay()) % 7;
    if (weekly && (daysToSunday > 0 || todaySlotAhead) && !(daysToSunday === 0 && ctx.todayDone)) {
      const sameDay = plan.find((item) => item.offset === daysToSunday);
      if (sameDay) sameDay.content = weekly;
      else plan.push({ offset: daysToSunday, content: weekly });
    }

    for (const item of plan) {
      await Notifications.scheduleNotificationAsync({
        content: { ...item.content, ...(Platform.OS === 'android' ? { color: '#4F46E5' } : {}) },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: slot(item.offset),
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        },
      });
    }
  } catch {
    // Scheduling is best effort (e.g. unsupported on web) — never break the app because of a reminder.
  }
}

async function rescheduleFromSavedContext(): Promise<void> {
  const ctx = await loadContext();
  if (ctx) await scheduleSmartNotifications(ctx);
}

/** True when the system already allows notifications (no permission dialog would appear). */
export async function notificationsAlreadyAllowed(): Promise<boolean> {
  if (NOTIFICATIONS_UNAVAILABLE) return false;
  try {
    const Notifications = await loadNotifications();
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Asks for permission and turns reminders on. Returns false when the user refused. */
export async function enableNotifications(hour?: number, minute?: number): Promise<boolean> {
  if (NOTIFICATIONS_UNAVAILABLE) return false;
  try {
    const Notifications = await loadNotifications();
    const { granted } = await Notifications.requestPermissionsAsync();
    const prefs = await loadPrefs();
    await savePrefs({ ...prefs, enabled: granted, asked: true, optedOut: false, hour: hour ?? prefs.hour, minute: minute ?? prefs.minute });
    if (granted) await rescheduleFromSavedContext();
    return granted;
  } catch {
    return false;
  }
}

export async function disableNotifications(): Promise<void> {
  if (NOTIFICATIONS_UNAVAILABLE) return;
  try {
    const Notifications = await loadNotifications();
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // ignore
  }
  await savePrefs({ ...(await loadPrefs()), enabled: false, asked: true, optedOut: true });
}

/**
 * Sets the reminder time. `manual` (the profile) stops following the habit; the onboarding's rough choice is only the
 * starting point and the habit takes over once it is known.
 */
export async function setNotificationTime(hour: number, minute: number, manual = true): Promise<void> {
  const prefs = await loadPrefs();
  await savePrefs({ ...prefs, hour, minute, auto: manual ? false : prefs.auto !== false });
  if (prefs.enabled) await rescheduleFromSavedContext();
}

/** Back to following the learner's usual time. */
export async function setNotificationAuto(): Promise<void> {
  const prefs = await loadPrefs();
  await savePrefs({ ...prefs, auto: true });
  if (prefs.enabled) await rescheduleFromSavedContext();
}

const TAP_KEY = 'spekvia.notifications.lastTap';

/**
 * Calls `onTap` when the learner opens the app from one of these reminders: right away for a tap that started the
 * app (handled once, by its id, and only if recent), and later for taps while it runs. Returns the unsubscribe.
 */
export async function onReminderTap(onTap: () => void): Promise<() => void> {
  if (NOTIFICATIONS_UNAVAILABLE) return () => {};
  try {
    const Notifications = await loadNotifications();
    const last = await Notifications.getLastNotificationResponseAsync();
    const id = last?.notification.request.identifier;
    if (id && last && Date.now() - last.notification.date < 10 * 60_000 && id !== (await AsyncStorage.getItem(TAP_KEY))) {
      await AsyncStorage.setItem(TAP_KEY, id);
      onTap();
    }
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      void AsyncStorage.setItem(TAP_KEY, response.notification.request.identifier);
      onTap();
    });
    return () => sub.remove();
  } catch {
    return () => {};
  }
}

const WEEK_MS = 7 * 86_400_000;

/**
 * After a day with practice, asks once whether Mivo may remind (value first, then the ask). A "not now" is asked
 * again one more time a week later; after that never.
 */
export async function askForNotificationsOnce(): Promise<void> {
  if (NOTIFICATIONS_UNAVAILABLE) return;
  const prefs = await loadPrefs();
  if (prefs.enabled || prefs.optedOut) return;
  const count = prefs.askCount ?? (prefs.asked ? 1 : 0);
  if (count >= 2) return;
  if (count === 1 && Date.now() - (prefs.askedAt ?? 0) < WEEK_MS) return;
  if (await notificationsAlreadyAllowed().catch(() => false)) {
    // The system already allows it (asked in onboarding): just turn the reminders on.
    await savePrefs({ ...prefs, asked: true, askCount: count + 1, askedAt: Date.now() });
    await enableNotifications();
    return;
  }
  await savePrefs({ ...prefs, asked: true, askCount: count + 1, askedAt: Date.now() });
  Alert.alert(
    t("Yarın da hatırlatayım mı?"),
    t("Bugün harikaydın! Seni genelde uygulamaya girdiğin saatte, günde en fazla bir kez hatırlatırım. İstediğin zaman Profil'den kapatabilirsin."),
    [
      { text: t("Şimdi değil"), style: 'cancel' },
      { text: t("Hatırlat"), onPress: () => void enableNotifications() },
    ]
  );
}
