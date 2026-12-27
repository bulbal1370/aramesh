import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AppLockGate} from './components/AppLockGate';
import {AppShell} from './components/AppShell';
import {CalmView} from './components/CalmView';
import {CalmingReminderBanner} from './components/CalmingReminderBanner';
import {CompanionView} from './components/CompanionView';
import {CultureView} from './components/CultureView';
import {GratitudeReminderBanner} from './components/GratitudeReminderBanner';
import {GrowthView} from './components/GrowthView';
import {HeaderAudioControl} from './components/HeaderAudioControl';
import {ManageView} from './components/ManageView';
import {MiniSoundBar} from './components/MiniSoundBar';
import {OfflineBanner} from './components/OfflineBannerAndInstall';
import {GlobalVoiceAssistant} from './components/GlobalVoiceAssistant';
import {SosCalmModal} from './components/SosCalmModal';
import {TodayView} from './components/TodayView';
import {SOUND_TRACKS} from './data/content';
import {ambientAudio, type AudioPlaybackStatus} from './lib/audioEngine';
import {
  getGentleNotificationCopy,
  getPersianWeekdayIndex,
  isWithinQuietHours,
  playGentleChime,
  sendSystemNotification,
  type CalmingNotificationKind,
} from './lib/calmChime';
import {getMoodLabel} from './lib/moodStore';
import {
  hasLoggedGratitudeToday,
  sendBrowserGratitudeNotification,
  shouldTriggerGratitudeReminder,
} from './lib/gratitudeReminder';
import {
  EITAA_ALL_EVENTS,
  applyEitaaSafeAreaCssVars,
  applyEitaaThemeCssVars,
  getEitaaWebApp,
  getStartParam,
  isInsideEitaa,
  logEitaaEvent,
  resolveStartParamTarget,
  setEitaaClosingConfirmation,
  setEitaaWindowSecure,
  syncEitaaChromeColors,
  triggerHaptic,
  validateInitDataOnServer,
  type EitaaVerifiedIdentity,
} from './lib/eitaaSdk';
import {
  activateCompanionSubscription,
  addCompanionCredits,
  clearPendingZarinpalOrder,
  formatToman,
  loadPendingZarinpalOrder,
  recordSandboxTransaction,
} from './lib/adminStore';
import {dispatchPaymentNotifications} from './lib/notificationService';
import {
  DEFAULT_APP_STATE,
  DEFAULT_COMPANION_PREFS,
  DEFAULT_REMINDER_PREFS,
  DEFAULT_USER_PROFILE,
  ZERO_VOLUMES,
  createId,
  getTodayKey,
  loadAppState,
  saveAppState,
  toPersianDigits,
} from './lib/storage';
import {saveStateToServerVault} from './lib/vaultSync';
import type {
  AppSettings,
  AppState,
  CompanionMode,
  ModuleVisibility,
  MoodId,
  MoodLogDetails,
  NavTab,
  SoundTrackId,
  TriggerTag,
  WellnessPlanKind,
} from './types';

function awardPoints(state: AppState, delta: number): AppState['pet'] {
  const today = getTodayKey();
  const isNewDay = state.pet.lastActiveDate !== today;
  return {
    ...state.pet,
    points: state.pet.points + delta,
    streakDays: isNewDay ? state.pet.streakDays + 1 : state.pet.streakDays,
    lastActiveDate: today,
  };
}

export default function App() {
  const [state, setState] = useState<AppState>(loadAppState);
  const [locked, setLocked] = useState(() => loadAppState().settings.appLockPin.length === 4);
  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [subTarget, setSubTarget] = useState<{tab: NavTab; sub?: string; preset?: string; nonce: number}>({
    tab: 'today',
    nonce: 0,
  });
  const [eitaaVerified, setEitaaVerified] = useState<EitaaVerifiedIdentity | null>(null);

  // Companion mode (auto switches to night-3am during late hours, else honors user's defaultMode)
  const [companionMode, setCompanionMode] = useState<CompanionMode>(() => {
    const h = new Date().getHours();
    if (h >= 2 && h < 5) return 'night-3am';
    return loadAppState().settings.companionPrefs?.defaultMode || 'default';
  });

  // SOS Modal
  const [sosOpen, setSosOpen] = useState(false);
  const [sosView, setSosView] = useState<'sos' | 'winddown'>('sos');

  // Global persistent ambient audio state
  const [soundVolumes, setSoundVolumes] = useState<Record<SoundTrackId, number>>(ZERO_VOLUMES);
  const [soundMasterVolume, setSoundMasterVolume] = useState(0.85);
  const [soundPaused, setSoundPaused] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [audioStatus, setAudioStatus] = useState<AudioPlaybackStatus>('idle');
  const [sleepMinutesLeft, setSleepMinutesLeft] = useState<number | null>(null);
  const sleepTimerRef = useRef<number | null>(null);

  // Smart daily gratitude in-app reminder banner state
  const [gratitudeBannerMode, setGratitudeBannerMode] = useState<'none' | 'live' | 'preview'>('none');

  // Calming scheduled notification banner state
  const [calmBanner, setCalmBanner] = useState<{
    kind: CalmingNotificationKind;
    title: string;
    body: string;
    isPreview?: boolean;
  } | null>(null);
  const firedRemindersRef = useRef<Set<string>>(new Set());
  const calmSnoozeRef = useRef<{until: number; kind: CalmingNotificationKind; title: string; body: string} | null>(null);

  // Server vault auto-sync status & loop-safe payload fingerprint
  const [vaultSyncStatus, setVaultSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const lastVaultPayloadRef = useRef<string>('');

  useEffect(() => {
    return ambientAudio.subscribeStatus(setAudioStatus);
  }, []);

  // Smart interval: fires once per day at configured time ONLY if gratitude not logged today
  useEffect(() => {
    const checkReminder = () => {
      if (locked) return;
      if (shouldTriggerGratitudeReminder(state.settings, state.gratitude)) {
        const today = getTodayKey();
        setGratitudeBannerMode('live');
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            gratitudeReminderLastDate: today,
            gratitudeReminderSnoozeUntil: 0,
          },
        }));
        if (state.settings.gratitudeBrowserNotify) {
          sendBrowserGratitudeNotification();
        }
      }
    };
    checkReminder();
    const timer = window.setInterval(checkReminder, 30_000);
    return () => window.clearInterval(timer);
  }, [
    locked,
    state.settings,
    state.gratitude,
  ]);

  // Auto-dismiss live reminder once gratitude is logged today
  useEffect(() => {
    if (gratitudeBannerMode === 'live' && hasLoggedGratitudeToday(state.gratitude)) {
      setGratitudeBannerMode('none');
    }
  }, [gratitudeBannerMode, state.gratitude]);

  // Smart calming reminder scheduler honoring quiet hours, active Persian weekdays, delivery channel, chime & snooze
  useEffect(() => {
    const prefs = {
      ...DEFAULT_REMINDER_PREFS,
      ...(state.settings.reminderPrefs || {}),
      activeDays: Array.isArray(state.settings.reminderPrefs?.activeDays)
        ? state.settings.reminderPrefs!.activeDays
        : DEFAULT_REMINDER_PREFS.activeDays,
      customReminders: Array.isArray(state.settings.reminderPrefs?.customReminders)
        ? state.settings.reminderPrefs!.customReminders
        : [],
    };

    const fire = (kind: CalmingNotificationKind, customLabel?: string) => {
      const copy = getGentleNotificationCopy(kind, prefs.gentleTone, customLabel);
      if (prefs.deliveryChannel === 'in-app' || prefs.deliveryChannel === 'both') {
        setCalmBanner({kind, title: copy.title, body: copy.body});
      }
      if (prefs.deliveryChannel === 'browser' || prefs.deliveryChannel === 'both') {
        sendSystemNotification(copy.title, copy.body);
      }
      playGentleChime(prefs.chimeSound);
    };

    const checkCalmReminders = () => {
      if (locked) return;
      const now = new Date();
      if (
        calmSnoozeRef.current &&
        Date.now() >= calmSnoozeRef.current.until
      ) {
        const snoozed = calmSnoozeRef.current;
        calmSnoozeRef.current = null;
        setCalmBanner({kind: snoozed.kind, title: snoozed.title, body: snoozed.body});
        playGentleChime(prefs.chimeSound);
        return;
      }

      if (!prefs.activeDays.includes(getPersianWeekdayIndex(now))) return;
      if (
        isWithinQuietHours(
          now,
          prefs.quietHoursEnabled,
          prefs.quietHoursStart,
          prefs.quietHoursEnd,
        )
      ) {
        return;
      }

      const today = getTodayKey();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const tryFire = (key: string, kind: CalmingNotificationKind, customLabel?: string) => {
        if (firedRemindersRef.current.has(key)) return;
        firedRemindersRef.current.add(key);
        fire(kind, customLabel);
      };

      if (state.settings.morningReminderEnabled && hhmm === state.settings.morningReminderTime) {
        tryFire(`${today}:morning:${hhmm}`, 'morning');
      }
      if (
        state.settings.modules.medicationReminder &&
        state.settings.medicationLabel &&
        state.settings.medicationTakenDate !== today &&
        hhmm === state.settings.medicationTime
      ) {
        tryFire(`${today}:med:${hhmm}`, 'medication', state.settings.medicationLabel);
      }
      if (prefs.sleepPrepEnabled && hhmm === prefs.sleepPrepTime) {
        tryFire(`${today}:sleep:${hhmm}`, 'sleep');
      }
      for (const custom of prefs.customReminders) {
        if (custom.enabled && hhmm === custom.time) {
          tryFire(`${today}:custom:${custom.id}:${hhmm}`, 'custom', custom.label);
        }
      }
      if (
        state.settings.breathReminderEnabled &&
        now.getMinutes() === 0 &&
        now.getHours() % Math.max(1, state.settings.breathIntervalHours) === 0
      ) {
        tryFire(`${today}:breath:${now.getHours()}`, 'breath');
      }
      if (
        prefs.waterPauseEnabled &&
        now.getMinutes() === 30 &&
        now.getHours() % Math.max(1, prefs.waterPauseIntervalHours) === 0
      ) {
        tryFire(`${today}:water:${now.getHours()}`, 'water');
      }
    };

    const timer = window.setInterval(checkCalmReminders, 30_000);
    return () => window.clearInterval(timer);
  }, [locked, state.settings]);

  // Persist app state automatically (always keeps local backup + optional debounced server vault sync)
  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    const profile = state.settings.profile;
    if (!profile || profile.storageMode !== 'server') {
      return;
    }
    const storageKey = profile.storageKey?.trim();
    if (!storageKey || storageKey.length < 8) return;

    const fingerprint = JSON.stringify({
      ...state,
      settings: {
        ...state.settings,
        profile: {...profile, lastSyncedAt: undefined},
      },
    });
    if (fingerprint === lastVaultPayloadRef.current) {
      return;
    }

    const timer = window.setTimeout(async () => {
      setVaultSyncStatus('saving');
      const res = await saveStateToServerVault(storageKey, state);
      if (res.ok) {
        lastVaultPayloadRef.current = fingerprint;
        setVaultSyncStatus('saved');
        if (res.updatedAt) {
          setState((prev) => {
            const curProfile = prev.settings.profile || DEFAULT_USER_PROFILE;
            if (curProfile.storageMode !== 'server' || curProfile.storageKey !== storageKey) {
              return prev;
            }
            return {
              ...prev,
              settings: {
                ...prev.settings,
                profile: {...curProfile, lastSyncedAt: res.updatedAt},
              },
            };
          });
        }
      } else {
        setVaultSyncStatus('error');
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [state]);

  // Sync Tailwind v4 .dark & .large-text classes on <html> + Eitaa header/bg/bottom bar colors
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.settings.theme === 'dark';
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');

    if (state.settings.largeText) root.classList.add('large-text');
    else root.classList.remove('large-text');

    syncEitaaChromeColors(isDark);
  }, [state.settings.theme, state.settings.largeText]);

  // Eitaa Mini App SDK initialization, theme CSS vars, safe-area sync, HMAC verification, ALL events, SettingsButton & start_param deep linking
  useEffect(() => {
    let cleanup: (() => void) | null = null;
    let initDone = false;

    const attachEitaa = () => {
      if (initDone) return;
      const wa = getEitaaWebApp();
      if (!wa) return;
      initDone = true;
      try {
        wa.ready();
        wa.expand();
        applyEitaaSafeAreaCssVars(wa);
        applyEitaaThemeCssVars(wa);
        syncEitaaChromeColors(document.documentElement.classList.contains('dark'));
        logEitaaEvent('ready', `platform=${wa.platform || 'web'} v=${wa.version || '0'}`);
      } catch {
        // ignore older client quirks
      }

      if (wa.initData) {
        validateInitDataOnServer(wa.initData)
          .then((res) => {
            setEitaaVerified({
              verified: Boolean(res.valid),
              configured: Boolean(res.configured),
              expired: res.expired,
              authDate: res.authDate,
              userId: res.userId,
              firstName: res.user?.firstName,
              lastName: res.user?.lastName,
              languageCode: res.user?.languageCode,
              allowsWriteToPm: res.user?.allowsWriteToPm,
              chatType: res.chatType,
              startParam: res.startParam,
              reason: res.reason,
            });
            if (res.valid) {
              logEitaaEvent('initDataVerified', `uid=${res.userId ?? ''}`);
              const verifiedName = [res.user?.firstName, res.user?.lastName]
                .filter(Boolean)
                .join(' ')
                .trim();
              if (verifiedName) {
                setState((prev) => {
                  if (prev.settings.profile?.displayName?.trim()) return prev;
                  return {
                    ...prev,
                    settings: {
                      ...prev.settings,
                      profile: {
                        ...(prev.settings.profile || DEFAULT_USER_PROFILE),
                        displayName: verifiedName,
                      },
                    },
                  };
                });
              }
            }
          })
          .catch(() => {
            // ignore offline / standalone mode
          });
      }

      const startRaw = getStartParam();
      const target = resolveStartParamTarget(startRaw);
      if (target) {
        setSubTarget((prev) => ({tab: target.tab, sub: target.sub, nonce: prev.nonce + 1}));
        setActiveTab(target.tab);
        logEitaaEvent('start_param', startRaw);
      }

      const handlers = new Map<string, (payload?: unknown) => void>();

      const makeSummary = (payload?: unknown): string => {
        if (payload == null) return '';
        if (typeof payload === 'string' || typeof payload === 'number' || typeof payload === 'boolean') {
          return String(payload).slice(0, 80);
        }
        if (typeof payload === 'object') {
          const obj = payload as Record<string, unknown>;
          if (typeof obj.button_id === 'string') return `btn=${obj.button_id}`;
          if (typeof obj.data === 'string') return obj.data.slice(0, 60);
          if (typeof obj.status === 'string') return `status=${obj.status}`;
          if ('isStateStable' in obj) {
            return `h=${Math.round(wa.viewportHeight || 0)} stable=${Boolean(obj.isStateStable)}`;
          }
          if ('is_fullscreen' in obj) return `fs=${Boolean(obj.is_fullscreen)}`;
        }
        return '';
      };

      for (const evtName of EITAA_ALL_EVENTS) {
        const handler = (payload?: unknown) => {
          if (evtName === 'themeChanged') {
            const nextScheme = wa.colorScheme === 'dark' ? 'dark' : 'light';
            applyEitaaThemeCssVars(wa);
            logEitaaEvent(evtName, nextScheme);
            setState((prev) => ({...prev, settings: {...prev.settings, theme: nextScheme}}));
            return;
          }
          if (evtName === 'viewportChanged' || evtName === 'safeAreaChanged' || evtName === 'contentSafeAreaChanged' || evtName === 'fullscreenChanged') {
            applyEitaaSafeAreaCssVars(wa);
            logEitaaEvent(evtName, makeSummary(payload) || `top=${wa.safeAreaInset?.top || 0}`);
            return;
          }
          if (evtName === 'qrTextReceived') {
            const data =
              typeof payload === 'object' && payload !== null && 'data' in payload
                ? String((payload as {data?: string}).data || '')
                : '';
            logEitaaEvent(evtName, data.slice(0, 60));
            const qrTarget = resolveStartParamTarget(data);
            if (qrTarget) {
              triggerHaptic('success');
              setSubTarget((prev) => ({tab: qrTarget.tab, sub: qrTarget.sub, nonce: prev.nonce + 1}));
              setActiveTab(qrTarget.tab);
            }
            return;
          }
          logEitaaEvent(evtName, makeSummary(payload));
        };
        handlers.set(evtName, handler);
        try {
          wa.onEvent(evtName, handler);
        } catch {
          // ignore unsupported events
        }
      }

      const onSettingsClick = () => {
        triggerHaptic('select');
        setSubTarget((prev) => ({tab: 'manage', sub: 'eitaa', nonce: prev.nonce + 1}));
        setActiveTab('manage');
      };

      try {
        wa.SettingsButton?.show();
        wa.SettingsButton?.onClick(onSettingsClick);
      } catch {
        // ignore unsupported button
      }

      cleanup = () => {
        for (const [evtName, handler] of handlers.entries()) {
          try {
            wa.offEvent(evtName, handler);
          } catch {
            // ignore
          }
        }
        try {
          wa.SettingsButton?.offClick(onSettingsClick);
        } catch {
          // ignore
        }
      };
    };

    attachEitaa();
    const retryTimer = window.setInterval(() => {
      if (initDone) {
        window.clearInterval(retryTimer);
        return;
      }
      attachEitaa();
    }, 350);
    const stopRetry = window.setTimeout(() => window.clearInterval(retryTimer), 5000);

    return () => {
      window.clearInterval(retryTimer);
      window.clearTimeout(stopRetry);
      cleanup?.();
    };
  }, []);

  // Auto anti-screenshot protection & closing confirmation on sensitive / writing views inside Eitaa
  useEffect(() => {
    if (!isInsideEitaa()) return;
    const isPrivateView =
      locked ||
      (activeTab === 'growth' && (subTarget.sub === 'journal' || subTarget.sub === 'letters')) ||
      (activeTab === 'manage' && subTarget.sub === 'admin');
    setEitaaWindowSecure(isPrivateView);

    const shouldConfirmClose =
      activeTab === 'growth' && (subTarget.sub === 'journal' || subTarget.sub === 'letters' || subTarget.sub === 'cbt');
    setEitaaClosingConfirmation(shouldConfirmClose);
  }, [activeTab, locked, subTarget.sub]);

  // Contextual MainButton & SecondaryButton inside Eitaa (yields to manage:eitaa manual controls)
  useEffect(() => {
    const wa = getEitaaWebApp();
    if (!wa || !isInsideEitaa()) return;
    if (activeTab === 'manage' && subTarget.sub === 'eitaa') return;

    const isDark = state.settings.theme === 'dark';
    const primaryColor = isDark ? '#78C6B7' : '#14635C';
    const primaryText = isDark ? '#101716' : '#FFFFFF';

    let onMain: (() => void) | null = null;
    let onSec: (() => void) | null = null;

    try {
      if (activeTab === 'today' && !locked && !sosOpen) {
        onMain = () => {
          triggerHaptic('light');
          setSubTarget((prev) => ({tab: 'calm', sub: 'breath', nonce: prev.nonce + 1}));
          setActiveTab('calm');
        };
        wa.MainButton?.setParams({
          text: 'شروع تنفس آرام',
          color: primaryColor,
          text_color: primaryText,
          is_active: true,
          is_visible: true,
        });
        wa.MainButton?.onClick(onMain);
        wa.MainButton?.show();

        if (wa.SecondaryButton) {
          onSec = () => {
            triggerHaptic('select');
            setSubTarget((prev) => ({tab: 'companion', sub: 'chat', nonce: prev.nonce + 1}));
            setActiveTab('companion');
          };
          wa.SecondaryButton.setParams({
            text: 'گفتگو با همدل',
            position: 'bottom',
            is_active: true,
            is_visible: true,
          });
          wa.SecondaryButton.onClick(onSec);
          wa.SecondaryButton.show();
        }
      } else {
        wa.MainButton?.hide();
        wa.SecondaryButton?.hide();
      }
    } catch {
      // ignore unsupported clients
    }

    return () => {
      try {
        if (onMain) wa.MainButton?.offClick(onMain);
        if (onSec) wa.SecondaryButton?.offClick(onSec);
      } catch {
        // ignore
      }
    };
  }, [activeTab, locked, sosOpen, state.settings.theme, subTarget.sub, eitaaVerified]);

  // Sync Eitaa BackButton with current tab / SOS modal (per PublishingRequirements)
  useEffect(() => {
    const wa = getEitaaWebApp();
    if (!wa?.BackButton) return;
    const handleBack = () => {
      triggerHaptic('light');
      if (sosOpen) {
        setSosOpen(false);
        return;
      }
      setActiveTab('today');
      window.scrollTo({top: 0, behavior: 'smooth'});
    };
    try {
      if (sosOpen || activeTab !== 'today') {
        wa.BackButton.show();
        wa.BackButton.onClick(handleBack);
      } else {
        wa.BackButton.hide();
      }
    } catch {
      // ignore
    }
    return () => {
      try {
        wa.BackButton.offClick(handleBack);
      } catch {
        // ignore
      }
    };
  }, [activeTab, sosOpen]);

  // Keep user on a valid tab if Culture module gets hidden
  useEffect(() => {
    if (activeTab === 'culture' && !state.settings.modules.culture) {
      setActiveTab('today');
    }
  }, [activeTab, state.settings.modules.culture]);

  // Global ambient sound sleep timer
  useEffect(() => {
    if (sleepMinutesLeft === null) return;
    if (sleepMinutesLeft <= 0) {
      ambientAudio.stopAll();
      setSoundVolumes(ZERO_VOLUMES);
      setSleepMinutesLeft(null);
      return;
    }
    sleepTimerRef.current = window.setTimeout(() => {
      setSleepMinutesLeft((m) => (m !== null ? m - 1 : null));
    }, 60_000);
    return () => {
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    };
  }, [sleepMinutesLeft]);

  const [paymentCallbackNotice, setPaymentCallbackNotice] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Handle direct redirect return from Zarinpal (/api/payments/callback -> /?payment_status=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pStatus = params.get('payment_status');
    const authority = params.get('authority') || '';
    const refId = params.get('ref_id') || '';
    if (!pStatus) return;

    const pending = loadPendingZarinpalOrder();
    clearPendingZarinpalOrder();

    // Clean query string immediately so refresh does not replay callback
    params.delete('payment_status');
    params.delete('authority');
    params.delete('order_id');
    params.delete('item_kind');
    params.delete('amount');
    params.delete('ref_id');
    params.delete('card_pan');
    const rest = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${rest ? `?${rest}` : ''}`);

    if (pStatus === 'success' && pending && (!authority || pending.authority === authority)) {
      if (pending.kind === 'companion' && pending.companion) {
        const comp = pending.companion;
        const isSubscription = comp.planId === 'monthly' || comp.planId === 'yearly';
        if (isSubscription && (comp.planId === 'monthly' || comp.planId === 'yearly')) {
          activateCompanionSubscription(
            comp.planId,
            comp.packageTitle,
            Boolean(comp.unlimited),
            comp.credits,
          );
        } else {
          addCompanionCredits(comp.credits);
        }
        recordSandboxTransaction({
          psychologistId: 'companion_credits',
          psychologistName: 'بخش همراه آرامش',
          packageTitle: comp.packageTitle,
          amountToman: pending.amountToman,
          gateway: 'zarinpal',
          gatewayLabel: 'درگاه آزمایشی زرین‌پال',
          status: 'success',
          trackingCode: refId,
          authority: pending.authority,
        });
        const msg = isSubscription
          ? `پرداخت زرین‌پال تأیید شد. اشتراک «${comp.packageTitle}» با موفقیت فعال شد. کد پیگیری: ${toPersianDigits(refId)}`
          : `پرداخت زرین‌پال تأیید شد. ${toPersianDigits(comp.credits)} درخواست اضافه به بخش همراه افزوده شد. کد پیگیری: ${toPersianDigits(refId)}`;
        setPaymentCallbackNotice({ok: true, text: msg});
        setActiveTab('companion');
        void dispatchPaymentNotifications({
          title: isSubscription ? 'فعال‌سازی اشتراک همراه' : 'شارژ بخش همراه موفق',
          message: msg,
          trackingCode: refId,
          channels: {inAppAlert: true, eitaa: true, sms: false, browser: true},
        });
      } else if (pending.kind === 'booking' && pending.booking) {
        const b = pending.booking;
        const bookingId = createId('bkg');
        recordSandboxTransaction({
          bookingId,
          psychologistId: b.psychologistId,
          psychologistName: b.psychologistName,
          packageTitle: b.packageTitle,
          amountToman: pending.amountToman,
          gateway: 'zarinpal',
          gatewayLabel: 'درگاه آزمایشی زرین‌پال',
          status: 'success',
          trackingCode: refId,
          authority: pending.authority,
        });
        setState((prev) => ({
          ...prev,
          bookings: [
            {
              id: bookingId,
              psychologistId: b.psychologistId,
              psychologistName: b.psychologistName,
              specialty: b.specialty,
              slot: b.slot,
              mode: b.mode,
              packageTitle: b.packageTitle,
              feeLabel: b.feeLabel,
              amountToman: pending.amountToman,
              trackingCode: refId,
              gatewayLabel: 'درگاه آزمایشی زرین‌پال',
              paymentStatus: 'پرداخت موفق (آزمایشی)',
              note: b.note,
              status: 'در انتظار تأیید',
              createdAt: new Date().toISOString(),
            },
            ...prev.bookings,
          ],
        }));
        const msg = `رزرو جلسه با ${b.psychologistName} (${b.slot}) پس از تأیید زرین‌پال ثبت شد. مبلغ: ${formatToman(pending.amountToman)} · کد پیگیری: ${toPersianDigits(refId)}`;
        setPaymentCallbackNotice({ok: true, text: msg});
        setSubTarget((prev) => ({tab: 'growth', sub: 'experts', nonce: prev.nonce + 1}));
        setActiveTab('growth');
        void dispatchPaymentNotifications({
          title: 'رزرو مشاوره تأیید شد',
          message: msg,
          trackingCode: refId,
          mobile: pending.mobile,
          channels: {inAppAlert: true, eitaa: true, sms: Boolean(pending.mobile), browser: true},
        });
      }
      return;
    }

    if (pStatus === 'success' && refId) {
      setPaymentCallbackNotice({
        ok: true,
        text: `پرداخت در زرین‌پال با کد پیگیری ${toPersianDigits(refId)} تأیید شد.`,
      });
    } else if (pStatus === 'cancelled') {
      setPaymentCallbackNotice({
        ok: false,
        text: 'پرداخت در درگاه زرین‌پال لغو شد و هیچ رزرو یا اعتباری ثبت نگردید.',
      });
    } else {
      setPaymentCallbackNotice({
        ok: false,
        text: 'پرداخت در درگاه زرین‌پال تأیید نشد. در صورت تمایل دوباره تلاش کنید.',
      });
    }
  }, []);

  const handleSelectTab = (tab: NavTab) => {
    setSubTarget((prev) => ({tab, nonce: prev.nonce + 1}));
    setActiveTab(tab);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleJump = (tab: NavTab, sub?: string, preset?: string) => {
    setSubTarget((prev) => ({tab, sub, preset, nonce: prev.nonce + 1}));
    setActiveTab(tab);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleVolumeChange = useCallback((id: SoundTrackId, val: number) => {
    setSoundVolumes((prev) => {
      const next = {...prev, [id]: val};
      if (val > 0) {
        setSoundMuted(false);
        setSoundPaused(false);
        ambientAudio.setMuted(false, next);
      }
      ambientAudio.setTrackVolume(id, val);
      return next;
    });
  }, []);

  const handleApplyMix = useCallback((volumes: Partial<Record<SoundTrackId, number>>) => {
    const next: Record<SoundTrackId, number> = {...ZERO_VOLUMES, ...volumes};
    setSoundVolumes(next);
    setSoundMuted(false);
    setSoundPaused(false);
    ambientAudio.applyMix(next);
  }, []);

  const handleMasterVolumeChange = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setSoundMasterVolume(clamped);
    if (clamped > 0 && soundMuted) {
      setSoundMuted(false);
      ambientAudio.setMuted(false, soundVolumes);
    }
    ambientAudio.setMasterVolume(clamped);
  }, [soundMuted, soundVolumes]);

  const handleToggleSoundPlayPause = useCallback(() => {
    setSoundPaused((prev) => {
      const next = !prev;
      if (!next) {
        setSoundMuted(false);
        ambientAudio.unlockAndResume();
      } else {
        ambientAudio.setPaused(true);
      }
      return next;
    });
  }, []);

  const handleUnlockAudio = useCallback(() => {
    setSoundPaused(false);
    setSoundMuted(false);
    ambientAudio.unlockAndResume();
  }, []);

  const handleStopAllSounds = useCallback(() => {
    ambientAudio.stopAll();
    setSoundVolumes(ZERO_VOLUMES);
    setSleepMinutesLeft(null);
    setSoundMuted(false);
    setSoundPaused(false);
  }, []);

  const handleToggleMute = useCallback(() => {
    setSoundMuted((prevMuted) => {
      const next = !prevMuted;
      ambientAudio.setMuted(next, soundVolumes);
      return next;
    });
  }, [soundVolumes]);

  // Sync MediaSession controls for notification bar / lock screen
  useEffect(() => {
    const activeIds = (Object.keys(soundVolumes) as SoundTrackId[]).filter(
      (id) => (soundVolumes[id] || 0) > 0,
    );
    if (activeIds.length === 0) {
      ambientAudio.syncMediaSession(null, false, {
        onPlay: () => {},
        onPause: () => {},
        onStop: () => {},
      });
      return;
    }
    const label = activeIds
      .map((id) => SOUND_TRACKS.find((t) => t.id === id)?.title || id)
      .slice(0, 2)
      .join(' + ');
    ambientAudio.syncMediaSession(label, soundMuted || soundPaused, {
      onPlay: () => {
        setSoundMuted(false);
        setSoundPaused(false);
        ambientAudio.unlockAndResume();
      },
      onPause: () => {
        setSoundPaused(true);
        ambientAudio.setPaused(true);
      },
      onStop: handleStopAllSounds,
    });
  }, [soundVolumes, soundMuted, soundPaused, handleStopAllSounds]);

  const rainActive = (soundVolumes.rain || 0) > 0 && !soundPaused && !soundMuted;

  const handleToggleRainSound = useCallback(() => {
    const isOn = (soundVolumes.rain || 0) > 0 && !soundPaused && !soundMuted;
    handleVolumeChange('rain', isOn ? 0 : 0.45);
  }, [soundVolumes, soundPaused, soundMuted, handleVolumeChange]);

  const handleToggleSleepTimer30 = useCallback(() => {
    setSleepMinutesLeft((prev) => (prev !== null ? null : 30));
  }, []);

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {...prev.settings, ...patch},
    }));
  };

  const handleToggleModule = (key: keyof ModuleVisibility) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        modules: {
          ...prev.settings.modules,
          [key]: !prev.settings.modules[key],
        },
      },
    }));
  };

  const memorySummary = useMemo(() => {
    if (!state.settings.shareMoodMemory) return '';
    const recent = state.moods.slice(0, 3).map((m) => {
      const label = getMoodLabel(m.mood);
      return m.trigger ? `${label} (${m.trigger})` : label;
    });
    return recent.length > 0 ? `حال‌های اخیر کاربر: ${recent.join('، ')}` : '';
  }, [state.moods, state.settings.shareMoodMemory]);

  const handleLogMood = (
    mood: MoodId,
    trigger?: TriggerTag,
    note?: string,
    details?: MoodLogDetails,
  ) => {
    const nowIso = new Date().toISOString();
    const occurredAt = details?.createdAt || nowIso;
    const mergedTriggers =
      details?.triggers && details.triggers.length > 0
        ? details.triggers
        : trigger
          ? [trigger]
          : undefined;
    setState((prev) => ({
      ...prev,
      moods: [
        {
          id: createId('md'),
          mood,
          valence: details?.valence,
          secondaryMoods: details?.secondaryMoods,
          intensity: details?.intensity,
          energy: details?.energy,
          bodySignals: details?.bodySignals,
          location: details?.location,
          trigger: trigger || mergedTriggers?.[0],
          triggers: mergedTriggers,
          note,
          createdAt: occurredAt,
          loggedAt: details?.loggedAt || nowIso,
        },
        ...prev.moods,
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
      pet: awardPoints(prev, 5),
    }));
  };

  const handleCompleteBreath = useCallback(() => {
    setState((prev) => ({
      ...prev,
      breathingSessions: prev.breathingSessions + 1,
      pet: awardPoints(prev, 8),
    }));
  }, []);

  const handleStartPlan = (kind: WellnessPlanKind, sourceLabel: string) => {
    setState((prev) => ({
      ...prev,
      wellnessPlan: {
        kind,
        sourceLabel,
        startedAt: new Date().toISOString(),
        completedDays: [],
      },
    }));
    handleJump('growth', 'plans');
  };

  const handleTogglePlanDay = (day: number) => {
    setState((prev) => {
      if (!prev.wellnessPlan) return prev;
      const exists = prev.wellnessPlan.completedDays.includes(day);
      const nextDays = exists
        ? prev.wellnessPlan.completedDays.filter((d) => d !== day)
        : [...prev.wellnessPlan.completedDays, day];
      return {
        ...prev,
        wellnessPlan: {...prev.wellnessPlan, completedDays: nextDays},
        pet: exists ? prev.pet : awardPoints(prev, 10),
      };
    });
  };

  const handleClearSection = (section: 'chat' | 'moods' | 'diary' | 'all') => {
    if (section === 'all') {
      handleStopAllSounds();
      setState(DEFAULT_APP_STATE);
      return;
    }
    setState((prev) => {
      if (section === 'chat') return {...prev, chat: []};
      if (section === 'moods') return {...prev, moods: []};
      return {...prev, diary: []};
    });
  };

  if (locked && state.settings.appLockPin.length === 4) {
    return (
      <AppLockGate
        expectedPin={state.settings.appLockPin}
        onUnlock={() => setLocked(false)}
      />
    );
  }

  return (
    <>
      <OfflineBanner />
      {gratitudeBannerMode !== 'none' && (
        <GratitudeReminderBanner
          reminderTime={state.settings.gratitudeReminderTime || '21:00'}
          isPreview={gratitudeBannerMode === 'preview'}
          onLogNow={() => {
            setGratitudeBannerMode('none');
            handleJump('growth', 'gratitude');
          }}
          onSnooze={() => {
            setGratitudeBannerMode('none');
            if (gratitudeBannerMode === 'live') {
              handleUpdateSettings({
                gratitudeReminderSnoozeUntil: Date.now() + 15 * 60 * 1000,
              });
            }
          }}
          onDismiss={() => setGratitudeBannerMode('none')}
        />
      )}
      {paymentCallbackNotice && (
        <div
          className={`fixed top-3 left-3 right-3 z-[80] mx-auto max-w-xl rounded-2xl border px-4 py-3 text-xs font-semibold shadow-lg flex items-start justify-between gap-3 ${
            paymentCallbackNotice.ok
              ? 'bg-[#E9F2EE] dark:bg-[#162623] border-[#14635C]/30 text-[#14534A] dark:text-[#78C6B7]'
              : 'bg-[#FCECE9] dark:bg-[#311F1C] border-[#B84237]/30 text-[#9E382E] dark:text-[#E8A095]'
          }`}
        >
          <p className="leading-relaxed tabular-nums">{paymentCallbackNotice.text}</p>
          <button
            type="button"
            onClick={() => setPaymentCallbackNotice(null)}
            className="shrink-0 font-bold opacity-80 hover:opacity-100 cursor-pointer"
          >
            بستن
          </button>
        </div>
      )}
      <AppShell
        activeTab={activeTab}
        activeSubTab={subTarget.tab === activeTab ? subTarget.sub : undefined}
        onSelectTab={handleSelectTab}
        onJump={handleJump}
        isDark={state.settings.theme === 'dark'}
        onToggleTheme={() =>
          handleUpdateSettings({theme: state.settings.theme === 'dark' ? 'light' : 'dark'})
        }
        onOpenSos={() => {
          setSosView('sos');
          setSosOpen(true);
        }}
        showCulture={state.settings.modules.culture}
        showExperts={state.settings.modules.experts}
        audioControl={
          <HeaderAudioControl
            volumes={soundVolumes}
            masterVolume={soundMasterVolume}
            paused={soundPaused}
            muted={soundMuted}
            audioStatus={audioStatus}
            sleepMinutesLeft={sleepMinutesLeft}
            onVolumeChange={handleVolumeChange}
            onMasterVolumeChange={handleMasterVolumeChange}
            onTogglePlayPause={handleToggleSoundPlayPause}
            onToggleMute={handleToggleMute}
            onUnlockAudio={handleUnlockAudio}
            onApplyMix={handleApplyMix}
            onStopAll={handleStopAllSounds}
            onSetSleepTimer={setSleepMinutesLeft}
            onOpenFullMixer={() => handleJump('calm', 'sound')}
          />
        }
      >
        {activeTab === 'today' && (
          <TodayView
            state={state}
            onLogMood={handleLogMood}
            onUpdateMood={(id, patch) =>
              setState((prev) => ({
                ...prev,
                moods: prev.moods.map((m) => (m.id === id ? {...m, ...patch} : m)),
              }))
            }
            onDeleteMood={(id) =>
              setState((prev) => ({
                ...prev,
                moods: prev.moods.filter((m) => m.id !== id),
              }))
            }
            onOpenSos={(view) => {
              setSosView(view);
              setSosOpen(true);
            }}
            rainActive={rainActive}
            onToggleRainSound={handleToggleRainSound}
            onTogglePlanDay={handleTogglePlanDay}
            onJump={handleJump}
            onToggleMedication={() =>
              setState((prev) => {
                const today = getTodayKey();
                const taken = prev.settings.medicationTakenDate === today;
                return {
                  ...prev,
                  settings: {
                    ...prev.settings,
                    medicationTakenDate: taken ? '' : today,
                  },
                };
              })
            }
            onSelectPath={(activePath) => handleUpdateSettings({activePath})}
            onToggleLargeText={() =>
              handleUpdateSettings({largeText: !state.settings.largeText})
            }
            onUpdateSeniorCall={(seniorCallName, seniorCallTime) =>
              handleUpdateSettings({seniorCallName, seniorCallTime})
            }
            onCompleteMicroStep={() =>
              setState((prev) => {
                const today = getTodayKey();
                const already = prev.settings.microStepDoneDate === today;
                return {
                  ...prev,
                  pet: already ? prev.pet : awardPoints(prev, 6),
                  settings: {
                    ...prev.settings,
                    microStepDoneDate: already ? '' : today,
                  },
                };
              })
            }
            onToggleNewsDiet={() =>
              handleUpdateSettings({newsDietEnabled: !state.settings.newsDietEnabled})
            }
            onChangeNewsDietTime={(newsDietNightTime) =>
              handleUpdateSettings({newsDietNightTime})
            }
            onSaveBrainDump={(entry) => {
              setState((prev) => ({
                ...prev,
                brainDumps: [entry, ...prev.brainDumps],
                pet: awardPoints(prev, 6),
              }));
            }}
            onStartBreath={(presetId) => handleJump('calm', 'breath', presetId)}
            onToggleSleepTimer30={handleToggleSleepTimer30}
            sleepTimerActive={sleepMinutesLeft !== null}
          />
        )}

        {activeTab === 'companion' && (
          <CompanionView
            messages={state.chat}
            defaultPersona={state.settings.defaultPersona}
            companionPrefs={{
              ...DEFAULT_COMPANION_PREFS,
              ...(state.settings.companionPrefs || {}),
            }}
            shareMoodMemory={state.settings.shareMoodMemory}
            initialSubTab={subTarget.tab === 'companion' ? subTarget.sub : undefined}
            memorySummary={memorySummary}
            localOnlyMode={state.settings.localOnlyMode}
            rainActive={(soundVolumes.rain || 0) > 0 && !soundPaused && !soundMuted}
            onToggleRain={() => {
              const isOn = (soundVolumes.rain || 0) > 0 && !soundPaused && !soundMuted;
              handleVolumeChange('rain', isOn ? 0 : 0.45);
            }}
            onUpdatePrefs={(patch) =>
              setState((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  companionPrefs: {
                    ...DEFAULT_COMPANION_PREFS,
                    ...(prev.settings.companionPrefs || {}),
                    ...patch,
                  },
                },
              }))
            }
            onUpdatePersona={(defaultPersona) => handleUpdateSettings({defaultPersona})}
            onUpdateShareMoodMemory={(shareMoodMemory) => handleUpdateSettings({shareMoodMemory})}
            onUpdateLocalOnly={(localOnlyMode) => handleUpdateSettings({localOnlyMode})}
            onAddMessages={(msgs) =>
              setState((prev) => ({
                ...prev,
                chat: [...prev.chat, ...msgs],
                pet: awardPoints(prev, 3),
              }))
            }
            onClearChat={() => setState((prev) => ({...prev, chat: []}))}
            onStartBreath={(presetId) => handleJump('calm', 'breath', presetId)}
            activeMode={companionMode}
            onChangeMode={(mode) => {
              setCompanionMode(mode);
            }}
            onJump={handleJump}
          />
        )}

        {activeTab === 'calm' && (
          <CalmView
            state={state}
            initialSubTab={subTarget.tab === 'calm' ? subTarget.sub : undefined}
            initialPresetId={subTarget.tab === 'calm' ? subTarget.preset : undefined}
            showStories={state.settings.modules.stories}
            chimeEnabled={state.settings.breathChime}
            soundVolumes={soundVolumes}
            soundMasterVolume={soundMasterVolume}
            soundPaused={soundPaused}
            soundMuted={soundMuted}
            audioStatus={audioStatus}
            sleepMinutesLeft={sleepMinutesLeft}
            customCopingCards={state.customCopingCards}
            onVolumeChange={handleVolumeChange}
            onMasterVolumeChange={handleMasterVolumeChange}
            onTogglePlayPause={handleToggleSoundPlayPause}
            onToggleMute={handleToggleMute}
            onUnlockAudio={handleUnlockAudio}
            onApplyMix={handleApplyMix}
            onStopAllSounds={handleStopAllSounds}
            onSetSleepTimer={setSleepMinutesLeft}
            onCompleteBreath={handleCompleteBreath}
            onUpdateCozyGames={(patch, rewardPoints = 0) =>
              setState((prev) => ({
                ...prev,
                cozyGames: {...prev.cozyGames, ...patch},
                pet: rewardPoints > 0 ? awardPoints(prev, rewardPoints) : prev.pet,
              }))
            }
            onAddCopingCard={(card) =>
              setState((prev) => ({
                ...prev,
                customCopingCards: [card, ...prev.customCopingCards],
              }))
            }
            onDeleteCopingCard={(id) =>
              setState((prev) => ({
                ...prev,
                customCopingCards: prev.customCopingCards.filter((c) => c.id !== id),
              }))
            }
            onJump={handleJump}
          />
        )}

        {activeTab === 'growth' && (
          <GrowthView
            state={state}
            initialSubTab={subTarget.tab === 'growth' ? subTarget.sub : undefined}
            onUpdateMood={(id, patch) =>
              setState((prev) => ({
                ...prev,
                moods: prev.moods.map((m) => (m.id === id ? {...m, ...patch} : m)),
              }))
            }
            onDeleteMood={(id) =>
              setState((prev) => ({...prev, moods: prev.moods.filter((m) => m.id !== id)}))
            }
            onAddSleep={(entry) =>
              setState((prev) => ({
                ...prev,
                sleep: [entry, ...prev.sleep],
                pet: awardPoints(prev, 5),
              }))
            }
            onDeleteSleep={(id) =>
              setState((prev) => ({...prev, sleep: prev.sleep.filter((s) => s.id !== id)}))
            }
            onAddDiary={(entry) =>
              setState((prev) => ({
                ...prev,
                diary: [entry, ...prev.diary],
                pet: awardPoints(prev, 6),
              }))
            }
            onDeleteDiary={(id) =>
              setState((prev) => ({...prev, diary: prev.diary.filter((d) => d.id !== id)}))
            }
            onAddGratitude={(entry) =>
              setState((prev) => ({
                ...prev,
                gratitude: [entry, ...prev.gratitude],
                pet: awardPoints(prev, 6),
              }))
            }
            onDeleteGratitude={(id) =>
              setState((prev) => ({
                ...prev,
                gratitude: prev.gratitude.filter((g) => g.id !== id),
              }))
            }
            onAddWorry={(item) =>
              setState((prev) => ({
                ...prev,
                worryItems: [item, ...prev.worryItems],
                pet: awardPoints(prev, 5),
              }))
            }
            onUpdateWorry={(id, patch) =>
              setState((prev) => ({
                ...prev,
                worryItems: prev.worryItems.map((w) => (w.id === id ? {...w, ...patch} : w)),
              }))
            }
            onToggleWorryResolved={(id) =>
              setState((prev) => ({
                ...prev,
                worryItems: prev.worryItems.map((w) =>
                  w.id === id ? {...w, resolved: !w.resolved} : w,
                ),
              }))
            }
            onDeleteWorry={(id) =>
              setState((prev) => ({
                ...prev,
                worryItems: prev.worryItems.filter((w) => w.id !== id),
              }))
            }
            onClearResolvedWorries={() =>
              setState((prev) => ({
                ...prev,
                worryItems: prev.worryItems.filter((w) => !w.resolved),
              }))
            }
            onChangeWorryTime={(worryTime) => handleUpdateSettings({worryTime})}
            onToggleSkill={(skillId) =>
              setState((prev) => {
                const exists = prev.completedSkillIds.includes(skillId);
                return {
                  ...prev,
                  completedSkillIds: exists
                    ? prev.completedSkillIds.filter((s) => s !== skillId)
                    : [...prev.completedSkillIds, skillId],
                  pet: exists ? prev.pet : awardPoints(prev, 12),
                };
              })
            }
            onToggleGriefStep={(step) =>
              setState((prev) => {
                const exists = prev.griefStepsDone.includes(step);
                return {
                  ...prev,
                  griefStepsDone: exists
                    ? prev.griefStepsDone.filter((s) => s !== step)
                    : [...prev.griefStepsDone, step],
                  pet: exists ? prev.pet : awardPoints(prev, 8),
                };
              })
            }
            onAddLetter={(letter) =>
              setState((prev) => ({
                ...prev,
                futureLetters: [letter, ...prev.futureLetters],
                pet: awardPoints(prev, 10),
              }))
            }
            onOpenLetter={(id) =>
              setState((prev) => ({
                ...prev,
                futureLetters: prev.futureLetters.map((l) =>
                  l.id === id ? {...l, openedAt: new Date().toISOString()} : l,
                ),
              }))
            }
            onDeleteLetter={(id) =>
              setState((prev) => ({
                ...prev,
                futureLetters: prev.futureLetters.filter((l) => l.id !== id),
              }))
            }
            onAddCbt={(entry) =>
              setState((prev) => ({
                ...prev,
                cbt: [entry, ...prev.cbt],
                pet: awardPoints(prev, 10),
              }))
            }
            onUpdateCbt={(id, patch) =>
              setState((prev) => ({
                ...prev,
                cbt: prev.cbt.map((item) => (item.id === id ? {...item, ...patch} : item)),
              }))
            }
            onDeleteCbt={(id) =>
              setState((prev) => ({
                ...prev,
                cbt: prev.cbt.filter((item) => item.id !== id),
              }))
            }
            onAddScreening={(record) =>
              setState((prev) => ({
                ...prev,
                screenings: [record, ...prev.screenings],
                pet: awardPoints(prev, 8),
              }))
            }
            onAddDiscovery={(res) =>
              setState((prev) => ({
                ...prev,
                discoveryResults: [res, ...prev.discoveryResults],
                pet: awardPoints(prev, 8),
              }))
            }
            onStartPlan={handleStartPlan}
            onTogglePlanDay={handleTogglePlanDay}
            onToggleCourseDay={(courseId, day) =>
              setState((prev) => {
                const cur = prev.courseProgress[courseId] || [];
                const next = cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day];
                return {
                  ...prev,
                  courseProgress: {...prev.courseProgress, [courseId]: next},
                  pet: cur.includes(day) ? prev.pet : awardPoints(prev, 6),
                };
              })
            }
            onAddBooking={(bkg) =>
              setState((prev) => ({...prev, bookings: [bkg, ...prev.bookings]}))
            }
            onCancelBooking={(id) =>
              setState((prev) => ({
                ...prev,
                bookings: prev.bookings.map((b) =>
                  b.id === id ? {...b, status: 'لغو شده'} : b,
                ),
              }))
            }
            onUpdateSettings={handleUpdateSettings}
            onUpdateFamilyMood={(memberId, mood) =>
              setState((prev) => ({
                ...prev,
                familyMembers: prev.familyMembers.map((m) =>
                  m.id === memberId ? {...m, mood, updatedAt: new Date().toISOString()} : m,
                ),
              }))
            }
            onPreviewGratitudeReminder={() => setGratitudeBannerMode('preview')}
            onJump={handleJump}
          />
        )}

        {activeTab === 'culture' && state.settings.modules.culture && (
          <CultureView
            state={state}
            initialSubTab={subTarget.tab === 'culture' ? subTarget.sub : undefined}
            onToggleFavAffirmation={(id) =>
              setState((prev) => {
                const exists = prev.favoriteAffirmationIds.includes(id);
                return {
                  ...prev,
                  favoriteAffirmationIds: exists
                    ? prev.favoriteAffirmationIds.filter((x) => x !== id)
                    : [...prev.favoriteAffirmationIds, id],
                };
              })
            }
            onAddCustomAffirmation={(item) =>
              setState((prev) => ({
                ...prev,
                customAffirmations: [item, ...prev.customAffirmations],
              }))
            }
            onUpdateCustomAffirmation={(id, patch) =>
              setState((prev) => ({
                ...prev,
                customAffirmations: prev.customAffirmations.map((a) =>
                  a.id === id ? {...a, ...patch} : a,
                ),
              }))
            }
            onDeleteCustomAffirmation={(id) =>
              setState((prev) => ({
                ...prev,
                customAffirmations: prev.customAffirmations.filter((a) => a.id !== id),
                favoriteAffirmationIds: prev.favoriteAffirmationIds.filter((x) => x !== id),
              }))
            }
            onToggleSavedTip={(id) =>
              setState((prev) => {
                const exists = prev.savedTipIds.includes(id);
                return {
                  ...prev,
                  savedTipIds: exists
                    ? prev.savedTipIds.filter((x) => x !== id)
                    : [...prev.savedTipIds, id],
                };
              })
            }
            onAddEstekhareh={(entry) =>
              setState((prev) => ({
                ...prev,
                estekharehHistory: [entry, ...prev.estekharehHistory],
              }))
            }
            onUpdateEstekhareh={(id, patch) =>
              setState((prev) => ({
                ...prev,
                estekharehHistory: prev.estekharehHistory.map((e) =>
                  e.id === id ? {...e, ...patch, updatedAt: new Date().toISOString()} : e,
                ),
              }))
            }
            onDeleteEstekhareh={(id) =>
              setState((prev) => ({
                ...prev,
                estekharehHistory: prev.estekharehHistory.filter((e) => e.id !== id),
              }))
            }
            onClearEstekharehHistory={() =>
              setState((prev) => ({
                ...prev,
                estekharehHistory: [],
              }))
            }
            onAddHafezHistory={(entry) =>
              setState((prev) => ({
                ...prev,
                hafezHistory: [entry, ...(prev.hafezHistory || [])],
              }))
            }
            onUpdateHafezHistory={(id, patch) =>
              setState((prev) => ({
                ...prev,
                hafezHistory: (prev.hafezHistory || []).map((h) =>
                  h.id === id ? {...h, ...patch, updatedAt: new Date().toISOString()} : h,
                ),
              }))
            }
            onDeleteHafezHistory={(id) =>
              setState((prev) => ({
                ...prev,
                hafezHistory: (prev.hafezHistory || []).filter((h) => h.id !== id),
              }))
            }
            onClearHafezHistory={() =>
              setState((prev) => ({
                ...prev,
                hafezHistory: [],
              }))
            }
            onJump={handleJump}
          />
        )}

        {activeTab === 'manage' && (
          <ManageView
            state={state}
            initialSubTab={subTarget.tab === 'manage' ? subTarget.sub : undefined}
            onUpdateSettings={handleUpdateSettings}
            onToggleModule={handleToggleModule}
            onAddFamilyMember={(name, role) =>
              setState((prev) => ({
                ...prev,
                familyMembers: [
                  ...prev.familyMembers,
                  {id: createId('fam'), name, role, mood: 'calm', updatedAt: new Date().toISOString()},
                ],
              }))
            }
            onDeleteFamilyMember={(id) =>
              setState((prev) => ({
                ...prev,
                familyMembers: prev.familyMembers.filter((m) => m.id !== id),
              }))
            }
            onDeleteCopingCard={(id) =>
              setState((prev) => ({
                ...prev,
                customCopingCards: prev.customCopingCards.filter((c) => c.id !== id),
              }))
            }
            onDeleteCustomAffirmation={(id) =>
              setState((prev) => ({
                ...prev,
                customAffirmations: prev.customAffirmations.filter((a) => a.id !== id),
              }))
            }
            onCancelBooking={(id) =>
              setState((prev) => ({
                ...prev,
                bookings: prev.bookings.map((b) =>
                  b.id === id ? {...b, status: 'لغو شده'} : b,
                ),
              }))
            }
            onUpdateBookingStatus={(id, status, paymentStatus) =>
              setState((prev) => ({
                ...prev,
                bookings: prev.bookings.map((b) =>
                  b.id === id
                    ? {
                        ...b,
                        status,
                        ...(paymentStatus ? {paymentStatus} : {}),
                      }
                    : b,
                ),
              }))
            }
            onClearSection={handleClearSection}
            onImportState={(imported) =>
              setState({
                ...DEFAULT_APP_STATE,
                ...imported,
                settings: {
                  ...DEFAULT_APP_STATE.settings,
                  ...imported.settings,
                  modules: {
                    ...DEFAULT_APP_STATE.settings.modules,
                    ...imported.settings?.modules,
                  },
                  profile: {
                    ...DEFAULT_USER_PROFILE,
                    ...imported.settings?.profile,
                  },
                  reminderPrefs: {
                    ...DEFAULT_REMINDER_PREFS,
                    ...(imported.settings?.reminderPrefs || {}),
                    activeDays: Array.isArray(imported.settings?.reminderPrefs?.activeDays)
                      ? imported.settings!.reminderPrefs!.activeDays
                      : DEFAULT_REMINDER_PREFS.activeDays,
                    customReminders: Array.isArray(
                      imported.settings?.reminderPrefs?.customReminders,
                    )
                      ? imported.settings!.reminderPrefs!.customReminders
                      : [],
                  },
                },
              })
            }
            onLockNow={() => setLocked(true)}
            onPreviewGratitudeReminder={() => setGratitudeBannerMode('preview')}
            onPreviewCalmNotification={(kind, customLabel) => {
              const prefs = {
                ...DEFAULT_REMINDER_PREFS,
                ...(state.settings.reminderPrefs || {}),
              };
              const copy = getGentleNotificationCopy(kind, prefs.gentleTone, customLabel);
              setCalmBanner({kind, title: copy.title, body: copy.body, isPreview: true});
            }}
            onToggleAnnouncementRead={(id) =>
              setState((prev) => {
                const cur = prev.readAnnouncementIds || [];
                const exists = cur.includes(id);
                return {
                  ...prev,
                  readAnnouncementIds: exists ? cur.filter((x) => x !== id) : [...cur, id],
                };
              })
            }
            onJump={handleJump}
            syncStatus={vaultSyncStatus}
            onSyncStatusChange={setVaultSyncStatus}
          />
        )}
      </AppShell>

      <CalmingReminderBanner
        visible={calmBanner !== null}
        kind={calmBanner?.kind || 'breath'}
        title={calmBanner?.title || ''}
        body={calmBanner?.body || ''}
        snoozeMinutes={state.settings.reminderPrefs?.snoozeMinutes || 15}
        isPreview={calmBanner?.isPreview}
        onDismiss={() => setCalmBanner(null)}
        onSnooze={() => {
          if (!calmBanner) return;
          const mins = state.settings.reminderPrefs?.snoozeMinutes || 15;
          calmSnoozeRef.current = {
            until: Date.now() + mins * 60_000,
            kind: calmBanner.kind,
            title: calmBanner.title,
            body: calmBanner.body,
          };
          setCalmBanner(null);
        }}
        onOpenTarget={() => {
          const kind = calmBanner?.kind;
          setCalmBanner(null);
          if (kind === 'breath') handleJump('calm', 'breath');
          else if (kind === 'sleep') handleJump('calm', 'stories');
          else if (kind === 'gratitude') handleJump('growth', 'journal');
          else handleJump('today');
        }}
      />

      <MiniSoundBar
        volumes={soundVolumes}
        masterVolume={soundMasterVolume}
        paused={soundPaused}
        muted={soundMuted}
        audioStatus={audioStatus}
        sleepMinutesLeft={sleepMinutesLeft}
        onTogglePlayPause={handleToggleSoundPlayPause}
        onMasterVolumeChange={handleMasterVolumeChange}
        onToggleMute={handleToggleMute}
        onUnlockAudio={handleUnlockAudio}
        onStopAll={handleStopAllSounds}
        onOpenMixer={() => handleJump('calm', 'sound')}
      />

      <SosCalmModal
        open={sosOpen}
        initialView={sosView}
        chimeEnabled={state.settings.breathChime}
        onClose={() => setSosOpen(false)}
        onCompleteSession={handleCompleteBreath}
      />

      <GlobalVoiceAssistant />
    </>
  );
}
