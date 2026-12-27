export interface EitaaWebAppUser {
  id: number;
  first_name: string;
  last_name?: string;
  language_code?: string;
  allows_write_to_pm?: boolean;
  phone_number?: string;
}

export interface EitaaWebAppInitData {
  query_id?: string;
  user?: EitaaWebAppUser;
  chat_type?: 'private' | 'group' | 'channelOrSupergroup' | string;
  chat_instance?: string;
  start_param?: string;
  auth_date?: number;
  device_id?: string;
  hash?: string;
}

export interface EitaaThemeParams {
  bg_color?: string;
  text_color?: string;
  hint_color?: string;
  link_color?: string;
  button_color?: string;
  button_text_color?: string;
  secondary_bg_color?: string;
  header_bg_color?: string;
  accent_text_color?: string;
  section_bg_color?: string;
  section_header_text_color?: string;
  section_separator_color?: string;
  subtitle_text_color?: string;
  destructive_text_color?: string;
  bottom_bar_bg_color?: string;
}

export interface EitaaSafeAreaInset {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface EitaaPopupButton {
  id?: string;
  type?: 'default' | 'ok' | 'close' | 'cancel' | 'destructive';
  text?: string;
}

export interface EitaaPopupParams {
  title?: string;
  message: string;
  buttons?: EitaaPopupButton[];
}

export interface EitaaBottomButtonParams {
  text?: string;
  color?: string;
  text_color?: string;
  is_active?: boolean;
  is_visible?: boolean;
  has_shine_effect?: boolean;
  position?: 'left' | 'right' | 'top' | 'bottom';
}

export interface EitaaBottomButton {
  text: string;
  color: string;
  textColor: string;
  isVisible: boolean;
  isActive: boolean;
  isProgressVisible: boolean;
  hasShineEffect?: boolean;
  position?: string;
  setText(text: string): EitaaBottomButton;
  onClick(cb: () => void): EitaaBottomButton;
  offClick(cb: () => void): EitaaBottomButton;
  show(): EitaaBottomButton;
  hide(): EitaaBottomButton;
  enable(): EitaaBottomButton;
  disable(): EitaaBottomButton;
  showProgress(leaveActive?: boolean): EitaaBottomButton;
  hideProgress(): EitaaBottomButton;
  setParams(params: EitaaBottomButtonParams): EitaaBottomButton;
}

export interface EitaaBackButton {
  isVisible: boolean;
  onClick(cb: () => void): EitaaBackButton;
  offClick(cb: () => void): EitaaBackButton;
  show(): EitaaBackButton;
  hide(): EitaaBackButton;
}

export interface EitaaSettingsButton {
  isVisible: boolean;
  onClick(cb: () => void): EitaaSettingsButton;
  offClick(cb: () => void): EitaaSettingsButton;
  show(): EitaaSettingsButton;
  hide(): EitaaSettingsButton;
}

export interface EitaaHapticFeedback {
  impactOccurred(style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): EitaaHapticFeedback;
  notificationOccurred(type: 'error' | 'success' | 'warning'): EitaaHapticFeedback;
  selectionChanged(): EitaaHapticFeedback;
}

export interface EitaaAccelerometer {
  isStarted: boolean;
  x: number;
  y: number;
  z: number;
  start(params?: {refresh_rate?: number}, callback?: (ok: boolean) => void): void;
  stop(callback?: (ok: boolean) => void): void;
}

export interface EitaaDeviceOrientation {
  isStarted: boolean;
  absolute: boolean;
  alpha: number;
  beta: number;
  gamma: number;
  start(
    params?: {refresh_rate?: number; need_absolute?: boolean},
    callback?: (ok: boolean) => void,
  ): void;
  stop(callback?: (ok: boolean) => void): void;
}

export interface EitaaGyroscope {
  isStarted: boolean;
  x: number;
  y: number;
  z: number;
  start(params?: {refresh_rate?: number}, callback?: (ok: boolean) => void): void;
  stop(callback?: (ok: boolean) => void): void;
}

export interface EitaaBiometricManager {
  isInited: boolean;
  isBiometricAvailable: boolean;
  isAccessRequested: boolean;
  isAccessGranted: boolean;
  isBiometricTokenSaved: boolean;
  deviceId: string;
  init(callback?: () => void): EitaaBiometricManager;
  requestAccess(
    params?: {reason?: string},
    callback?: (granted: boolean) => void,
  ): EitaaBiometricManager;
  authenticate(
    params?: {reason?: string},
    callback?: (ok: boolean, token?: string) => void,
  ): EitaaBiometricManager;
  updateBiometricToken(token: string, callback?: (ok: boolean) => void): EitaaBiometricManager;
  openSettings(): EitaaBiometricManager;
}

export interface EitaaWebApp {
  initData: string;
  initDataUnsafe: EitaaWebAppInitData;
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: EitaaThemeParams;
  isExpanded: boolean;
  isActive?: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  headerColor: string;
  backgroundColor: string;
  bottomBarColor?: string;
  isClosingConfirmationEnabled: boolean;
  isVerticalSwipesEnabled: boolean;
  isOrientationLocked?: boolean;
  isWindowSecureEnabled?: boolean;
  isSpeakerOn?: boolean;
  isFullscreen?: boolean;
  safeAreaInset?: EitaaSafeAreaInset;
  contentSafeAreaInset?: EitaaSafeAreaInset;
  BackButton: EitaaBackButton;
  MainButton: EitaaBottomButton;
  SecondaryButton?: EitaaBottomButton;
  SettingsButton?: EitaaSettingsButton;
  HapticFeedback?: EitaaHapticFeedback;
  Accelerometer?: EitaaAccelerometer;
  DeviceOrientation?: EitaaDeviceOrientation;
  Gyroscope?: EitaaGyroscope;
  BiometricManager?: EitaaBiometricManager;
  isVersionAtLeast(version: string): boolean;
  setHeaderColor(color: string): void;
  setBackgroundColor(color: string): void;
  setBottomBarColor?(color: string): void;
  enableClosingConfirmation(): void;
  disableClosingConfirmation(): void;
  enableVerticalSwipes?(): void;
  disableVerticalSwipes?(): void;
  onEvent(eventType: string, handler: (payload?: unknown) => void): void;
  offEvent(eventType: string, handler: (payload?: unknown) => void): void;
  sendData?(data: string): void;
  openLink(url: string, options?: {try_instant_view?: boolean; try_browser?: boolean}): void;
  openEitaaLink(url: string): void;
  showPopup(params: EitaaPopupParams, callback?: (buttonId?: string) => void): void;
  showAlert(message: string, callback?: () => void): void;
  showConfirm(message: string, callback?: (confirmed: boolean) => void): void;
  showScanQrPopup?(params: {text?: string}, callback?: (text: string) => boolean | void): void;
  closeScanQrPopup?(): void;
  readTextFromClipboard?(callback?: (text: string) => void): void;
  requestWriteAccess?(callback?: (granted: boolean) => void): void;
  requestContact?(callback?: (shared: boolean, contactData?: string) => void): void;
  ready(): void;
  expand(): void;
  close(): void;
  addToHomeScreen?(): void;
  checkHomeScreenStatus?(callback?: (status: string) => void): void;
  lockOrientation?(): void;
  unlockOrientation?(): void;
  requestFullscreen?(): void;
  exitFullscreen?(): void;
  downloadFile?(
    params: {url: string; file_name: string},
    callback?: (accepted: boolean) => void,
  ): void;
  enableWindowSecure?(): void;
  disableWindowSecure?(): void;
  requestToggleSpeaker?(): void;
}

declare global {
  interface Window {
    Eitaa?: {
      WebApp?: EitaaWebApp;
    };
  }
}

export interface EitaaEventLogItem {
  id: string;
  event: string;
  detail: string;
  at: string;
}

export interface EitaaVerifiedIdentity {
  verified: boolean;
  configured: boolean;
  expired?: boolean;
  authDate?: number | null;
  userId?: number | null;
  firstName?: string;
  lastName?: string;
  languageCode?: string;
  allowsWriteToPm?: boolean;
  chatType?: string;
  startParam?: string;
  reason?: string;
}

/**
 * Complete registry of official Eitaa Mini App SDK events per developer.eitaa.com/docs/Develop/JsSDK/events
 */
export const EITAA_ALL_EVENTS = [
  'themeChanged',
  'viewportChanged',
  'safeAreaChanged',
  'contentSafeAreaChanged',
  'activated',
  'deactivated',
  'mainButtonClicked',
  'secondaryButtonClicked',
  'backButtonClicked',
  'settingsButtonClicked',
  'popupClosed',
  'qrTextReceived',
  'clipboardTextReceived',
  'writeAccessRequested',
  'contactRequested',
  'fullscreenChanged',
  'fullscreenFailed',
  'homeScreenAdded',
  'homeScreenChecked',
  'accelerometerStarted',
  'accelerometerStopped',
  'accelerometerFailed',
  'deviceOrientationStarted',
  'deviceOrientationStopped',
  'deviceOrientationFailed',
  'gyroscopeStarted',
  'gyroscopeStopped',
  'gyroscopeFailed',
  'biometricManagerUpdated',
  'biometricAuthRequested',
  'biometricTokenUpdated',
  'fileDownloadRequested',
] as const;

const EVENT_LOG_KEY = 'aramesh_eitaa_events_v1';

export function getEitaaWebApp(): EitaaWebApp | null {
  if (typeof window === 'undefined') return null;
  return window.Eitaa?.WebApp ?? null;
}

export function isInsideEitaa(): boolean {
  const wa = getEitaaWebApp();
  if (!wa) return false;
  return Boolean(wa.initData || (wa.platform && wa.platform !== 'unknown'));
}

export function getStartParam(): string {
  const wa = getEitaaWebApp();
  if (wa?.initDataUnsafe?.start_param) {
    return String(wa.initDataUnsafe.start_param);
  }
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return params.get('tgWebAppStartParam') || params.get('startapp') || '';
}

export interface EitaaUserProfile {
  inEitaa: boolean;
  id: number | null;
  firstName: string;
  lastName: string;
  fullName: string;
  phoneNumber: string;
  allowsWriteToPm: boolean;
}

const FA_AR_DIGITS: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function normalizeIranMobile(raw?: string | null): string {
  if (!raw) return '';
  const digits = String(raw)
    .replace(/[۰-۹٠-٩]/g, (d) => FA_AR_DIGITS[d] || d)
    .replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0098') && digits.length === 14) return `0${digits.slice(4)}`;
  if (digits.startsWith('98') && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.startsWith('9') && digits.length === 10) return `0${digits}`;
  return digits.slice(0, 11);
}

export function extractEitaaUserProfile(): EitaaUserProfile {
  const wa = getEitaaWebApp();
  const inEitaa = isInsideEitaa();
  const user = wa?.initDataUnsafe?.user;
  if (!user) {
    return {
      inEitaa,
      id: null,
      firstName: '',
      lastName: '',
      fullName: '',
      phoneNumber: '',
      allowsWriteToPm: false,
    };
  }
  const firstName = (user.first_name || '').trim();
  const lastName = (user.last_name || '').trim();
  const fullName = [firstName, lastName].filter(Boolean).join(' ');
  const phoneNumber = normalizeIranMobile(user.phone_number);
  return {
    inEitaa,
    id: typeof user.id === 'number' && Number.isFinite(user.id) ? user.id : null,
    firstName,
    lastName,
    fullName,
    phoneNumber,
    allowsWriteToPm: Boolean(user.allows_write_to_pm),
  };
}

function parseEitaaContactPayload(contactData?: string): {phone: string; fullName: string} {
  if (!contactData || typeof contactData !== 'string') {
    return {phone: '', fullName: ''};
  }
  const trimmed = contactData.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as {
        phone_number?: string;
        first_name?: string;
        last_name?: string;
        contact?: {phone_number?: string; first_name?: string; last_name?: string};
        responseUnsafe?: {
          contact?: {phone_number?: string; first_name?: string; last_name?: string};
        };
      };
      const c = parsed.responseUnsafe?.contact || parsed.contact || parsed;
      const phone = normalizeIranMobile(c.phone_number);
      const fullName = [c.first_name, c.last_name].filter(Boolean).join(' ').trim();
      return {phone, fullName};
    } catch {
      // fall through
    }
  }
  if (trimmed.includes('=')) {
    try {
      const params = new URLSearchParams(trimmed);
      const rawContact = params.get('contact');
      if (rawContact) return parseEitaaContactPayload(rawContact);
      const phone = normalizeIranMobile(params.get('phone_number') || params.get('phone'));
      const fullName = [params.get('first_name'), params.get('last_name')]
        .filter(Boolean)
        .join(' ')
        .trim();
      if (phone || fullName) return {phone, fullName};
    } catch {
      // fall through
    }
  }
  return {phone: normalizeIranMobile(trimmed), fullName: ''};
}

export function requestEitaaContactPhone(
  onResult: (result: {shared: boolean; phone: string; fullName: string; supported: boolean}) => void,
): void {
  const wa = getEitaaWebApp();
  if (!wa || typeof wa.requestContact !== 'function' || !isInsideEitaa()) {
    onResult({shared: false, phone: '', fullName: '', supported: false});
    return;
  }
  try {
    wa.requestContact((shared, contactData) => {
      if (!shared) {
        onResult({shared: false, phone: '', fullName: '', supported: true});
        return;
      }
      const parsed = parseEitaaContactPayload(contactData);
      logEitaaEvent('requestContact', parsed.phone ? 'phone_shared' : 'shared_no_phone');
      onResult({shared: true, phone: parsed.phone, fullName: parsed.fullName, supported: true});
    });
  } catch {
    onResult({shared: false, phone: '', fullName: '', supported: false});
  }
}

export function safeUrl(url: string): string | null {
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function logEitaaEvent(event: string, detail = ''): EitaaEventLogItem[] {
  const item: EitaaEventLogItem = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    event,
    detail: detail.slice(0, 120),
    at: new Date().toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
  const current = readEitaaEventLog();
  const next = [item, ...current].slice(0, 30);
  try {
    sessionStorage.setItem(EVENT_LOG_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function readEitaaEventLog(): EitaaEventLogItem[] {
  try {
    const raw = sessionStorage.getItem(EVENT_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function clearEitaaEventLog(): void {
  try {
    sessionStorage.removeItem(EVENT_LOG_KEY);
  } catch {
    // ignore
  }
}

export function triggerHaptic(
  kind:
    | 'light'
    | 'medium'
    | 'heavy'
    | 'soft'
    | 'rigid'
    | 'success'
    | 'warning'
    | 'error'
    | 'select',
): void {
  const wa = getEitaaWebApp();
  const hf = wa?.HapticFeedback;
  if (hf) {
    try {
      if (kind === 'select') hf.selectionChanged();
      else if (kind === 'success' || kind === 'warning' || kind === 'error')
        hf.notificationOccurred(kind);
      else hf.impactOccurred(kind);
      return;
    } catch {
      // fall through to browser vibration fallback
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    const pattern: Record<typeof kind, number | number[]> = {
      light: 12,
      soft: 10,
      select: 8,
      medium: 22,
      rigid: 18,
      heavy: 34,
      success: [15, 40, 18],
      warning: [22, 40, 22],
      error: [35, 35, 35],
    };
    try {
      navigator.vibrate(pattern[kind]);
    } catch {
      // ignore blocked vibration
    }
  }
}

export function applyEitaaSafeAreaCssVars(wa?: EitaaWebApp | null): void {
  if (typeof document === 'undefined') return;
  const app = wa ?? getEitaaWebApp();
  const root = document.documentElement;
  const safe = app?.safeAreaInset;
  const contentSafe = app?.contentSafeAreaInset;

  if (safe) {
    root.style.setProperty('--eitaa-safe-top', `${Math.max(0, safe.top || 0)}px`);
    root.style.setProperty('--eitaa-safe-bottom', `${Math.max(0, safe.bottom || 0)}px`);
    root.style.setProperty('--eitaa-safe-left', `${Math.max(0, safe.left || 0)}px`);
    root.style.setProperty('--eitaa-safe-right', `${Math.max(0, safe.right || 0)}px`);
  }
  if (contentSafe) {
    root.style.setProperty('--eitaa-content-safe-top', `${Math.max(0, contentSafe.top || 0)}px`);
    root.style.setProperty(
      '--eitaa-content-safe-bottom',
      `${Math.max(0, contentSafe.bottom || 0)}px`,
    );
    root.style.setProperty('--eitaa-content-safe-left', `${Math.max(0, contentSafe.left || 0)}px`);
    root.style.setProperty(
      '--eitaa-content-safe-right',
      `${Math.max(0, contentSafe.right || 0)}px`,
    );
  }
  if (app?.viewportStableHeight) {
    root.style.setProperty('--eitaa-viewport-stable-height', `${app.viewportStableHeight}px`);
  }
  if (app?.viewportHeight) {
    root.style.setProperty('--eitaa-viewport-height', `${app.viewportHeight}px`);
  }
}

const VALID_HEX_COLOR_RE = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/**
 * Maps official Eitaa themeParams to CSS custom properties safely (hex-validated).
 */
export function applyEitaaThemeCssVars(wa?: EitaaWebApp | null): void {
  if (typeof document === 'undefined') return;
  const app = wa ?? getEitaaWebApp();
  const params = app?.themeParams;
  if (!params) return;
  const root = document.documentElement;
  const map: Array<[keyof EitaaThemeParams, string]> = [
    ['bg_color', '--eitaa-theme-bg'],
    ['text_color', '--eitaa-theme-text'],
    ['hint_color', '--eitaa-theme-hint'],
    ['link_color', '--eitaa-theme-link'],
    ['button_color', '--eitaa-theme-button'],
    ['button_text_color', '--eitaa-theme-button-text'],
    ['secondary_bg_color', '--eitaa-theme-secondary-bg'],
    ['header_bg_color', '--eitaa-theme-header-bg'],
    ['accent_text_color', '--eitaa-theme-accent-text'],
    ['section_bg_color', '--eitaa-theme-section-bg'],
    ['section_header_text_color', '--eitaa-theme-section-header'],
    ['section_separator_color', '--eitaa-theme-section-separator'],
    ['subtitle_text_color', '--eitaa-theme-subtitle'],
    ['destructive_text_color', '--eitaa-theme-destructive'],
    ['bottom_bar_bg_color', '--eitaa-theme-bottom-bar'],
  ];
  for (const [paramKey, cssVar] of map) {
    const val = params[paramKey];
    if (typeof val === 'string' && VALID_HEX_COLOR_RE.test(val.trim())) {
      root.style.setProperty(cssVar, val.trim());
    }
  }
}

export function syncEitaaChromeColors(
  isDark: boolean,
  overrides?: {header?: string; bg?: string; bottomBar?: string},
): void {
  const wa = getEitaaWebApp();
  if (!wa) return;
  const bg = overrides?.bg || (isDark ? '#101716' : '#FAF6F0');
  const header = overrides?.header || bg;
  const bar = overrides?.bottomBar || (isDark ? '#141F1C' : '#FFFDF9');
  try {
    wa.setHeaderColor(header);
    wa.setBackgroundColor(bg);
    wa.setBottomBarColor?.(bar);
  } catch {
    // older versions may not support hex colors
  }
}

export function setEitaaWindowSecure(enabled: boolean): void {
  const wa = getEitaaWebApp();
  if (!wa || !isInsideEitaa()) return;
  try {
    if (enabled && !wa.isWindowSecureEnabled) {
      wa.enableWindowSecure?.();
      logEitaaEvent('windowSecure', 'auto_enabled');
    } else if (!enabled && wa.isWindowSecureEnabled) {
      wa.disableWindowSecure?.();
      logEitaaEvent('windowSecure', 'auto_disabled');
    }
  } catch {
    // ignore unsupported platform
  }
}

export function setEitaaClosingConfirmation(enabled: boolean): void {
  const wa = getEitaaWebApp();
  if (!wa || !isInsideEitaa()) return;
  try {
    if (enabled && !wa.isClosingConfirmationEnabled) {
      wa.enableClosingConfirmation();
      logEitaaEvent('closingConfirmation', 'enabled');
    } else if (!enabled && wa.isClosingConfirmationEnabled) {
      wa.disableClosingConfirmation();
      logEitaaEvent('closingConfirmation', 'disabled');
    }
  } catch {
    // ignore
  }
}

export function setEitaaVerticalSwipes(enabled: boolean): void {
  const wa = getEitaaWebApp();
  if (!wa || !isInsideEitaa()) return;
  try {
    if (enabled && wa.isVerticalSwipesEnabled === false) {
      wa.enableVerticalSwipes?.();
      logEitaaEvent('verticalSwipes', 'enabled');
    } else if (!enabled && wa.isVerticalSwipesEnabled !== false) {
      wa.disableVerticalSwipes?.();
      logEitaaEvent('verticalSwipes', 'disabled');
    }
  } catch {
    // ignore
  }
}

export function toggleEitaaFullscreen(): boolean {
  const wa = getEitaaWebApp();
  if (!wa || !isInsideEitaa()) return false;
  try {
    if (wa.isFullscreen) {
      wa.exitFullscreen?.();
      logEitaaEvent('fullscreen', 'exit');
      return false;
    }
    wa.requestFullscreen?.();
    logEitaaEvent('fullscreen', 'request');
    return true;
  } catch {
    return false;
  }
}

export function toggleEitaaOrientationLock(): boolean {
  const wa = getEitaaWebApp();
  if (!wa || !isInsideEitaa()) return false;
  try {
    if (wa.isOrientationLocked) {
      wa.unlockOrientation?.();
      logEitaaEvent('orientation', 'unlock');
      return false;
    }
    wa.lockOrientation?.();
    logEitaaEvent('orientation', 'lock');
    return true;
  } catch {
    return false;
  }
}

export function toggleEitaaSpeakerMode(): boolean {
  const wa = getEitaaWebApp();
  if (!wa || !isInsideEitaa() || typeof wa.requestToggleSpeaker !== 'function') return false;
  try {
    wa.requestToggleSpeaker();
    logEitaaEvent('speaker', 'toggled');
    triggerHaptic('light');
    return true;
  } catch {
    return false;
  }
}

/**
 * Send structured JSON or short text back to Eitaa Mini App host per SendData docs (max 4096 bytes).
 */
export function sendEitaaWebAppData(
  payload: string | Record<string, unknown>,
): {sent: boolean; reason?: string; bytes: number} {
  const raw = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const bytes = new TextEncoder().encode(raw).length;
  if (!raw.trim()) {
    return {sent: false, reason: 'empty', bytes: 0};
  }
  if (bytes > 4096) {
    return {sent: false, reason: 'too_large', bytes};
  }
  const wa = getEitaaWebApp();
  if (wa && typeof wa.sendData === 'function' && isInsideEitaa()) {
    try {
      wa.sendData(raw);
      logEitaaEvent('sendData', `${bytes}B`);
      triggerHaptic('success');
      return {sent: true, bytes};
    } catch {
      return {sent: false, reason: 'sdk_error', bytes};
    }
  }
  return {sent: false, reason: 'not_in_eitaa', bytes};
}

/**
 * Read clipboard text via Eitaa SDK when available, falling back to Clipboard API.
 */
export function readEitaaClipboard(onResult: (text: string, source: 'eitaa' | 'web' | 'none') => void): void {
  const wa = getEitaaWebApp();
  if (wa && typeof wa.readTextFromClipboard === 'function' && isInsideEitaa()) {
    try {
      wa.readTextFromClipboard((text) => {
        const clean = String(text || '');
        logEitaaEvent('readTextFromClipboard', `${clean.length}ch`);
        onResult(clean, 'eitaa');
      });
      return;
    } catch {
      // fall through
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
    navigator.clipboard
      .readText()
      .then((text) => onResult(text || '', 'web'))
      .catch(() => onResult('', 'none'));
    return;
  }
  onResult('', 'none');
}

export function openExternalLink(
  rawUrl: string,
  options?: {try_instant_view?: boolean; try_browser?: boolean},
): boolean {
  const url = safeUrl(rawUrl);
  if (!url) return false;
  const wa = getEitaaWebApp();
  if (wa && typeof wa.openLink === 'function') {
    try {
      wa.openLink(url, options);
      logEitaaEvent('openLink', url);
      return true;
    } catch {
      // fallback below
    }
  }
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  logEitaaEvent('openLink(web)', url);
  return true;
}

export function openEitaaDeepLink(rawUrl: string): boolean {
  const url = safeUrl(rawUrl);
  if (!url) return false;
  const wa = getEitaaWebApp();
  if (
    wa &&
    typeof wa.openEitaaLink === 'function' &&
    /^https?:\/\/(www\.)?eitaa\.com\//i.test(url)
  ) {
    try {
      wa.openEitaaLink(url);
      logEitaaEvent('openEitaaLink', url);
      return true;
    } catch {
      // fallback
    }
  }
  return openExternalLink(url);
}

export function shareInEitaa(text: string, url?: string): boolean {
  const cleanText = text.trim();
  const cleanUrl = url ? safeUrl(url) : null;
  if (!cleanText && !cleanUrl) return false;

  const shareUrl = cleanUrl
    ? `https://eitaa.com/share/url?url=${encodeURIComponent(cleanUrl)}&text=${encodeURIComponent(cleanText)}`
    : `https://eitaa.com/share/url?url=${encodeURIComponent(cleanText)}`;

  const wa = getEitaaWebApp();
  if (wa && typeof wa.openEitaaLink === 'function') {
    try {
      wa.openEitaaLink(shareUrl);
      logEitaaEvent('shareText', cleanText.slice(0, 60));
      triggerHaptic('success');
      return true;
    } catch {
      // fall through
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    navigator
      .share({text: cleanText, ...(cleanUrl ? {url: cleanUrl} : {})})
      .catch(() => {});
    logEitaaEvent('shareText(native)', cleanText.slice(0, 60));
    return true;
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard
      .writeText(cleanUrl ? `${cleanText}\n${cleanUrl}` : cleanText)
      .catch(() => {});
  }
  logEitaaEvent('shareText(copied)', cleanText.slice(0, 60));
  return false;
}

export function downloadWithEitaa(url: string, fileName: string): boolean {
  const valid = safeUrl(url);
  if (!valid) return false;
  const wa = getEitaaWebApp();
  if (wa && typeof wa.downloadFile === 'function' && isInsideEitaa()) {
    try {
      wa.downloadFile({url: valid, file_name: fileName});
      logEitaaEvent('downloadFile', fileName);
      return true;
    } catch {
      // fallback
    }
  }
  const a = document.createElement('a');
  a.href = valid;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  logEitaaEvent('downloadFile(web)', fileName);
  return true;
}

export function showNativeAlert(message: string, onClose?: () => void): boolean {
  const wa = getEitaaWebApp();
  if (wa && typeof wa.showAlert === 'function' && isInsideEitaa()) {
    try {
      wa.showAlert(message, onClose);
      logEitaaEvent('showAlert', message.slice(0, 50));
      return true;
    } catch {
      // fallback false so caller displays in-app toast/modal
    }
  }
  return false;
}

export function showNativeConfirm(
  message: string,
  onResult: (confirmed: boolean) => void,
): boolean {
  const wa = getEitaaWebApp();
  if (wa && typeof wa.showConfirm === 'function' && isInsideEitaa()) {
    try {
      wa.showConfirm(message, onResult);
      logEitaaEvent('showConfirm', message.slice(0, 50));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function showNativePopup(
  params: EitaaPopupParams,
  onButton?: (id?: string) => void,
): boolean {
  const wa = getEitaaWebApp();
  if (wa && typeof wa.showPopup === 'function' && isInsideEitaa()) {
    try {
      wa.showPopup(params, onButton);
      logEitaaEvent('showPopup', params.title || params.message.slice(0, 40));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function buildEitaaFloatingButtonLink(params: {
  username: string;
  shortName?: string;
  startParam?: string;
  buttonText: string;
}): string {
  const user = params.username.replace(/[^a-zA-Z0-9_]/g, '').trim() || 'aramesh_app';
  const short = (params.shortName || '').replace(/[^a-zA-Z0-9_]/g, '').trim();
  const base = short ? `https://eitaa.com/${user}/${short}` : `https://eitaa.com/${user}`;
  const query = new URLSearchParams();
  if (params.startParam?.trim()) {
    query.set('startapp', params.startParam.trim());
  }
  if (params.buttonText.trim()) {
    query.set('btn', params.buttonText.trim());
  }
  const qs = query.toString();
  return qs ? `${base}?${qs}` : base;
}

export async function validateInitDataOnServer(initData: string): Promise<{
  ok: boolean;
  configured: boolean;
  valid: boolean;
  expired?: boolean;
  authDate?: number | null;
  userId?: number | null;
  user?: {
    id: number;
    firstName: string;
    lastName: string;
    languageCode: string;
    allowsWriteToPm: boolean;
  } | null;
  chatType?: string;
  startParam?: string;
  reason?: string;
}> {
  const res = await fetch('/api/eitaa/validate-init-data', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({initData}),
  });
  return res.json();
}

export async function verifyHashOnServer(hash: string): Promise<{
  ok: boolean;
  configured: boolean;
  valid: boolean;
  reason?: string;
}> {
  const res = await fetch('/api/eitaa/verify-hash', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({hash}),
  });
  return res.json();
}

export async function sendEitaaWelcomeMessage(payload: {
  initData: string;
  chatId: number;
  text: string;
}): Promise<{ok: boolean; configured: boolean; reason?: string}> {
  const res = await fetch('/api/eitaa/send-message', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(payload),
  });
  return res.json();
}

export function resolveStartParamTarget(
  rawParam: string,
): {tab: 'today' | 'companion' | 'calm' | 'growth' | 'culture' | 'manage'; sub?: string} | null {
  const p = rawParam.trim().toLowerCase();
  if (!p) return null;
  if (p === 'breath' || p === 'tanafos') return {tab: 'calm', sub: 'breath'};
  if (p === 'games' || p === 'bazi' || p === 'focus') return {tab: 'calm', sub: 'focus'};
  if (p === 'sound' || p === 'rain') return {tab: 'calm', sub: 'sound'};
  if (p === 'coping') return {tab: 'calm', sub: 'coping'};
  if (p === 'stories') return {tab: 'calm', sub: 'stories'};
  if (p === 'clips') return {tab: 'calm', sub: 'clips'};
  if (p === 'chat' || p === 'companion') return {tab: 'companion', sub: 'chat'};
  if (p === 'tellme') return {tab: 'companion', sub: 'tellme'};
  if (p === 'taarof') return {tab: 'companion', sub: 'taarof'};
  if (p === 'mood') return {tab: 'growth', sub: 'mood'};
  if (p === 'journal') return {tab: 'growth', sub: 'journal'};
  if (p === 'gratitude') return {tab: 'growth', sub: 'gratitude'};
  if (p === 'cbt') return {tab: 'growth', sub: 'cbt'};
  if (p === 'worry' || p === 'finance') return {tab: 'growth', sub: 'worry'};
  if (p === 'tests') return {tab: 'growth', sub: 'tests'};
  if (p === 'plans') return {tab: 'growth', sub: 'plans'};
  if (p === 'skills') return {tab: 'growth', sub: 'skills'};
  if (p === 'garden') return {tab: 'growth', sub: 'garden'};
  if (p === 'experts' || p === 'psychologists') return {tab: 'growth', sub: 'experts'};
  if (p === 'hafez') return {tab: 'culture', sub: 'hafez'};
  if (p === 'estekhareh') return {tab: 'culture', sub: 'estekhareh'};
  if (p === 'affirmations') return {tab: 'culture', sub: 'affirmations'};
  if (p === 'special' || p === 'family') return {tab: 'growth', sub: 'family'};
  if (p === 'konkoor') return {tab: 'growth', sub: 'konkoor'};
  if (p === 'messages') return {tab: 'manage', sub: 'messages'};
  if (p === 'eitaa' || p === 'settings' || p === 'manage') return {tab: 'manage', sub: 'eitaa'};
  return null;
}
