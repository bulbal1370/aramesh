import {PSYCHOLOGISTS} from '../data/content';
import {createId, toPersianDigits} from './storage';
import type {
  PsychologistPackage,
  PsychologistProfile,
  SandboxGatewayId,
  SandboxTransaction,
} from '../types';

export const ADMIN_PSYCHOLOGISTS_KEY = 'aramesh_admin_psychologists_v1';
export const SANDBOX_TRANSACTIONS_KEY = 'aramesh_sandbox_transactions_v1';
export const ADMIN_STORE_EVENT = 'aramesh_admin_store_updated';

export interface SandboxGatewayMeta {
  id: SandboxGatewayId;
  label: string;
  shortLabel: string;
  subtitle: string;
  accentHex: string;
  badgeText: string;
}

export const SANDBOX_GATEWAYS: SandboxGatewayMeta[] = [
  {
    id: 'zarinpal',
    label: 'درگاه آزمایشی زرین‌پال',
    shortLabel: 'زرین‌پال',
    subtitle: 'پرداخت‌یار تستی شاپرکی · بدون کسر وجه',
    accentHex: '#B88422',
    badgeText: 'تستی',
  },
  {
    id: 'behpardakht',
    label: 'درگاه آزمایشی به‌‌پرداخت',
    shortLabel: 'به‌‌پرداخت',
    subtitle: 'شبیه‌ساز درگاه بانکی ملت · آزمایشی',
    accentHex: '#B84237',
    badgeText: 'تستی',
  },
  {
    id: 'sadad',
    label: 'درگاه آزمایشی سداد',
    shortLabel: 'سداد',
    subtitle: 'شبیه‌ساز درگاه بانکی ملی · آزمایشی',
    accentHex: '#14635C',
    badgeText: 'تستی',
  },
];

export function getGatewayMeta(id: SandboxGatewayId): SandboxGatewayMeta {
  return SANDBOX_GATEWAYS.find((g) => g.id === id) || SANDBOX_GATEWAYS[0];
}

function notifyAdminStore() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(ADMIN_STORE_EVENT));
}

export function subscribeAdminStore(listener: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (
      e.key === ADMIN_PSYCHOLOGISTS_KEY ||
      e.key === SANDBOX_TRANSACTIONS_KEY ||
      e.key === COMPANION_BILLING_KEY ||
      e.key === COMPANION_USAGE_KEY
    ) {
      listener();
    }
  };
  window.addEventListener(ADMIN_STORE_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(ADMIN_STORE_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}

function cloneDefaultPsychologists(): PsychologistProfile[] {
  return PSYCHOLOGISTS.map((p) => ({
    ...p,
    active: p.active ?? true,
    availableSlots: [...p.availableSlots],
    focusTags: [...p.focusTags],
    education: p.education ? [...p.education] : [],
    workHistory: p.workHistory ? [...p.workHistory] : [],
    approaches: p.approaches ? [...p.approaches] : [],
    languages: p.languages ? [...p.languages] : ['فارسی'],
    packages: p.packages ? p.packages.map((pkg) => ({...pkg})) : [],
    initialReviews: p.initialReviews ? p.initialReviews.map((r) => ({...r})) : [],
  }));
}

export function loadAdminPsychologists(): PsychologistProfile[] {
  try {
    const raw = localStorage.getItem(ADMIN_PSYCHOLOGISTS_KEY);
    if (!raw) return cloneDefaultPsychologists();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return cloneDefaultPsychologists();
    return parsed.map((item) => {
      const p = item as PsychologistProfile;
      return {
        ...p,
        active: p.active !== false,
        availableSlots: Array.isArray(p.availableSlots) ? p.availableSlots : [],
        focusTags: Array.isArray(p.focusTags) ? p.focusTags : [],
        packages: Array.isArray(p.packages) ? p.packages : [],
        initialReviews: Array.isArray(p.initialReviews) ? p.initialReviews : [],
      };
    });
  } catch {
    return cloneDefaultPsychologists();
  }
}

export function saveAdminPsychologists(list: PsychologistProfile[]): void {
  try {
    localStorage.setItem(ADMIN_PSYCHOLOGISTS_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
  notifyAdminStore();
}

export function resetPsychologistsToDefault(): PsychologistProfile[] {
  const defaults = cloneDefaultPsychologists();
  saveAdminPsychologists(defaults);
  return defaults;
}

export function loadSandboxTransactions(): SandboxTransaction[] {
  try {
    const raw = localStorage.getItem(SANDBOX_TRANSACTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as SandboxTransaction[]) : [];
  } catch {
    return [];
  }
}

export function recordSandboxTransaction(
  tx: Omit<SandboxTransaction, 'id' | 'createdAt'>,
): SandboxTransaction {
  const entry: SandboxTransaction = {
    ...tx,
    id: createId('tx'),
    createdAt: new Date().toISOString(),
  };
  const current = loadSandboxTransactions();
  const next = [entry, ...current].slice(0, 200);
  try {
    localStorage.setItem(SANDBOX_TRANSACTIONS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  notifyAdminStore();
  return entry;
}

export function clearSandboxTransactions(): void {
  try {
    localStorage.removeItem(SANDBOX_TRANSACTIONS_KEY);
  } catch {
    // ignore
  }
  notifyAdminStore();
}

const PERSIAN_DIGITS_MAP: Record<string, string> = {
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

function toLatinDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (d) => PERSIAN_DIGITS_MAP[d] || d);
}

/**
 * Converts a price label or Psychologist.feeValue (stored in thousands of Toman)
 * into an exact integer Toman amount.
 */
export function resolveAmountToman(
  feeLabel?: string,
  feeValueInThousands?: number,
): number {
  if (typeof feeValueInThousands === 'number' && feeValueInThousands > 0) {
    // Values under 50,000 in our dataset represent thousands of Toman (e.g., 780 => 780,000).
    return feeValueInThousands < 50000
      ? Math.round(feeValueInThousands * 1000)
      : Math.round(feeValueInThousands);
  }
  if (!feeLabel) return 750000;
  const normalized = toLatinDigits(feeLabel).replace(/[,٬\s]/g, '');
  const milMatch = normalized.match(/(\d+(?:\.\d+)?)میلیون(?:و(\d+)(?:هزار)?)?/);
  if (milMatch) {
    const mil = Number(milMatch[1]) * 1_000_000;
    const extra = milMatch[2] ? Number(milMatch[2]) * 1_000 : 0;
    return Math.round(mil + extra);
  }
  const thouMatch = normalized.match(/(\d+)هزار/);
  if (thouMatch) {
    return Number(thouMatch[1]) * 1_000;
  }
  const rawDigits = normalized.replace(/[^\d]/g, '');
  if (rawDigits) {
    const n = Number(rawDigits);
    return n < 50000 ? n * 1000 : n;
  }
  return 750000;
}

export function formatToman(amount: number): string {
  const safe = Math.max(0, Math.round(amount || 0));
  return `${toPersianDigits(safe.toLocaleString('en-US'))} تومان`;
}

export function formatRial(amountToman: number): string {
  const safe = Math.max(0, Math.round((amountToman || 0) * 10));
  return `${toPersianDigits(safe.toLocaleString('en-US'))} ریال`;
}

export function formatTomanLabel(amountToman: number): string {
  const thousands = Math.round(amountToman / 1000);
  if (thousands >= 1000) {
    const mil = Math.floor(thousands / 1000);
    const rem = thousands % 1000;
    if (rem === 0) return `${toPersianDigits(mil)} میلیون تومان`;
    return `${toPersianDigits(mil)} میلیون و ${toPersianDigits(rem)} هزار تومان`;
  }
  return `${toPersianDigits(thousands)} هزار تومان`;
}

export function buildDefaultPackages(
  baseFeeToman: number,
  sessionMinutes: number,
): PsychologistPackage[] {
  const introToman = Math.max(150000, Math.round(baseFeeToman * 0.45 / 10000) * 10000);
  const pack4Toman = Math.round((baseFeeToman * 4 * 0.9) / 10000) * 10000;
  return [
    {
      id: createId('pkg_intro'),
      title: 'آشنایی کوتاه',
      sessions: 1,
      durationMinutes: 20,
      priceLabel: formatTomanLabel(introToman),
      priceValue: Math.round(introToman / 1000),
      note: 'گفت‌وگوی کوتاه اولیه',
    },
    {
      id: createId('pkg_single'),
      title: 'یک جلسه کامل',
      sessions: 1,
      durationMinutes: sessionMinutes || 50,
      priceLabel: formatTomanLabel(baseFeeToman),
      priceValue: Math.round(baseFeeToman / 1000),
    },
    {
      id: createId('pkg_pack4'),
      title: 'پکیج ۴ جلسه‌ای',
      sessions: 4,
      durationMinutes: sessionMinutes || 50,
      priceLabel: formatTomanLabel(pack4Toman),
      priceValue: Math.round(pack4Toman / 1000),
      note: '۱۰٪ صرفه‌جویی',
    },
  ];
}

export function generateTrackingCode(): string {
  const digits = Math.floor(100000000 + Math.random() * 899999999);
  return `9${digits}`;
}

export function generateAuthorityCode(gateway: SandboxGatewayId): string {
  const prefix = gateway === 'zarinpal' ? 'A' : gateway === 'behpardakht' ? 'BP' : 'SD';
  const rand = Math.floor(10000000 + Math.random() * 89999999);
  return `${prefix}000000${rand}`;
}

// ---------- Companion Daily Quota, Credit Packs & Subscriptions ----------

export const COMPANION_BILLING_KEY = 'aramesh_companion_billing_v1';
export const COMPANION_USAGE_KEY = 'aramesh_companion_usage_v1';

export type CompanionPlanId = 'single' | 'pack' | 'monthly' | 'yearly';

export interface CompanionBillingConfig {
  enabled: boolean;
  freeDailyLimit: number;
  extraMessageFeeToman: number;
  packCredits: number;
  packFeeToman: number;
  // Monthly subscription
  monthlyEnabled: boolean;
  monthlyTitle: string;
  monthlyUnlimited: boolean;
  monthlyCredits: number;
  monthlyFeeToman: number;
  monthlyDiscountPercent: number;
  // Yearly subscription
  yearlyEnabled: boolean;
  yearlyTitle: string;
  yearlyUnlimited: boolean;
  yearlyCredits: number;
  yearlyFeeToman: number;
  yearlyDiscountPercent: number;
}

export interface CompanionUsageState {
  date: string; // YYYY-MM-DD local
  usedToday: number;
  extraCredits: number;
  totalPaidRequests: number;
  activePlan?: 'none' | 'monthly' | 'yearly';
  planTitle?: string;
  planExpiresAt?: string;
  planUnlimited?: boolean;
}

export interface CompanionQuotaStatus {
  enabled: boolean;
  date: string;
  usedToday: number;
  freeLimit: number;
  freeRemaining: number;
  extraCredits: number;
  totalPaidRequests: number;
  canSend: boolean;
  nextSource: 'unlimited' | 'subscription' | 'free' | 'credit' | 'blocked';
  activePlan: 'none' | 'monthly' | 'yearly';
  planTitle?: string;
  planExpiresAt?: string;
  planUnlimited: boolean;
}

export const DEFAULT_COMPANION_BILLING: CompanionBillingConfig = {
  enabled: true,
  freeDailyLimit: 3,
  extraMessageFeeToman: 15000,
  packCredits: 10,
  packFeeToman: 95000,
  monthlyEnabled: true,
  monthlyTitle: 'اشتراک ماهانه همراه',
  monthlyUnlimited: true,
  monthlyCredits: 150,
  monthlyFeeToman: 290000,
  monthlyDiscountPercent: 15,
  yearlyEnabled: true,
  yearlyTitle: 'اشتراک سالیانه همراه',
  yearlyUnlimited: true,
  yearlyCredits: 2000,
  yearlyFeeToman: 2490000,
  yearlyDiscountPercent: 30,
};

export function computeDiscountedFee(baseFee: number, discountPercent: number): {
  originalFee: number;
  discountPercent: number;
  finalFee: number;
  savings: number;
} {
  const originalFee = Math.max(1000, Math.round(Number(baseFee) || 1000));
  const clamped = Math.max(0, Math.min(90, Math.round(Number(discountPercent) || 0)));
  if (clamped === 0) {
    return {originalFee, discountPercent: 0, finalFee: originalFee, savings: 0};
  }
  const rawFinal = Math.round((originalFee * (100 - clamped)) / 100);
  const roundedFinal = Math.max(1000, Math.round(rawFinal / 1000) * 1000);
  return {
    originalFee,
    discountPercent: clamped,
    finalFee: Math.min(originalFee, roundedFinal),
    savings: Math.max(0, originalFee - Math.min(originalFee, roundedFinal)),
  };
}

function getLocalDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadCompanionBillingConfig(): CompanionBillingConfig {
  try {
    const raw = localStorage.getItem(COMPANION_BILLING_KEY);
    if (!raw) return {...DEFAULT_COMPANION_BILLING};
    const parsed = JSON.parse(raw) as Partial<CompanionBillingConfig>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      freeDailyLimit: Math.max(
        0,
        Math.min(100, Number.isFinite(Number(parsed.freeDailyLimit)) ? Math.round(Number(parsed.freeDailyLimit)) : 3),
      ),
      extraMessageFeeToman: Math.max(
        1000,
        Number.isFinite(Number(parsed.extraMessageFeeToman)) ? Math.round(Number(parsed.extraMessageFeeToman)) : 15000,
      ),
      packCredits: Math.max(
        2,
        Math.min(500, Number.isFinite(Number(parsed.packCredits)) ? Math.round(Number(parsed.packCredits)) : 10),
      ),
      packFeeToman: Math.max(
        5000,
        Number.isFinite(Number(parsed.packFeeToman)) ? Math.round(Number(parsed.packFeeToman)) : 95000,
      ),
      monthlyEnabled:
        typeof parsed.monthlyEnabled === 'boolean' ? parsed.monthlyEnabled : true,
      monthlyTitle:
        typeof parsed.monthlyTitle === 'string' && parsed.monthlyTitle.trim()
          ? parsed.monthlyTitle.trim().slice(0, 60)
          : DEFAULT_COMPANION_BILLING.monthlyTitle,
      monthlyUnlimited:
        typeof parsed.monthlyUnlimited === 'boolean' ? parsed.monthlyUnlimited : true,
      monthlyCredits: Math.max(
        10,
        Math.min(10000, Number.isFinite(Number(parsed.monthlyCredits)) ? Math.round(Number(parsed.monthlyCredits)) : 150),
      ),
      monthlyFeeToman: Math.max(
        5000,
        Number.isFinite(Number(parsed.monthlyFeeToman)) ? Math.round(Number(parsed.monthlyFeeToman)) : 290000,
      ),
      monthlyDiscountPercent: Math.max(
        0,
        Math.min(90, Number.isFinite(Number(parsed.monthlyDiscountPercent)) ? Math.round(Number(parsed.monthlyDiscountPercent)) : 15),
      ),
      yearlyEnabled:
        typeof parsed.yearlyEnabled === 'boolean' ? parsed.yearlyEnabled : true,
      yearlyTitle:
        typeof parsed.yearlyTitle === 'string' && parsed.yearlyTitle.trim()
          ? parsed.yearlyTitle.trim().slice(0, 60)
          : DEFAULT_COMPANION_BILLING.yearlyTitle,
      yearlyUnlimited:
        typeof parsed.yearlyUnlimited === 'boolean' ? parsed.yearlyUnlimited : true,
      yearlyCredits: Math.max(
        50,
        Math.min(50000, Number.isFinite(Number(parsed.yearlyCredits)) ? Math.round(Number(parsed.yearlyCredits)) : 2000),
      ),
      yearlyFeeToman: Math.max(
        10000,
        Number.isFinite(Number(parsed.yearlyFeeToman)) ? Math.round(Number(parsed.yearlyFeeToman)) : 2490000,
      ),
      yearlyDiscountPercent: Math.max(
        0,
        Math.min(90, Number.isFinite(Number(parsed.yearlyDiscountPercent)) ? Math.round(Number(parsed.yearlyDiscountPercent)) : 30),
      ),
    };
  } catch {
    return {...DEFAULT_COMPANION_BILLING};
  }
}

export function saveCompanionBillingConfig(config: CompanionBillingConfig): void {
  const sanitized: CompanionBillingConfig = {
    enabled: Boolean(config.enabled),
    freeDailyLimit: Math.max(0, Math.min(100, Math.round(config.freeDailyLimit || 0))),
    extraMessageFeeToman: Math.max(1000, Math.round(config.extraMessageFeeToman || 15000)),
    packCredits: Math.max(2, Math.min(500, Math.round(config.packCredits || 10))),
    packFeeToman: Math.max(5000, Math.round(config.packFeeToman || 95000)),
    monthlyEnabled: Boolean(config.monthlyEnabled),
    monthlyTitle: (config.monthlyTitle || DEFAULT_COMPANION_BILLING.monthlyTitle).trim().slice(0, 60),
    monthlyUnlimited: Boolean(config.monthlyUnlimited),
    monthlyCredits: Math.max(10, Math.min(10000, Math.round(config.monthlyCredits || 150))),
    monthlyFeeToman: Math.max(5000, Math.round(config.monthlyFeeToman || 290000)),
    monthlyDiscountPercent: Math.max(0, Math.min(90, Math.round(config.monthlyDiscountPercent || 0))),
    yearlyEnabled: Boolean(config.yearlyEnabled),
    yearlyTitle: (config.yearlyTitle || DEFAULT_COMPANION_BILLING.yearlyTitle).trim().slice(0, 60),
    yearlyUnlimited: Boolean(config.yearlyUnlimited),
    yearlyCredits: Math.max(50, Math.min(50000, Math.round(config.yearlyCredits || 2000))),
    yearlyFeeToman: Math.max(10000, Math.round(config.yearlyFeeToman || 2490000)),
    yearlyDiscountPercent: Math.max(0, Math.min(90, Math.round(config.yearlyDiscountPercent || 0))),
  };
  try {
    localStorage.setItem(COMPANION_BILLING_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore quota errors
  }
  notifyAdminStore();
}

export function resetCompanionBillingConfig(): CompanionBillingConfig {
  saveCompanionBillingConfig(DEFAULT_COMPANION_BILLING);
  return {...DEFAULT_COMPANION_BILLING};
}

function isPlanActive(usage: CompanionUsageState): boolean {
  if (!usage.activePlan || usage.activePlan === 'none' || !usage.planExpiresAt) return false;
  return new Date(usage.planExpiresAt).getTime() > Date.now();
}

export function loadCompanionUsageState(): CompanionUsageState {
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(COMPANION_USAGE_KEY);
    if (!raw) {
      return {
        date: today,
        usedToday: 0,
        extraCredits: 0,
        totalPaidRequests: 0,
        activePlan: 'none',
        planUnlimited: false,
      };
    }
    const parsed = JSON.parse(raw) as Partial<CompanionUsageState>;
    const isSameDay = parsed.date === today;
    const base: CompanionUsageState = {
      date: today,
      usedToday: isSameDay ? Math.max(0, Math.round(Number(parsed.usedToday) || 0)) : 0,
      extraCredits: Math.max(0, Math.round(Number(parsed.extraCredits) || 0)),
      totalPaidRequests: Math.max(0, Math.round(Number(parsed.totalPaidRequests) || 0)),
      activePlan:
        parsed.activePlan === 'monthly' || parsed.activePlan === 'yearly'
          ? parsed.activePlan
          : 'none',
      planTitle: typeof parsed.planTitle === 'string' ? parsed.planTitle : undefined,
      planExpiresAt: typeof parsed.planExpiresAt === 'string' ? parsed.planExpiresAt : undefined,
      planUnlimited: Boolean(parsed.planUnlimited),
    };
    if (!isPlanActive(base)) {
      base.activePlan = 'none';
      base.planUnlimited = false;
      base.planTitle = undefined;
      base.planExpiresAt = undefined;
    }
    return base;
  } catch {
    return {
      date: today,
      usedToday: 0,
      extraCredits: 0,
      totalPaidRequests: 0,
      activePlan: 'none',
      planUnlimited: false,
    };
  }
}

function saveCompanionUsageState(usage: CompanionUsageState): void {
  try {
    localStorage.setItem(COMPANION_USAGE_KEY, JSON.stringify(usage));
  } catch {
    // ignore quota errors
  }
  notifyAdminStore();
}

export function getCompanionQuotaStatus(): CompanionQuotaStatus {
  const config = loadCompanionBillingConfig();
  const usage = loadCompanionUsageState();
  const hasActiveSub = isPlanActive(usage);
  const subUnlimited = hasActiveSub && Boolean(usage.planUnlimited);

  if (!config.enabled) {
    return {
      enabled: false,
      date: usage.date,
      usedToday: usage.usedToday,
      freeLimit: config.freeDailyLimit,
      freeRemaining: config.freeDailyLimit,
      extraCredits: usage.extraCredits,
      totalPaidRequests: usage.totalPaidRequests,
      canSend: true,
      nextSource: 'unlimited',
      activePlan: hasActiveSub ? usage.activePlan || 'none' : 'none',
      planTitle: hasActiveSub ? usage.planTitle : undefined,
      planExpiresAt: hasActiveSub ? usage.planExpiresAt : undefined,
      planUnlimited: subUnlimited,
    };
  }

  if (subUnlimited) {
    return {
      enabled: true,
      date: usage.date,
      usedToday: usage.usedToday,
      freeLimit: config.freeDailyLimit,
      freeRemaining: Math.max(0, config.freeDailyLimit - usage.usedToday),
      extraCredits: usage.extraCredits,
      totalPaidRequests: usage.totalPaidRequests,
      canSend: true,
      nextSource: 'subscription',
      activePlan: usage.activePlan || 'none',
      planTitle: usage.planTitle,
      planExpiresAt: usage.planExpiresAt,
      planUnlimited: true,
    };
  }

  const freeRemaining = Math.max(0, config.freeDailyLimit - usage.usedToday);
  const nextSource: CompanionQuotaStatus['nextSource'] =
    freeRemaining > 0 ? 'free' : usage.extraCredits > 0 ? 'credit' : 'blocked';
  return {
    enabled: true,
    date: usage.date,
    usedToday: usage.usedToday,
    freeLimit: config.freeDailyLimit,
    freeRemaining,
    extraCredits: usage.extraCredits,
    totalPaidRequests: usage.totalPaidRequests,
    canSend: nextSource !== 'blocked',
    nextSource,
    activePlan: hasActiveSub ? usage.activePlan || 'none' : 'none',
    planTitle: hasActiveSub ? usage.planTitle : undefined,
    planExpiresAt: hasActiveSub ? usage.planExpiresAt : undefined,
    planUnlimited: false,
  };
}

export function consumeCompanionRequest(): {
  allowed: boolean;
  source: 'unlimited' | 'subscription' | 'free' | 'credit' | 'blocked';
} {
  const config = loadCompanionBillingConfig();
  const usage = loadCompanionUsageState();

  if (!config.enabled) {
    saveCompanionUsageState({...usage, usedToday: usage.usedToday + 1});
    return {allowed: true, source: 'unlimited'};
  }

  if (isPlanActive(usage) && usage.planUnlimited) {
    saveCompanionUsageState({
      ...usage,
      usedToday: usage.usedToday + 1,
      totalPaidRequests: usage.totalPaidRequests + 1,
    });
    return {allowed: true, source: 'subscription'};
  }

  if (usage.usedToday < config.freeDailyLimit) {
    saveCompanionUsageState({...usage, usedToday: usage.usedToday + 1});
    return {allowed: true, source: 'free'};
  }

  if (usage.extraCredits > 0) {
    saveCompanionUsageState({
      ...usage,
      usedToday: usage.usedToday + 1,
      extraCredits: usage.extraCredits - 1,
      totalPaidRequests: usage.totalPaidRequests + 1,
    });
    return {allowed: true, source: 'credit'};
  }

  return {allowed: false, source: 'blocked'};
}

export function addCompanionCredits(credits: number): CompanionUsageState {
  const usage = loadCompanionUsageState();
  const safeCredits = Math.max(0, Math.round(credits || 0));
  const next: CompanionUsageState = {
    ...usage,
    extraCredits: usage.extraCredits + safeCredits,
  };
  saveCompanionUsageState(next);
  return next;
}

export function activateCompanionSubscription(
  plan: 'monthly' | 'yearly',
  title: string,
  unlimited: boolean,
  creditsIfLimited: number,
): CompanionUsageState {
  const usage = loadCompanionUsageState();
  const baseMs =
    isPlanActive(usage) && usage.planExpiresAt
      ? Math.max(Date.now(), new Date(usage.planExpiresAt).getTime())
      : Date.now();
  const durationDays = plan === 'yearly' ? 365 : 30;
  const expiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const next: CompanionUsageState = {
    ...usage,
    activePlan: plan,
    planTitle: title,
    planExpiresAt: expiresAt,
    planUnlimited: unlimited,
    extraCredits: unlimited ? usage.extraCredits : usage.extraCredits + Math.max(0, Math.round(creditsIfLimited || 0)),
  };
  saveCompanionUsageState(next);
  return next;
}

export function cancelCompanionSubscription(): CompanionUsageState {
  const usage = loadCompanionUsageState();
  const next: CompanionUsageState = {
    ...usage,
    activePlan: 'none',
    planTitle: undefined,
    planExpiresAt: undefined,
    planUnlimited: false,
  };
  saveCompanionUsageState(next);
  return next;
}

export function resetCompanionUsageToday(): CompanionUsageState {
  const usage = loadCompanionUsageState();
  const next: CompanionUsageState = {
    ...usage,
    date: getLocalDateKey(),
    usedToday: 0,
  };
  saveCompanionUsageState(next);
  return next;
}

// ---------- Notification Dispatch Log (Eitaa / SMS / Alert / Browser) ----------

export const NOTIFICATION_LOG_KEY = 'aramesh_notification_log_v1';

export interface NotificationDispatchLog {
  id: string;
  title: string;
  message: string;
  trackingCode: string;
  mobileMasked?: string;
  channels: {
    inAppAlert: 'sent';
    eitaa: 'sent' | 'simulated' | 'not_configured' | 'failed' | 'skipped';
    sms: 'sent' | 'simulated' | 'invalid_mobile' | 'not_configured' | 'failed' | 'skipped';
    browser: 'sent' | 'unavailable' | 'denied';
  };
  createdAt: string;
}

export function maskIranMobile(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (/^09\d{9}$/.test(digits)) {
    return `${digits.slice(0, 4)}***${digits.slice(-4)}`;
  }
  return '';
}

export function loadNotificationLogs(): NotificationDispatchLog[] {
  try {
    const raw = localStorage.getItem(NOTIFICATION_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as NotificationDispatchLog[]) : [];
  } catch {
    return [];
  }
}

export function recordNotificationLog(
  entry: Omit<NotificationDispatchLog, 'id' | 'createdAt'>,
): NotificationDispatchLog {
  const full: NotificationDispatchLog = {
    ...entry,
    id: createId('ntf'),
    createdAt: new Date().toISOString(),
  };
  const next = [full, ...loadNotificationLogs()].slice(0, 100);
  try {
    localStorage.setItem(NOTIFICATION_LOG_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  notifyAdminStore();
  return full;
}

export function clearNotificationLogs(): void {
  try {
    localStorage.removeItem(NOTIFICATION_LOG_KEY);
  } catch {
    // ignore
  }
  notifyAdminStore();
}

// ---------- Pending Zarinpal Order Snapshot (for real redirect callback) ----------

const PENDING_ORDER_KEY = 'aramesh_pending_zarinpal_order_v1';

export interface PendingZarinpalOrder {
  authority: string;
  orderId: string;
  kind: 'booking' | 'companion';
  amountToman: number;
  mobile?: string;
  booking?: {
    psychologistId: string;
    psychologistName: string;
    specialty: string;
    slot: string;
    mode: 'صوتی' | 'تصویری' | 'متنی';
    packageTitle: string;
    feeLabel: string;
    note: string;
  };
  companion?: {
    credits: number;
    packageTitle: string;
    planId?: CompanionPlanId;
    unlimited?: boolean;
  };
}

export function savePendingZarinpalOrder(order: PendingZarinpalOrder): void {
  try {
    localStorage.setItem(PENDING_ORDER_KEY, JSON.stringify(order));
  } catch {
    // ignore
  }
}

export function loadPendingZarinpalOrder(): PendingZarinpalOrder | null {
  try {
    const raw = localStorage.getItem(PENDING_ORDER_KEY);
    return raw ? (JSON.parse(raw) as PendingZarinpalOrder) : null;
  } catch {
    return null;
  }
}

export function clearPendingZarinpalOrder(): void {
  try {
    localStorage.removeItem(PENDING_ORDER_KEY);
  } catch {
    // ignore
  }
}
