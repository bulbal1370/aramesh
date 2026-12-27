import 'dotenv/config';
import crypto from 'crypto';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';
import {
  buildLocalCbtReframe,
  buildLocalCompanionReply,
  buildLocalTaarof,
  buildLocalTellMe,
} from './src/lib/localCompanion.ts';
import type {CompanionMode, CompanionPersona} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const IS_VERCEL = Boolean(process.env.VERCEL);

const MODEL = (process.env.AI_MODEL || '').trim() || 'gemini-helium';
const CUSTOM_BASE_URL = (process.env.AI_BASE_URL || '').trim();
const VALID_BASE_URL = /^https?:\/\//i.test(CUSTOM_BASE_URL) ? CUSTOM_BASE_URL : '';

const GEMINI_KEY = (process.env.GEMINI_API_KEY || '').trim();
const EITAA_BOT_TOKEN = (process.env.EITAA_BOT_TOKEN || '').trim();
const MAX_INIT_DATA_AGE_SECONDS = 24 * 60 * 60;

function verifyEitaaInitData(rawInitData: string): {
  valid: boolean;
  expired: boolean;
  authDate: number | null;
  userId: number | null;
  user: {
    id: number;
    firstName: string;
    lastName: string;
    languageCode: string;
    allowsWriteToPm: boolean;
  } | null;
  chatType: string;
  startParam: string;
  reason?: string;
} {
  if (!EITAA_BOT_TOKEN) {
    return {
      valid: false,
      expired: false,
      authDate: null,
      userId: null,
      user: null,
      chatType: '',
      startParam: '',
      reason: 'token_not_configured',
    };
  }
  if (!rawInitData || typeof rawInitData !== 'string') {
    return {
      valid: false,
      expired: false,
      authDate: null,
      userId: null,
      user: null,
      chatType: '',
      startParam: '',
      reason: 'missing_init_data',
    };
  }
  const params = new URLSearchParams(rawInitData);
  const providedHash = (params.get('hash') || '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(providedHash)) {
    return {
      valid: false,
      expired: false,
      authDate: null,
      userId: null,
      user: null,
      chatType: '',
      startParam: '',
      reason: 'invalid_hash_format',
    };
  }

  const pairs: string[] = [];
  params.forEach((value, key) => {
    if (key !== 'hash') pairs.push(`${key}=${value}`);
  });
  pairs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(EITAA_BOT_TOKEN).digest();
  const computedHex = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  const a = Buffer.from(providedHash, 'hex');
  const b = Buffer.from(computedHex, 'hex');
  const match = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!match) {
    return {
      valid: false,
      expired: false,
      authDate: null,
      userId: null,
      user: null,
      chatType: '',
      startParam: '',
      reason: 'hash_mismatch',
    };
  }

  const authDateRaw = Number(params.get('auth_date') || 0);
  const nowSec = Math.floor(Date.now() / 1000);
  const expired = !authDateRaw || nowSec - authDateRaw > MAX_INIT_DATA_AGE_SECONDS;

  let userId: number | null = null;
  let user: {
    id: number;
    firstName: string;
    lastName: string;
    languageCode: string;
    allowsWriteToPm: boolean;
  } | null = null;
  try {
    const userJson = params.get('user');
    if (userJson) {
      const parsed = JSON.parse(userJson) as {
        id?: unknown;
        first_name?: unknown;
        last_name?: unknown;
        language_code?: unknown;
        allows_write_to_pm?: unknown;
      };
      if (typeof parsed.id === 'number' && Number.isFinite(parsed.id)) {
        userId = Math.trunc(parsed.id);
        user = {
          id: userId,
          firstName: sanitizeText(parsed.first_name, 80),
          lastName: sanitizeText(parsed.last_name, 80),
          languageCode: sanitizeText(parsed.language_code, 16) || 'fa',
          allowsWriteToPm: Boolean(parsed.allows_write_to_pm),
        };
      }
    }
  } catch {
    userId = null;
    user = null;
  }

  return {
    valid: !expired,
    expired,
    authDate: authDateRaw || null,
    userId,
    user,
    chatType: sanitizeText(params.get('chat_type'), 40),
    startParam: sanitizeText(params.get('start_param'), 120),
    reason: expired ? 'auth_date_expired' : undefined,
  };
}
const ai = GEMINI_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_KEY,
      httpOptions: {
        ...(VALID_BASE_URL ? {baseUrl: VALID_BASE_URL} : {}),
        headers: {'User-Agent': 'aistudio-build'},
      },
    })
  : null;

let aiScopeUnavailable = false;

function isPermissionOrScopeError(err: unknown): boolean {
  const raw = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /403|permission|insufficient_scope|unauthorized|api key/i.test(raw);
}

function sanitizeText(value: unknown, maxLen = 2000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

const CRISIS_PATTERNS = [
  'خودکشی',
  'بکشم خودمو',
  'خودمو بکشم',
  'میخوام بمیرم',
  'می‌خوام بمیرم',
  'دیگه نمیخوام زنده',
  'دیگه نمی‌خوام زنده',
  'به زندگی پایان',
  'آسیب به خود',
  'رگ بزنم',
];

function containsCrisisSignal(text: string): boolean {
  const normalized = text.replace(/\u200c/g, ' ').toLowerCase();
  return CRISIS_PATTERNS.some((p) => normalized.includes(p.replace(/\u200c/g, ' ')));
}

function getPersonaInstruction(persona: string, mode: string): string {
  const personaMap: Record<string, string> = {
    'kind-friend': 'تو یک دوست مهربان، صمیمی، گرم و کاملاً بی‌قضاوت هستی. با لحن طبیعی و محترمانه فارسی صحبت می‌کنی.',
    'calm-counselor': 'تو یک مشاور آرام، ساختارمند و الهام‌گرفته از شناخت‌درمانی (CBT) هستی که بدون تشخیص پزشکی، به شفاف‌سازی فکر و یافتن گام کوچک کمک می‌کنی.',
    'wise-elder': 'تو یک آدم باتجربه، صبور و مهربان هستی با لحنی ساده، کوتاه و آرام‌بخش که از تجربه زندگی کمک می‌گیری.',
  };

  const modeMap: Record<string, string> = {
    default: 'پاسخ را همدلانه، کوتاه (۳ تا ۵ جمله) و کاربردی نگه دار. در پایان اگر مناسب بود یک سؤال آرام یا گام کوچک ۲ دقیقه‌ای پیشنهاد بده.',
    'night-3am': 'الان نیمه‌شب و کاربر بی‌خواب یا مضطرب است. پاسخ را بسیار کوتاه (۲ تا ۳ جمله)، لطیف، بدون سؤال سنگین و آرام‌بخش بنویس.',
    'just-listen': 'حالت «فقط گوش بده»: اصلاً سؤال نپرس، نصیحت نکن، راه‌حل نده و فقط احساس کاربر را با گرمی و درک عمیق تأیید و همراهی کن.',
    'anger-vent': 'کاربر می‌خواهد خشمش را تخلیه کند. بدون قضاوت و بدون آرام‌کردنِ مصنوعی گوش بده، اعتباردهی کن و فشارش را به رسمیت بشناس.',
    'hard-decision': 'به کاربر در یک تصمیم سخت کمک کن: احساسش را ببین و حداکثر ۳ سؤال روشن‌گر کوتاه بپرس تا خودش به شفافیت برسد.',
    'after-fight': 'کاربر بعد از یک بحث یا تنش است. به تفکیک «آنچه در کنترل اوست» و «آنچه در کنترل او نیست» با ملایمت کمک کن.',
  };

  return [
    personaMap[persona] || personaMap['kind-friend'],
    modeMap[mode] || modeMap.default,
    'قوانین قطعی: همیشه به زبان فارسی روان، طبیعی و محترمانه پاسخ بده. هرگز ادعای پزشک یا روان‌درمانگر بالینی بودن نکن. از عبارات کلیشه‌ای و لیست‌های طولانی و ربات‌گونه پرهیز کن.',
  ].join('\n');
}

function buildLocalHafezReflection(title: string, intention: string) {
  return {
    reflection: `این غزل (${title || 'فال امروز'}) یادآور صبوری و آرامش است. حتی اگر مسیر الان کمی شلوغ باشد، قدم‌های آرام تو درباره‌ی «${intention || 'آرامش امروز'}» بی‌اثر نیستند.`,
    question: 'امروز کدام بخش از این موضوع را می‌توانی ساده‌تر یا با فشار کمتر ببینی؟',
    microAction: 'سه نفس آرام بکش و یک کار کوچک که حالت را بهتر می‌کند همین امروز انجام بده.',
  };
}

function noteUpstreamError(err: unknown): void {
  if (isPermissionOrScopeError(err)) {
    if (!aiScopeUnavailable) {
      aiScopeUnavailable = true;
      console.info('[aramesh] AI scope/key unavailable; switching cleanly to local Persian engine.');
    }
    return;
  }
  console.warn('[aramesh] Upstream AI unavailable; serving local fallback.');
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '5mb'}));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // X-Frame-Options is intentionally omitted so Eitaa Web (DisplayOnWeb iframe) can embed the Mini App cleanly.
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      runtime: IS_VERCEL ? 'vercel-serverless' : 'node',
      persistentStorage: !IS_VERCEL,
      aiConfigured: Boolean(ai && !aiScopeUnavailable),
      model: MODEL,
      customBaseUrlEnabled: Boolean(VALID_BASE_URL),
      eitaaTokenConfigured: Boolean(EITAA_BOT_TOKEN),
    });
  });

  // --- Server-Side User Vault Persistence (uses /tmp on Vercel serverless; durable cross-device sync uses Firebase Firestore) ---
  const DATA_ROOT = IS_VERCEL ? '/tmp/aramesh_data' : path.resolve(__dirname, 'data');
  const VAULT_DIR = path.join(DATA_ROOT, 'user_vaults');
  const VAULT_KEY_RE = /^[A-Za-z0-9_-]{8,64}$/;

  if (IS_VERCEL) {
    app.use('/api/user-vault', (_req, res, next) => {
      res.setHeader('X-Storage-Ephemeral', 'true');
      next();
    });
  }

  function resolveVaultFile(rawKey: string): string | null {
    const clean = (rawKey || '').trim();
    if (!VAULT_KEY_RE.test(clean)) return null;
    const hash = crypto.createHash('sha256').update(clean).digest('hex');
    return path.join(VAULT_DIR, `${hash}.json`);
  }

  function ensureVaultDir() {
    if (!fs.existsSync(VAULT_DIR)) {
      fs.mkdirSync(VAULT_DIR, {recursive: true});
    }
  }

  app.get('/api/user-vault/:key/status', (req: Request, res: Response) => {
    const filePath = resolveVaultFile(req.params.key || '');
    if (!filePath) {
      res.status(400).json({ok: false, exists: false, error: 'کد همگام‌سازی معتبر نیست.'});
      return;
    }
    try {
      if (!fs.existsSync(filePath)) {
        res.json({ok: true, exists: false});
        return;
      }
      const stat = fs.statSync(filePath);
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {updatedAt?: string};
      res.json({
        ok: true,
        exists: true,
        updatedAt: raw.updatedAt || stat.mtime.toISOString(),
        sizeBytes: stat.size,
      });
    } catch {
      res.status(500).json({ok: false, exists: false});
    }
  });

  app.get('/api/user-vault/:key', (req: Request, res: Response) => {
    const filePath = resolveVaultFile(req.params.key || '');
    if (!filePath) {
      res.status(400).json({ok: false, error: 'کد همگام‌سازی معتبر نیست.'});
      return;
    }
    try {
      if (!fs.existsSync(filePath)) {
        res.status(404).json({ok: false, error: 'هنوز داده‌ای با این کد در سامانه ذخیره نشده است.'});
        return;
      }
      const payload = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
        state?: unknown;
        updatedAt?: string;
      };
      if (!payload || typeof payload !== 'object' || !payload.state) {
        res.status(404).json({ok: false, error: 'نسخه ذخیره‌شده معتبر نیست.'});
        return;
      }
      res.json({ok: true, state: payload.state, updatedAt: payload.updatedAt});
    } catch {
      res.status(500).json({ok: false, error: 'خطا در خواندن اطلاعات از سامانه.'});
    }
  });

  app.put('/api/user-vault/:key', (req: Request, res: Response) => {
    const filePath = resolveVaultFile(req.params.key || '');
    if (!filePath) {
      res.status(400).json({ok: false, error: 'کد همگام‌سازی باید بین ۸ تا ۶۴ حرف/عدد باشد.'});
      return;
    }
    const incomingState = req.body?.state;
    if (!incomingState || typeof incomingState !== 'object' || Array.isArray(incomingState)) {
      res.status(400).json({ok: false, error: 'ساختار اطلاعات برای ذخیره معتبر نیست.'});
      return;
    }
    try {
      ensureVaultDir();
      const updatedAt = new Date().toISOString();
      const serialized = JSON.stringify({updatedAt, state: incomingState});
      const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, serialized, 'utf8');
      fs.renameSync(tmpPath, filePath);
      res.json({
        ok: true,
        updatedAt,
        sizeBytes: Buffer.byteLength(serialized, 'utf8'),
      });
    } catch {
      res.status(500).json({ok: false, error: 'خطا در ذخیره اطلاعات روی سامانه.'});
    }
  });

  app.delete('/api/user-vault/:key', (req: Request, res: Response) => {
    const filePath = resolveVaultFile(req.params.key || '');
    if (!filePath) {
      res.status(400).json({ok: false, error: 'کد همگام‌سازی معتبر نیست.'});
      return;
    }
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      res.json({ok: true});
    } catch {
      res.status(500).json({ok: false, error: 'خطا در حذف نسخه ذخیره‌شده.'});
    }
  });

  // --- Server-Side Admin Username/Password Auth & User/Role Management (scrypt + Bearer token) ---
  const ADMIN_STORE_FILE = path.resolve(DATA_ROOT, 'admin_accounts.json');
  const ENV_ADMIN_USERNAME = (process.env.ADMIN_USERNAME || '').trim() || 'admin';
  const ENV_ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || '').trim();
  const USERNAME_RE = /^[a-zA-Z0-9._-]{3,40}$/;
  const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

  type ManagedRole = 'super_admin' | 'admin' | 'user';
  type ManagedStatus = 'active' | 'suspended';

  interface StoredAccount {
    id: string;
    username: string;
    displayName: string;
    email: string;
    role: ManagedRole;
    status: ManagedStatus;
    storagePreference: 'local' | 'server';
    passwordSalt: string;
    passwordHash: string;
    createdAt: string;
    updatedAt: string;
    lastLoginAt: string;
  }

  interface StoredAuditEntry {
    id: string;
    actorUsername: string;
    action:
      | 'setup_super_admin'
      | 'create_user'
      | 'promote_admin'
      | 'demote_admin'
      | 'suspend_user'
      | 'activate_user'
      | 'reset_password'
      | 'change_own_password'
      | 'update_profile'
      | 'delete_user';
    targetUsername: string;
    detail?: string;
    createdAt: string;
  }

  interface AdminStoreData {
    accounts: StoredAccount[];
    auditLogs: StoredAuditEntry[];
  }

  interface AdminSession {
    accountId: string;
    username: string;
    displayName: string;
    email: string;
    role: 'super_admin' | 'admin';
    isEnvAdmin: boolean;
    expiresAt: number;
  }

  const adminSessions = new Map<string, AdminSession>();
  const loginFailures = new Map<string, {count: number; resetAt: number}>();

  function hashPasswordScrypt(password: string): {salt: string; hash: string} {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    return {salt, hash};
  }

  function verifyPasswordScrypt(password: string, salt: string, expectedHex: string): boolean {
    try {
      const derived = crypto.scryptSync(password, salt, 64);
      const expected = Buffer.from(expectedHex, 'hex');
      return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  function timingSafeStringEqual(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    const len = Math.max(bufA.length, bufB.length);
    const padA = Buffer.alloc(len);
    const padB = Buffer.alloc(len);
    bufA.copy(padA);
    bufB.copy(padB);
    return bufA.length === bufB.length && crypto.timingSafeEqual(padA, padB);
  }

  function loadAdminStore(): AdminStoreData {
    try {
      if (!ADMIN_STORE_FILE.startsWith(DATA_ROOT + path.sep)) {
        return {accounts: [], auditLogs: []};
      }
      if (!fs.existsSync(ADMIN_STORE_FILE)) {
        return {accounts: [], auditLogs: []};
      }
      const parsed = JSON.parse(fs.readFileSync(ADMIN_STORE_FILE, 'utf8')) as Partial<AdminStoreData>;
      return {
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
    } catch {
      return {accounts: [], auditLogs: []};
    }
  }

  function saveAdminStore(store: AdminStoreData): void {
    if (!ADMIN_STORE_FILE.startsWith(DATA_ROOT + path.sep)) {
      throw new Error('invalid_store_path');
    }
    if (!fs.existsSync(DATA_ROOT)) {
      fs.mkdirSync(DATA_ROOT, {recursive: true});
    }
    const serialized = JSON.stringify(
      {
        accounts: store.accounts,
        auditLogs: store.auditLogs.slice(0, 120),
      },
      null,
      2,
    );
    const tmp = `${ADMIN_STORE_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmp, serialized, 'utf8');
    fs.renameSync(tmp, ADMIN_STORE_FILE);
  }

  function toPublicAccount(acc: StoredAccount) {
    return {
      id: acc.id,
      username: acc.username,
      displayName: acc.displayName,
      email: acc.email,
      role: acc.role,
      status: acc.status,
      storagePreference: acc.storagePreference || 'local',
      createdAt: acc.createdAt,
      updatedAt: acc.updatedAt,
      lastLoginAt: acc.lastLoginAt,
    };
  }

  function issueAdminSession(session: Omit<AdminSession, 'expiresAt'>): string {
    const token = crypto.randomBytes(32).toString('hex');
    adminSessions.set(token, {...session, expiresAt: Date.now() + SESSION_TTL_MS});
    return token;
  }

  function readBearerToken(req: Request): string {
    const authHeader = String(req.headers.authorization || '');
    if (!authHeader.startsWith('Bearer ')) return '';
    return authHeader.slice(7).trim();
  }

  function getActiveAdminSession(req: Request): AdminSession | null {
    const token = readBearerToken(req);
    if (!token) return null;
    const session = adminSessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      adminSessions.delete(token);
      return null;
    }
    if (!session.isEnvAdmin) {
      const store = loadAdminStore();
      const live = store.accounts.find((a) => a.id === session.accountId);
      if (!live || live.status === 'suspended' || live.role === 'user') {
        adminSessions.delete(token);
        return null;
      }
      session.displayName = live.displayName;
      session.email = live.email;
      session.role = live.role === 'super_admin' ? 'super_admin' : 'admin';
    }
    return session;
  }

  function revokeSessionsForAccount(accountId: string): void {
    for (const [tok, sess] of adminSessions.entries()) {
      if (sess.accountId === accountId) adminSessions.delete(tok);
    }
  }

  function addAuditEntry(
    store: AdminStoreData,
    actorUsername: string,
    action: StoredAuditEntry['action'],
    targetUsername: string,
    detail?: string,
  ): void {
    store.auditLogs.unshift({
      id: `aud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      actorUsername,
      action,
      targetUsername,
      detail,
      createdAt: new Date().toISOString(),
    });
  }

  function checkRateLimit(ip: string): boolean {
    const now = Date.now();
    const rec = loginFailures.get(ip);
    if (!rec || now > rec.resetAt) return true;
    return rec.count < 10;
  }

  function recordLoginFailure(ip: string): void {
    const now = Date.now();
    const rec = loginFailures.get(ip);
    if (!rec || now > rec.resetAt) {
      loginFailures.set(ip, {count: 1, resetAt: now + 15 * 60 * 1000});
    } else {
      rec.count += 1;
    }
  }

  function clearLoginFailures(ip: string): void {
    loginFailures.delete(ip);
  }

  function hasAnyClaimedAdmin(store: AdminStoreData): boolean {
    return store.accounts.some((a) => a.role === 'super_admin' || a.role === 'admin');
  }

  app.get('/api/admin-auth/status', (req: Request, res: Response) => {
    const store = loadAdminStore();
    const session = getActiveAdminSession(req);
    const envOverride = Boolean(ENV_ADMIN_PASSWORD);
    res.json({
      ok: true,
      envOverride,
      needsSetup: !envOverride && !hasAnyClaimedAdmin(store),
      authenticated: Boolean(session),
      currentAdmin: session
        ? {
            id: session.accountId,
            username: session.username,
            displayName: session.displayName,
            email: session.email,
            role: session.role,
            isEnvAdmin: session.isEnvAdmin,
          }
        : null,
    });
  });

  app.post('/api/admin-auth/setup', (req: Request, res: Response) => {
    if (ENV_ADMIN_PASSWORD) {
      res.status(409).json({
        ok: false,
        error: 'نام کاربری و رمز عبور مدیر از طریق تنظیمات سرور (Secrets) تعریف شده است.',
      });
      return;
    }
    const store = loadAdminStore();
    if (hasAnyClaimedAdmin(store)) {
      res.status(409).json({
        ok: false,
        error: 'حساب ادمین اصلی قبلاً راه‌اندازی شده است. لطفاً با نام کاربری و کلمه عبور وارد شوید.',
      });
      return;
    }

    const username = sanitizeText(req.body?.username, 40).toLowerCase();
    const displayName = sanitizeText(req.body?.displayName, 80) || 'مدیر اصلی آرامش';
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!USERNAME_RE.test(username)) {
      res.status(400).json({
        ok: false,
        error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر انگلیسی، عدد یا . _ - باشد.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'کلمه عبور باید حداقل ۶ کاراکتر باشد.',
      });
      return;
    }

    const now = new Date().toISOString();
    const {salt, hash} = hashPasswordScrypt(password);
    const superAdmin: StoredAccount = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      username,
      displayName,
      email,
      role: 'super_admin',
      status: 'active',
      storagePreference: 'server',
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    store.accounts.unshift(superAdmin);
    addAuditEntry(store, username, 'setup_super_admin', username, 'راه‌اندازی اولیه حساب ادمین اصلی');
    saveAdminStore(store);

    const token = issueAdminSession({
      accountId: superAdmin.id,
      username: superAdmin.username,
      displayName: superAdmin.displayName,
      email: superAdmin.email,
      role: 'super_admin',
      isEnvAdmin: false,
    });

    res.status(201).json({
      ok: true,
      token,
      currentAdmin: {
        id: superAdmin.id,
        username: superAdmin.username,
        displayName: superAdmin.displayName,
        email: superAdmin.email,
        role: superAdmin.role,
        isEnvAdmin: false,
      },
    });
  });

  app.post('/api/admin-auth/login', (req: Request, res: Response) => {
    const clientIp =
      String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket.remoteAddress ||
      'local';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'تعداد تلاش‌های ناموفق زیاد بود. لطفاً چند دقیقه دیگر دوباره تلاش کنید.',
      });
      return;
    }

    const username = sanitizeText(req.body?.username, 40).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password) {
      res.status(400).json({ok: false, error: 'نام کاربری و کلمه عبور را وارد کنید.'});
      return;
    }

    // 1. Check authoritative env override first when configured
    if (ENV_ADMIN_PASSWORD) {
      const userOk = timingSafeStringEqual(username, ENV_ADMIN_USERNAME.toLowerCase());
      const passOk = timingSafeStringEqual(password, ENV_ADMIN_PASSWORD);
      if (userOk && passOk) {
        clearLoginFailures(clientIp);
        const token = issueAdminSession({
          accountId: 'env_super_admin',
          username: ENV_ADMIN_USERNAME.toLowerCase(),
          displayName: 'ادمین اصلی سرور',
          email: '',
          role: 'super_admin',
          isEnvAdmin: true,
        });
        res.json({
          ok: true,
          token,
          currentAdmin: {
            id: 'env_super_admin',
            username: ENV_ADMIN_USERNAME.toLowerCase(),
            displayName: 'ادمین اصلی سرور',
            email: '',
            role: 'super_admin',
            isEnvAdmin: true,
          },
        });
        return;
      }
    }

    // 2. Check server-persisted accounts store
    const store = loadAdminStore();
    const account = store.accounts.find((a) => a.username === username);
    if (!account || !verifyPasswordScrypt(password, account.passwordSalt, account.passwordHash)) {
      recordLoginFailure(clientIp);
      res.status(401).json({ok: false, error: 'نام کاربری یا کلمه عبور نادرست است.'});
      return;
    }
    if (account.status === 'suspended') {
      res.status(403).json({ok: false, error: 'این حساب کاربری موقتاً تعلیق شده است.'});
      return;
    }
    if (account.role !== 'admin' && account.role !== 'super_admin') {
      res.status(403).json({
        ok: false,
        error: 'این حساب نقش ادمین ندارد و مجاز به ورود به داشبورد ادمین نیست.',
      });
      return;
    }

    clearLoginFailures(clientIp);
    account.lastLoginAt = new Date().toISOString();
    account.updatedAt = account.lastLoginAt;
    saveAdminStore(store);

    const token = issueAdminSession({
      accountId: account.id,
      username: account.username,
      displayName: account.displayName,
      email: account.email,
      role: account.role,
      isEnvAdmin: false,
    });

    res.json({
      ok: true,
      token,
      currentAdmin: {
        id: account.id,
        username: account.username,
        displayName: account.displayName,
        email: account.email,
        role: account.role,
        isEnvAdmin: false,
      },
    });
  });

  app.post('/api/admin-auth/logout', (req: Request, res: Response) => {
    const token = readBearerToken(req);
    if (token) adminSessions.delete(token);
    res.json({ok: true});
  });

  app.post('/api/admin-auth/change-password', (req: Request, res: Response) => {
    const session = getActiveAdminSession(req);
    if (!session) {
      res.status(401).json({ok: false, error: 'لطفاً ابتدا وارد داشبورد ادمین شوید.'});
      return;
    }
    if (session.isEnvAdmin) {
      res.status(400).json({
        ok: false,
        error: 'رمز ادمین سرور باید از طریق تنظیمات Secrets تغییر داده شود.',
      });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ok: false, error: 'کلمه عبور جدید باید حداقل ۶ کاراکتر باشد.'});
      return;
    }

    const store = loadAdminStore();
    const account = store.accounts.find((a) => a.id === session.accountId);
    if (!account) {
      res.status(404).json({ok: false, error: 'حساب کاربری پیدا نشد.'});
      return;
    }
    if (!verifyPasswordScrypt(currentPassword, account.passwordSalt, account.passwordHash)) {
      res.status(401).json({ok: false, error: 'کلمه عبور فعلی نادرست است.'});
      return;
    }

    const {salt, hash} = hashPasswordScrypt(newPassword);
    account.passwordSalt = salt;
    account.passwordHash = hash;
    account.updatedAt = new Date().toISOString();
    addAuditEntry(store, session.username, 'change_own_password', account.username);
    saveAdminStore(store);

    res.json({ok: true});
  });

  app.get('/api/admin-users', (req: Request, res: Response) => {
    const session = getActiveAdminSession(req);
    if (!session) {
      res.status(401).json({ok: false, error: 'لطفاً ابتدا با نام کاربری و کلمه عبور ادمین وارد شوید.'});
      return;
    }
    const store = loadAdminStore();
    res.json({
      ok: true,
      users: store.accounts.map(toPublicAccount),
      auditLogs: store.auditLogs.slice(0, 50),
    });
  });

  app.post('/api/admin-users', (req: Request, res: Response) => {
    const session = getActiveAdminSession(req);
    if (!session) {
      res.status(401).json({ok: false, error: 'دسترسی غیرمجاز.'});
      return;
    }
    const username = sanitizeText(req.body?.username, 40).toLowerCase();
    const displayName = sanitizeText(req.body?.displayName, 80);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const role: 'admin' | 'user' = req.body?.role === 'admin' ? 'admin' : 'user';
    const storagePreference: 'local' | 'server' =
      req.body?.storagePreference === 'server' ? 'server' : 'local';

    if (!USERNAME_RE.test(username)) {
      res.status(400).json({
        ok: false,
        error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر انگلیسی، عدد یا . _ - باشد.',
      });
      return;
    }
    if (!displayName) {
      res.status(400).json({ok: false, error: 'نام نمایشی الزامی است.'});
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ok: false, error: 'کلمه عبور باید حداقل ۶ کاراکتر باشد.'});
      return;
    }

    const store = loadAdminStore();
    if (store.accounts.some((a) => a.username === username)) {
      res.status(409).json({ok: false, error: 'این نام کاربری قبلاً ثبت شده است.'});
      return;
    }

    const now = new Date().toISOString();
    const {salt, hash} = hashPasswordScrypt(password);
    const created: StoredAccount = {
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      username,
      displayName,
      email,
      role,
      status: 'active',
      storagePreference,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };

    store.accounts.unshift(created);
    addAuditEntry(
      store,
      session.username,
      'create_user',
      username,
      role === 'admin' ? 'ایجاد حساب ادمین جدید' : 'ایجاد حساب کاربر جدید',
    );
    saveAdminStore(store);

    res.status(201).json({ok: true, user: toPublicAccount(created)});
  });

  app.patch('/api/admin-users/:id', (req: Request, res: Response) => {
    const session = getActiveAdminSession(req);
    if (!session) {
      res.status(401).json({ok: false, error: 'دسترسی غیرمجاز.'});
      return;
    }
    const targetId = sanitizeText(req.params.id, 64);
    const store = loadAdminStore();
    const target = store.accounts.find((a) => a.id === targetId);
    if (!target) {
      res.status(404).json({ok: false, error: 'کاربر پیدا نشد.'});
      return;
    }

    const isSelf = target.id === session.accountId;
    const isSuper = target.role === 'super_admin';

    if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
      target.displayName = sanitizeText(req.body.displayName, 80);
      addAuditEntry(store, session.username, 'update_profile', target.username, 'ویرایش نام نمایشی');
    }
    if (typeof req.body?.email === 'string') {
      target.email = sanitizeText(req.body.email, 160).toLowerCase();
    }
    if (req.body?.storagePreference === 'local' || req.body?.storagePreference === 'server') {
      target.storagePreference = req.body.storagePreference;
    }

    if (req.body?.role === 'admin' || req.body?.role === 'user') {
      const nextRole = req.body.role as 'admin' | 'user';
      if (isSuper && nextRole !== 'admin') {
        res.status(403).json({ok: false, error: 'نقش ادمین اصلی قابل لغو نیست.'});
        return;
      }
      if (isSelf && nextRole === 'user') {
        res.status(403).json({ok: false, error: 'نمی‌توانید دسترسی ادمین خودتان را بردارید.'});
        return;
      }
      if (target.role !== nextRole && !isSuper) {
        target.role = nextRole;
        if (nextRole === 'user') revokeSessionsForAccount(target.id);
        addAuditEntry(
          store,
          session.username,
          nextRole === 'admin' ? 'promote_admin' : 'demote_admin',
          target.username,
        );
      }
    }

    if (req.body?.status === 'active' || req.body?.status === 'suspended') {
      const nextStatus = req.body.status as ManagedStatus;
      if ((isSuper || isSelf) && nextStatus === 'suspended') {
        res.status(403).json({ok: false, error: 'امکان تعلیق این حساب وجود ندارد.'});
        return;
      }
      if (target.status !== nextStatus) {
        target.status = nextStatus;
        if (nextStatus === 'suspended') revokeSessionsForAccount(target.id);
        addAuditEntry(
          store,
          session.username,
          nextStatus === 'suspended' ? 'suspend_user' : 'activate_user',
          target.username,
        );
      }
    }

    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 6 || req.body.newPassword.length > 128) {
        res.status(400).json({ok: false, error: 'کلمه عبور جدید باید حداقل ۶ کاراکتر باشد.'});
        return;
      }
      const {salt, hash} = hashPasswordScrypt(req.body.newPassword);
      target.passwordSalt = salt;
      target.passwordHash = hash;
      addAuditEntry(store, session.username, 'reset_password', target.username);
    }

    target.updatedAt = new Date().toISOString();
    saveAdminStore(store);

    res.json({ok: true, user: toPublicAccount(target)});
  });

  app.delete('/api/admin-users/:id', (req: Request, res: Response) => {
    const session = getActiveAdminSession(req);
    if (!session) {
      res.status(401).json({ok: false, error: 'دسترسی غیرمجاز.'});
      return;
    }
    const targetId = sanitizeText(req.params.id, 64);
    const store = loadAdminStore();
    const idx = store.accounts.findIndex((a) => a.id === targetId);
    if (idx === -1) {
      res.status(404).json({ok: false, error: 'کاربر پیدا نشد.'});
      return;
    }
    const target = store.accounts[idx];
    if (target.role === 'super_admin') {
      res.status(403).json({ok: false, error: 'حساب ادمین اصلی قابل حذف نیست.'});
      return;
    }
    if (target.id === session.accountId) {
      res.status(403).json({ok: false, error: 'نمی‌توانید حساب خودتان را حذف کنید.'});
      return;
    }

    store.accounts.splice(idx, 1);
    revokeSessionsForAccount(target.id);
    addAuditEntry(store, session.username, 'delete_user', target.username);
    saveAdminStore(store);

    res.json({ok: true});
  });

  // Eitaa Mini App: HMAC-SHA256 validation per AuthorizationViaHash docs
  app.post('/api/eitaa/validate-init-data', (req: Request, res: Response) => {
    if (!EITAA_BOT_TOKEN) {
      res.json({ok: false, configured: false, valid: false, reason: 'token_not_configured'});
      return;
    }
    const initData = sanitizeText(req.body?.initData, 4096);
    const result = verifyEitaaInitData(initData);
    res.json({
      ok: result.valid,
      configured: true,
      valid: result.valid,
      expired: result.expired,
      authDate: result.authDate,
      userId: result.userId,
      user: result.user,
      chatType: result.chatType,
      startParam: result.startParam,
      reason: result.reason,
    });
  });

  // Eitaa Mini App: One-time hash verification proxy per ValidateHash docs
  app.post('/api/eitaa/verify-hash', async (req: Request, res: Response) => {
    if (!EITAA_BOT_TOKEN) {
      res.json({ok: false, configured: false, valid: false, reason: 'token_not_configured'});
      return;
    }
    const hash = sanitizeText(req.body?.hash, 128);
    if (!/^[a-fA-F0-9]{16,128}$/.test(hash)) {
      res.status(400).json({ok: false, configured: true, valid: false, reason: 'invalid_hash'});
      return;
    }
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const clientIp = forwarded || req.socket.remoteAddress || '0.0.0.0';
    try {
      const upstream = await fetch('https://eitaayar.ir/api/app/verify', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({token: EITAA_BOT_TOKEN, hash, ip: clientIp}),
      });
      const data = (await upstream.json().catch(() => ({}))) as {ok?: boolean};
      res.json({ok: Boolean(data.ok), configured: true, valid: Boolean(data.ok)});
    } catch {
      res.status(502).json({ok: false, configured: true, valid: false, reason: 'upstream_error'});
    }
  });

  // Eitaa Mini App: Authenticated welcome/reminder message sender per SendMassage docs
  app.post('/api/eitaa/send-message', async (req: Request, res: Response) => {
    if (!EITAA_BOT_TOKEN) {
      res.json({ok: false, configured: false, reason: 'token_not_configured'});
      return;
    }
    const initData = sanitizeText(req.body?.initData, 4096);
    const check = verifyEitaaInitData(initData);
    if (!check.valid || !check.userId) {
      res.status(401).json({ok: false, configured: true, reason: check.reason || 'unauthorized'});
      return;
    }
    const requestedChatId = Number(req.body?.chatId);
    if (Number.isFinite(requestedChatId) && Math.trunc(requestedChatId) !== check.userId) {
      res.status(403).json({ok: false, configured: true, reason: 'chat_id_mismatch'});
      return;
    }
    const text = sanitizeText(req.body?.text, 1500);
    if (!text) {
      res.status(400).json({ok: false, configured: true, reason: 'empty_text'});
      return;
    }
    try {
      const upstream = await fetch('https://eitaayar.ir/api/app/sendMessage', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          token: EITAA_BOT_TOKEN,
          chat_id: check.userId,
          text,
        }),
      });
      const data = (await upstream.json().catch(() => ({}))) as {ok?: boolean};
      res.json({ok: Boolean(data.ok), configured: true});
    } catch {
      res.status(502).json({ok: false, configured: true, reason: 'upstream_error'});
    }
  });

  // ---------- Real Zarinpal v4 Payment Gateway (Sandbox by default, Production when ZARINPAL_MODE=production) ----------
  const ZARINPAL_MODE =
    (process.env.ZARINPAL_MODE || '').trim().toLowerCase() === 'production'
      ? 'production'
      : 'sandbox';
  const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const rawZarinpalMerchantId = (process.env.ZARINPAL_MERCHANT_ID || '').trim();
  const ZARINPAL_MERCHANT_ID = UUID_REGEX.test(rawZarinpalMerchantId)
    ? rawZarinpalMerchantId
    : ZARINPAL_MODE === 'sandbox'
    ? crypto.randomUUID()
    : '';
  const ZARINPAL_API_BASE =
    ZARINPAL_MODE === 'production'
      ? 'https://payment.zarinpal.com/pg/v4/payment'
      : 'https://sandbox.zarinpal.com/pg/v4/payment';
  const ZARINPAL_STARTPAY_BASE =
    ZARINPAL_MODE === 'production'
      ? 'https://www.zarinpal.com/pg/StartPay'
      : 'https://sandbox.zarinpal.com/pg/StartPay';

  const KAVENEGAR_API_KEY = (process.env.KAVENEGAR_API_KEY || '').trim();
  const KAVENEGAR_SENDER = (process.env.KAVENEGAR_SENDER || '').trim();

  interface ZarinpalPaymentRecord {
    authority: string;
    orderId: string;
    amountToman: number;
    amountRial: number;
    description: string;
    itemTitle: string;
    itemKind: 'booking' | 'companion';
    returnOrigin: string;
    paymentUrl: string;
    mode: 'zarinpal-sandbox' | 'zarinpal-production';
    gatewayLabel: string;
    createdAt: number;
    expiresAt: number;
    status: 'pending' | 'success' | 'failed' | 'cancelled';
    trackingCode?: string;
    cardPan?: string;
    cardHash?: string;
    fee?: number;
    verifiedAt?: string;
    errorMessage?: string;
  }

  const pendingPayments = new Map<string, ZarinpalPaymentRecord>();

  function cleanupExpiredPayments() {
    const now = Date.now();
    for (const [k, v] of pendingPayments.entries()) {
      if (now - v.createdAt > 2 * 60 * 60 * 1000) {
        pendingPayments.delete(k);
      }
    }
  }

  function isValidIranMobile(raw: string): boolean {
    return /^09\d{9}$/.test(raw);
  }

  async function verifyWithZarinpal(record: ZarinpalPaymentRecord): Promise<ZarinpalPaymentRecord> {
    if (record.status === 'success') return record;
    const zpVerify = await fetch(`${ZARINPAL_API_BASE}/verify.json`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: 'application/json'},
      body: JSON.stringify({
        merchant_id: ZARINPAL_MERCHANT_ID,
        amount: record.amountRial,
        authority: record.authority,
      }),
    });
    const vData = (await zpVerify.json().catch(() => ({}))) as {
      data?: {
        code?: number;
        message?: string;
        ref_id?: number | string;
        card_pan?: string;
        card_hash?: string;
        fee?: number;
      };
      errors?: {code?: number; message?: string} | Array<{message?: string}>;
    };
    const code = Number(vData?.data?.code || 0);
    if (code === 100 || code === 101) {
      record.status = 'success';
      record.trackingCode = String(vData.data?.ref_id || '');
      record.cardPan = vData.data?.card_pan || '';
      record.cardHash = vData.data?.card_hash || '';
      record.fee = typeof vData.data?.fee === 'number' ? vData.data.fee : 0;
      record.verifiedAt = new Date().toISOString();
      record.errorMessage = undefined;
      return record;
    }

    const errMsg = Array.isArray(vData?.errors)
      ? vData.errors[0]?.message
      : vData?.errors?.message || vData?.data?.message;
    record.errorMessage = errMsg || 'پرداخت هنوز در درگاه زرین‌پال تکمیل نشده است.';
    return record;
  }

  app.get('/api/payments/status', (_req: Request, res: Response) => {
    res.json({
      zarinpalSandboxConfigured: ZARINPAL_MODE === 'sandbox' && Boolean(ZARINPAL_MERCHANT_ID),
      zarinpalProductionConfigured: ZARINPAL_MODE === 'production' && Boolean(ZARINPAL_MERCHANT_ID),
      zarinpalMode: ZARINPAL_MODE,
      eitaaTokenConfigured: Boolean(EITAA_BOT_TOKEN),
      smsConfigured: Boolean(KAVENEGAR_API_KEY),
    });
  });

  app.post('/api/payments/request', async (req: Request, res: Response) => {
    cleanupExpiredPayments();
    if (!ZARINPAL_MERCHANT_ID) {
      res.status(503).json({
        ok: false,
        error: 'شناسه پذیرنده زرین‌پال روی سرور تنظیم نشده است.',
      });
      return;
    }

    const amountToman = Math.round(Number(req.body?.amountToman) || 0);
    const amountRial = amountToman * 10;
    const description = sanitizeText(req.body?.description, 240) || 'پرداخت آرامش';
    const itemTitle = sanitizeText(req.body?.itemTitle, 160) || description;
    const itemKind = req.body?.itemKind === 'companion' ? 'companion' : 'booking';
    const rawMobile = sanitizeText(req.body?.mobile, 20).replace(/\D/g, '');
    const clientOrigin = sanitizeText(req.body?.callbackOrigin, 300).replace(/\/+$/, '');
    const envAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    const returnOrigin = /^https?:\/\//i.test(clientOrigin)
      ? clientOrigin
      : /^https?:\/\//i.test(envAppUrl)
      ? envAppUrl
      : `http://localhost:${PORT}`;

    if (!Number.isFinite(amountToman) || amountToman < 1000 || amountToman > 100_000_000) {
      res.status(400).json({ok: false, error: 'مبلغ پرداخت باید حداقل ۱٬۰۰۰ تومان باشد.'});
      return;
    }

    const orderId = `ARM-${Date.now().toString(36).toUpperCase()}-${crypto.randomInt(1000, 9999)}`;
    const callbackUrl = `${returnOrigin}/api/payments/callback?order_id=${encodeURIComponent(orderId)}`;
    const gatewayLabel =
      ZARINPAL_MODE === 'production' ? 'درگاه زرین‌پال' : 'درگاه آزمایشی زرین‌پال';

    try {
      const zpRes = await fetch(`${ZARINPAL_API_BASE}/request.json`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', Accept: 'application/json'},
        body: JSON.stringify({
          merchant_id: ZARINPAL_MERCHANT_ID,
          amount: amountRial,
          description,
          callback_url: callbackUrl,
          metadata: {
            order_id: orderId,
            ...(isValidIranMobile(rawMobile) ? {mobile: rawMobile} : {}),
          },
        }),
      });
      const zpData = (await zpRes.json().catch(() => ({}))) as {
        data?: {code?: number; authority?: string; fee?: number};
        errors?: {code?: number; message?: string} | Array<{message?: string}>;
      };
      const authority = zpData?.data?.authority;
      if (zpData?.data?.code !== 100 || typeof authority !== 'string' || authority.length < 5) {
        const errMsg = Array.isArray(zpData?.errors)
          ? zpData.errors[0]?.message
          : zpData?.errors?.message;
        res.status(502).json({
          ok: false,
          error: errMsg || 'درگاه زرین‌پال درخواست پرداخت را نپذیرفت.',
        });
        return;
      }

      const now = Date.now();
      const paymentUrl = `${ZARINPAL_STARTPAY_BASE}/${encodeURIComponent(authority)}`;
      const record: ZarinpalPaymentRecord = {
        authority,
        orderId,
        amountToman,
        amountRial,
        description,
        itemTitle,
        itemKind,
        returnOrigin,
        paymentUrl,
        mode: ZARINPAL_MODE === 'production' ? 'zarinpal-production' : 'zarinpal-sandbox',
        gatewayLabel,
        createdAt: now,
        expiresAt: now + 15 * 60 * 1000,
        status: 'pending',
        fee: typeof zpData.data?.fee === 'number' ? zpData.data.fee : 0,
      };
      pendingPayments.set(authority, record);

      res.json({
        ok: true,
        mode: record.mode,
        authority,
        orderId,
        gateway: 'zarinpal',
        gatewayLabel,
        amountToman,
        paymentUrl,
        callbackUrl,
        expiresAt: record.expiresAt,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'ارتباط با سرور زرین‌پال برقرار نشد. لطفاً لحظاتی دیگر دوباره تلاش کن.',
      });
    }
  });

  // Real Zarinpal callback URL — Zarinpal redirects here with ?Authority=...&Status=OK|NOK
  app.get('/api/payments/callback', async (req: Request, res: Response) => {
    const authority = sanitizeText(req.query.Authority, 128);
    const zpStatus = sanitizeText(req.query.Status, 16).toUpperCase();
    const record = pendingPayments.get(authority);

    if (!record) {
      res.redirect(`/?payment_status=failed&authority=${encodeURIComponent(authority)}`);
      return;
    }

    if (zpStatus !== 'OK') {
      record.status = 'cancelled';
      record.verifiedAt = new Date().toISOString();
      const qs = new URLSearchParams({
        payment_status: 'cancelled',
        authority: record.authority,
        order_id: record.orderId,
        item_kind: record.itemKind,
      });
      res.redirect(`/?${qs.toString()}`);
      return;
    }

    try {
      await verifyWithZarinpal(record);
      const qs = new URLSearchParams({
        payment_status: record.status === 'success' ? 'success' : 'failed',
        authority: record.authority,
        order_id: record.orderId,
        item_kind: record.itemKind,
        amount: String(record.amountToman),
        ...(record.trackingCode ? {ref_id: record.trackingCode} : {}),
        ...(record.cardPan ? {card_pan: record.cardPan} : {}),
      });
      res.redirect(`/?${qs.toString()}`);
    } catch {
      record.status = 'failed';
      const qs = new URLSearchParams({
        payment_status: 'failed',
        authority: record.authority,
        order_id: record.orderId,
        item_kind: record.itemKind,
      });
      res.redirect(`/?${qs.toString()}`);
    }
  });

  // Polling / manual verify check against Zarinpal v4 API
  app.get('/api/payments/check/:authority', async (req: Request, res: Response) => {
    const authority = sanitizeText(req.params.authority, 128);
    const record = pendingPayments.get(authority);
    if (!record) {
      res.status(404).json({ok: false, status: 'not_found', error: 'شناسه پرداخت پیدا نشد.'});
      return;
    }
    if (record.status === 'pending' && req.query.verify === '1') {
      try {
        await verifyWithZarinpal(record);
      } catch {
        // keep pending with honest message
      }
    }
    res.json({
      ok: record.status === 'success',
      status: record.status,
      authority: record.authority,
      orderId: record.orderId,
      trackingCode: record.trackingCode || '',
      cardPan: record.cardPan || '',
      fee: record.fee || 0,
      amountToman: record.amountToman,
      gateway: 'zarinpal',
      gatewayLabel: record.gatewayLabel,
      mode: record.mode,
      verifiedAt: record.verifiedAt || null,
      error: record.status === 'pending' ? record.errorMessage || null : null,
    });
  });

  app.post('/api/payments/verify', async (req: Request, res: Response) => {
    const authority = sanitizeText(req.body?.authority, 128);
    const record = pendingPayments.get(authority);
    if (!record) {
      res.status(404).json({ok: false, error: 'شناسه پرداخت پیدا نشد یا منقضی شده است.'});
      return;
    }
    if (req.body?.outcome === 'CANCEL') {
      if (record.status === 'pending') {
        record.status = 'cancelled';
        record.verifiedAt = new Date().toISOString();
      }
      res.json({
        ok: false,
        status: 'cancelled',
        authority: record.authority,
        orderId: record.orderId,
        trackingCode: '',
        amountToman: record.amountToman,
        gateway: 'zarinpal',
        gatewayLabel: record.gatewayLabel,
        mode: record.mode,
        verifiedAt: record.verifiedAt,
      });
      return;
    }

    try {
      await verifyWithZarinpal(record);
      res.json({
        ok: record.status === 'success',
        status: record.status,
        authority: record.authority,
        orderId: record.orderId,
        trackingCode: record.trackingCode || '',
        cardPan: record.cardPan || '',
        fee: record.fee || 0,
        amountToman: record.amountToman,
        gateway: 'zarinpal',
        gatewayLabel: record.gatewayLabel,
        mode: record.mode,
        verifiedAt: record.verifiedAt || null,
        error: record.status !== 'success' ? record.errorMessage || 'پرداخت هنوز تأیید نشده است.' : null,
      });
    } catch {
      res.status(502).json({
        ok: false,
        status: 'pending',
        error: 'ارتباط با زرین‌پال برای استعلام پرداخت برقرار نشد.',
      });
    }
  });

  // Multi-channel post-payment notification dispatch (Eitaa Bot API + Kavenegar SMS)
  app.post('/api/notifications/dispatch', async (req: Request, res: Response) => {
    const message = sanitizeText(req.body?.message, 1200);
    const mobile = sanitizeText(req.body?.mobile, 20).replace(/\D/g, '');
    const initData = sanitizeText(req.body?.initData, 4096);
    const channels = req.body?.channels && typeof req.body.channels === 'object' ? req.body.channels : {};
    const wantEitaa = Boolean((channels as {eitaa?: boolean}).eitaa);
    const wantSms = Boolean((channels as {sms?: boolean}).sms);

    if (!message) {
      res.status(400).json({ok: false, error: 'متن پیام اطلاع‌رسانی خالی است.'});
      return;
    }

    const report: {
      eitaa: {requested: boolean; status: 'sent' | 'simulated' | 'not_configured' | 'failed'; detail: string};
      sms: {requested: boolean; status: 'sent' | 'simulated' | 'invalid_mobile' | 'not_configured' | 'failed'; detail: string};
    } = {
      eitaa: {requested: wantEitaa, status: 'simulated', detail: ''},
      sms: {requested: wantSms, status: 'simulated', detail: ''},
    };

    // 1. Eitaa Bot API dispatch (real when EITAA_BOT_TOKEN + valid initData exist)
    if (wantEitaa) {
      if (!EITAA_BOT_TOKEN) {
        report.eitaa = {
          requested: true,
          status: 'not_configured',
          detail: 'ارسال خودکار در ایتا نیازمند تنظیم توکن ربات در سرور است؛ متن پیام برای ارسال دستی/اشتراک در ایتا آماده شد.',
        };
      } else if (!initData) {
        report.eitaa = {
          requested: true,
          status: 'simulated',
          detail: 'خارج از محیط مینی‌اپ ایتا هستید؛ می‌توانید با دکمه «ارسال در ایتا» رسید را بفرستید.',
        };
      } else {
        const check = verifyEitaaInitData(initData);
        if (!check.valid || !check.userId) {
          report.eitaa = {
            requested: true,
            status: 'failed',
            detail: 'هویت کاربر ایتا تأیید نشد.',
          };
        } else {
          try {
            const upstream = await fetch('https://eitaayar.ir/api/app/sendMessage', {
              method: 'POST',
              headers: {'Content-Type': 'application/json'},
              body: JSON.stringify({
                token: EITAA_BOT_TOKEN,
                chat_id: check.userId,
                text: message,
              }),
            });
            const data = (await upstream.json().catch(() => ({}))) as {ok?: boolean};
            report.eitaa = data.ok
              ? {requested: true, status: 'sent', detail: 'رسید با موفقیت به چت ایتای شما ارسال شد.'}
              : {requested: true, status: 'failed', detail: 'سرویس ایتا پاسخ ارسال را تأیید نکرد.'};
          } catch {
            report.eitaa = {
              requested: true,
              status: 'failed',
              detail: 'ارتباط با سرور ایتا برقرار نشد.',
            };
          }
        }
      }
    }

    // 2. SMS dispatch via Kavenegar (real when KAVENEGAR_API_KEY is configured)
    if (wantSms) {
      if (!isValidIranMobile(mobile)) {
        report.sms = {
          requested: true,
          status: 'invalid_mobile',
          detail: 'شماره موبایل معتبر (با شروع ۰۹) برای ارسال پیامک وارد نشده است.',
        };
      } else if (!KAVENEGAR_API_KEY) {
        const masked = `${mobile.slice(0, 4)}***${mobile.slice(-4)}`;
        report.sms = {
          requested: true,
          status: 'not_configured',
          detail: `پیامک آزمایشی برای شماره ${masked} ثبت شد (برای ارسال واقعی اپراتوری، کلید پیامک روی سرور تنظیم شود).`,
        };
      } else {
        try {
          const qs = new URLSearchParams({
            receptor: mobile,
            message,
            ...(KAVENEGAR_SENDER ? {sender: KAVENEGAR_SENDER} : {}),
          });
          const smsRes = await fetch(
            `https://api.kavenegar.com/v1/${encodeURIComponent(KAVENEGAR_API_KEY)}/sms/send.json?${qs.toString()}`,
            {method: 'POST'},
          );
          const smsData = (await smsRes.json().catch(() => ({}))) as {
            return?: {status?: number};
          };
          report.sms =
            smsData?.return?.status === 200
              ? {requested: true, status: 'sent', detail: 'پیامک تأیید به شماره موبایل شما ارسال شد.'}
              : {requested: true, status: 'failed', detail: 'ارسال پیامک توسط سامانه پیامکی تأیید نشد.'};
        } catch {
          report.sms = {
            requested: true,
            status: 'failed',
            detail: 'ارتباط با سامانه پیامکی برقرار نشد.',
          };
        }
      }
    }

    res.json({
      ok: true,
      dispatchedAt: new Date().toISOString(),
      channels: report,
    });
  });

  app.post('/api/companion', async (req: Request, res: Response) => {
    const message = sanitizeText(req.body?.message, 1800);
    const persona = sanitizeText(req.body?.persona, 40) || 'kind-friend';
    const mode = sanitizeText(req.body?.mode, 40) || 'default';
    const memorySummary = sanitizeText(req.body?.memorySummary, 900);
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];

    if (!message) {
      res.status(400).json({error: 'پیام نمی‌تواند خالی باشد.'});
      return;
    }

    if (containsCrisisSignal(message)) {
      res.json({
        reply:
          'متأسفم که الان این‌قدر بهت سخت می‌گذرد. تو تنها نیستی و لازم نیست این لحظه را به تنهایی تحمل کنی. همین حالا با یک انسان متخصص یا یکی از نزدیکانت تماس بگیر:\n• اورژانس اجتماعی: ۱۲۳\n• خط مشاوره بهزیستی: ۱۴۸۰\n• اورژانس پزشکی: ۱۱۵\nاگر الان در خطر فوری هستی، لطفاً سریع به نزدیک‌ترین مرکز درمانی برو یا با یکی از این شماره‌ها تماس بگیر.',
        safetyAlert: true,
        suggestedBreathId: 'calm-46',
      });
      return;
    }

    const systemInstruction =
      getPersonaInstruction(persona, mode) +
      (memorySummary
        ? `\nاطلاعات پس‌زمینه اختیاری از حال اخیر کاربر (فقط اگر طبیعی بود از آن استفاده کن): ${memorySummary}`
        : '');

    const historyText = rawHistory
      .map((item: unknown) => {
        const turn = item as {role?: string; text?: string};
        const text = sanitizeText(turn.text, 600);
        if (!text) return '';
        return `${turn.role === 'assistant' ? 'همراه' : 'کاربر'}: ${text}`;
      })
      .filter(Boolean)
      .join('\n');

    const prompt = historyText
      ? `گفتگوی قبلی:\n${historyText}\n\nپیام جدید کاربر:\n${message}`
      : message;

    const localFallback = () =>
      buildLocalCompanionReply(
        message,
        persona as CompanionPersona,
        mode as CompanionMode,
        memorySummary,
      );

    if (!ai || aiScopeUnavailable) {
      res.json({...localFallback(), source: 'local'});
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        generation_config: {thinking_level: mode === 'hard-decision' ? 'medium' : 'minimal'},
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.json({...localFallback(), source: 'local'});
        return;
      }

      const lower = message.toLowerCase();
      const suggestedBreathId =
        lower.includes('استرس') || lower.includes('اضطراب') || lower.includes('پانیک') || lower.includes('تپش')
          ? 'calm-46'
          : lower.includes('خواب') || lower.includes('بی‌خواب') || mode === 'night-3am'
            ? 'sleep-478'
            : null;

      res.json({reply, safetyAlert: false, suggestedBreathId});
    } catch (err) {
      noteUpstreamError(err);
      res.json({...localFallback(), source: 'local'});
    }
  });

  app.post('/api/tell-me', async (req: Request, res: Response) => {
    const feeling = sanitizeText(req.body?.feeling, 80);
    const situation = sanitizeText(req.body?.situation, 1200);
    const energy = sanitizeText(req.body?.energy, 40) || 'متوسط';

    if (!situation) {
      res.status(400).json({error: 'لطفاً کوتاه بنویس الان چه چیزی در سرت می‌گذرد.'});
      return;
    }

    if (containsCrisisSignal(situation)) {
      res.json({
        safetyAlert: true,
        reflection:
          'شنیدن این درد خیلی سخت است. تو ارزشمند هستی و لازم نیست این بار سنگین را تنها به دوش بکشی. همین حالا با اورژانس اجتماعی (۱۲۳)، خط ۱۴۸۰ یا اورژانس ۱۱۵ تماس بگیر.',
        gentleQuestion: 'آیا الان کسی کنارت هست که بتوانی صدایش را بشنوی یا به او پیام بدهی؟',
        microAction: 'فقط گوشی را در دست بگیر و با ۱۲۳ یا یکی از عزیزانت تماس برقرار کن.',
      });
      return;
    }

    if (!ai || aiScopeUnavailable) {
      res.json({...buildLocalTellMe(feeling, energy, situation), source: 'local'});
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: `احساس الان: ${feeling || 'نامشخص'}\nسطح انرژی: ${energy}\nتوضیح کاربر: ${situation}`,
        system_instruction:
          'تو راهنمای آرام‌بخش فارسی «آرامش» هستی. پاسخ را به صورت JSON دقیق و کوتاه و کاملاً انسانی به فارسی برگردان: یک تأیید و انعکاس همدلانه (reflection)، یک سؤال ملایم برای روشن شدن (gentleQuestion)، و یک اقدام بسیار کوچک ۲ دقیقه‌ای همین الان (microAction).',
        generation_config: {thinking_level: 'minimal'},
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reflection: {type: 'string'},
              gentleQuestion: {type: 'string'},
              microAction: {type: 'string'},
            },
            required: ['reflection', 'gentleQuestion', 'microAction'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({safetyAlert: false, ...parsed});
    } catch (err) {
      noteUpstreamError(err);
      res.json({...buildLocalTellMe(feeling, energy, situation), source: 'local'});
    }
  });

  app.post('/api/taarof', async (req: Request, res: Response) => {
    const scenario = sanitizeText(req.body?.scenario, 1500);
    const relation = sanitizeText(req.body?.relation, 80) || 'آشنا';

    if (!scenario) {
      res.status(400).json({error: 'لطفاً موقعیت یا جمله تعارف را وارد کنید.'});
      return;
    }

    if (!ai || aiScopeUnavailable) {
      res.json({...buildLocalTaarof(relation, scenario), source: 'local'});
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: `رابطه: ${relation}\nموقعیت یا جمله: ${scenario}`,
        system_instruction:
          'تو متخصص فرهنگ ارتباطی ایرانی و نه گفتن محترمانه هستی. موقعیت تعارف را تحلیل کن و به فارسی ساده، طبیعی و روزمره پاسخ JSON بده: culturalInsight (توضیح کوتاه و ساده تعارف و منظور واقعی پشت آن)، softReply (جواب نرم و صمیمی)، balancedReply (جواب متعادل و روشن)، firmReply (جواب محترمانه اما محکم).',
        generation_config: {thinking_level: 'low'},
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              culturalInsight: {type: 'string'},
              softReply: {type: 'string'},
              balancedReply: {type: 'string'},
              firmReply: {type: 'string'},
            },
            required: ['culturalInsight', 'softReply', 'balancedReply', 'firmReply'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      noteUpstreamError(err);
      res.json({...buildLocalTaarof(relation, scenario), source: 'local'});
    }
  });

  app.post('/api/cbt-reframe', async (req: Request, res: Response) => {
    const context = sanitizeText(req.body?.context, 800);
    const thought = sanitizeText(req.body?.thought, 1000);

    if (!thought) {
      res.status(400).json({error: 'لطفاً فکر خودکار خود را بنویسید.'});
      return;
    }

    if (!ai || aiScopeUnavailable) {
      res.json({...buildLocalCbtReframe(context, thought), source: 'local'});
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: `موقعیت: ${context || 'مشخص نشده'}\nفکر خودکار: ${thought}`,
        system_instruction:
          'تو مربی اصلاح فکرهای منفی (CBT) به زبان فارسی ساده و روزمره هستی. با لحن مهربان و واقعی، JSON برگردان شامل: pattern (نام خطای فکری به فارسی ساده)، evidenceCheck (یک سؤال ساده برای بررسی واقعیت)، balancedThought (فکر منطقی‌تر و آرام‌تر)، controlStep (یک کار کوچک که همین الان دست کاربر است).',
        generation_config: {thinking_level: 'low'},
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              pattern: {type: 'string'},
              evidenceCheck: {type: 'string'},
              balancedThought: {type: 'string'},
              controlStep: {type: 'string'},
            },
            required: ['pattern', 'evidenceCheck', 'balancedThought', 'controlStep'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      noteUpstreamError(err);
      res.json({...buildLocalCbtReframe(context, thought), source: 'local'});
    }
  });

  app.post('/api/hafez-reflect', async (req: Request, res: Response) => {
    const title = sanitizeText(req.body?.title, 120);
    const couplet1 = sanitizeText(req.body?.couplet1, 240);
    const couplet2 = sanitizeText(req.body?.couplet2, 240);
    const intention = sanitizeText(req.body?.intention, 500);

    if (!couplet1) {
      res.status(400).json({error: 'اطلاعات شعر کامل نیست.'});
      return;
    }

    if (!ai || aiScopeUnavailable) {
      res.json({...buildLocalHafezReflection(title, intention), source: 'local'});
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: `عنوان: ${title}\nبیت‌ها:\n${couplet1}\n${couplet2}\nنیت کاربر: ${intention || 'آرامش و راهنمایی امروز'}`,
        system_instruction:
          'تو تفسیرگر روان‌شناختی و ساده دیوان حافظ هستی. با لحنی گرم، ساده و امیدوارکننده JSON برگردان شامل: reflection (تفسیر کوتاه و امیدوارکننده مرتبط با نیت کاربر در ۳ جمله)، question (یک سؤال ساده برای فکر کردن)، microAction (یک کار کوچک امروز).',
        generation_config: {thinking_level: 'minimal'},
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              reflection: {type: 'string'},
              question: {type: 'string'},
              microAction: {type: 'string'},
            },
            required: ['reflection', 'question', 'microAction'],
          },
        },
      });
      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json(parsed);
    } catch (err) {
      noteUpstreamError(err);
      res.json({...buildLocalHafezReflection(title, intention), source: 'local'});
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[sokoon] listening on http://localhost:${PORT}`);
  });
}

if (!IS_VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start Sokoon server:', err);
    process.exit(1);
  });
}
