import {getTodayKey} from './storage';
import type {AppSettings, GoodThingEntry} from '../types';

export function hasLoggedGratitudeToday(entries: GoodThingEntry[]): boolean {
  const today = getTodayKey();
  return entries.some((entry) => {
    try {
      const d = new Date(entry.createdAt);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}` === today;
    } catch {
      return false;
    }
  });
}

export function isTimeReached(targetHHMM: string, now = new Date()): boolean {
  const parts = targetHHMM.split(':');
  if (parts.length !== 2) return false;
  const targetH = Number(parts[0]);
  const targetM = Number(parts[1]);
  if (Number.isNaN(targetH) || Number.isNaN(targetM)) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return nowMinutes >= targetMinutes;
}

export function shouldTriggerGratitudeReminder(
  settings: AppSettings,
  gratitudeEntries: GoodThingEntry[],
  now = new Date(),
): boolean {
  if (!settings.gratitudeReminderEnabled) return false;
  const today = getTodayKey();

  // Smart skip: do not disturb if user already logged gratitude today
  if (hasLoggedGratitudeToday(gratitudeEntries)) return false;

  // Already shown/dismissed today (unless snoozed and snooze expired)
  const snoozeUntil = settings.gratitudeReminderSnoozeUntil || 0;
  if (snoozeUntil > 0) {
    return now.getTime() >= snoozeUntil;
  }

  if (settings.gratitudeReminderLastDate === today) return false;
  return isTimeReached(settings.gratitudeReminderTime || '21:00', now);
}

export function canUseBrowserNotification(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestBrowserNotificationPermission(): Promise<'granted' | 'denied' | 'default' | 'unsupported'> {
  if (!canUseBrowserNotification()) return 'unsupported';
  try {
    if (Notification.permission === 'granted') return 'granted';
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function sendBrowserGratitudeNotification(): boolean {
  if (!canUseBrowserNotification() || Notification.permission !== 'granted') return false;
  try {
    new Notification('یادآور شکرگزاری روزانه', {
      body: 'یک لحظه‌ی کوتاه برای ثبت یک چیز ساده که امروز برایت آرامش داشت.',
      tag: 'aramesh-gratitude-reminder',
    });
    return true;
  } catch {
    return false;
  }
}
