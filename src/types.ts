export type NavTab = 'today' | 'companion' | 'calm' | 'growth' | 'culture' | 'manage';

export type MoodId = string;

export type TriggerTag = string;

export type LifePathId =
  | 'daily'
  | 'new-mom'
  | 'caregiver'
  | 'senior'
  | 'work'
  | 'couple'
  | 'kids'
  | 'grief';

export interface FutureLetter {
  id: string;
  title: string;
  body: string;
  unlockAt: string;
  createdAt: string;
  openedAt?: string;
}

export interface BrainDumpEntry {
  id: string;
  worries: string;
  tomorrowTasks: string;
  createdAt: string;
}

export type MoodValence = 'good' | 'neutral' | 'bad';

export type MoodEnergy = 'low' | 'medium' | 'high';

export interface MoodLogDetails {
  valence?: MoodValence;
  secondaryMoods?: MoodId[];
  intensity?: 1 | 2 | 3 | 4 | 5;
  energy?: MoodEnergy;
  bodySignals?: string[];
  location?: string;
  triggers?: TriggerTag[];
  createdAt?: string;
  loggedAt?: string;
}

export interface MoodEntry {
  id: string;
  mood: MoodId;
  valence?: MoodValence;
  secondaryMoods?: MoodId[];
  intensity?: 1 | 2 | 3 | 4 | 5;
  energy?: MoodEnergy;
  bodySignals?: string[];
  location?: string;
  trigger?: TriggerTag;
  triggers?: TriggerTag[];
  note?: string;
  createdAt: string;
  loggedAt?: string;
}

export interface SleepEntry {
  id: string;
  date: string;
  bedtime: string;
  wakeTime: string;
  durationHours: number;
  quality: 1 | 2 | 3 | 4 | 5;
  note?: string;
  createdAt: string;
}

export interface DiaryEntry {
  id: string;
  title: string;
  body: string;
  mood: MoodId;
  createdAt: string;
}

export interface GoodThingEntry {
  id: string;
  items: string[];
  feelingTag?: string;
  note?: string;
  createdAt: string;
}

export interface WorryItem {
  id: string;
  text: string;
  bucket: 'control' | 'later';
  nextStep?: string;
  resolved?: boolean;
  createdAt: string;
}

export interface CbtEntry {
  id: string;
  context: string;
  thought: string;
  pattern: string;
  evidenceCheck: string;
  balancedThought: string;
  controlStep: string;
  createdAt: string;
}

export interface ScreeningRecord {
  id: string;
  type: 'GAD-7' | 'PHQ-9';
  score: number;
  maxScore: number;
  severity: string;
  createdAt: string;
}

export interface SelfDiscoveryQuiz {
  id: string;
  title: string;
  subtitle: string;
  questions: string[];
  results: Array<{
    maxScore: number;
    label: string;
    summary: string;
    nextStep: string;
  }>;
}

export interface SelfDiscoveryResult {
  id: string;
  quizId: string;
  quizTitle: string;
  score: number;
  maxScore: number;
  label: string;
  summary: string;
  nextStep: string;
  createdAt: string;
}

export interface CustomCopingCard {
  id: string;
  category: string;
  title: string;
  prompt: string;
  step: string;
  isCustom?: boolean;
  linkUrl?: string;
  internalLinkKey?: string;
}

export interface AffirmationItem {
  id: string;
  category: string;
  text: string;
  isCustom?: boolean;
  createdAt?: string;
}

export interface HafezPoem {
  id: number;
  title: string;
  couplet1: string;
  couplet2: string;
  fallbackReflection: string;
  fallbackQuestion: string;
  fallbackMicroAction: string;
}

export interface EstekharehRecord {
  id: string;
  surah: string;
  ayah: string;
  arabicSnippet: string;
  translation: string;
  pageNumber: number;
  resultLevel: 'بسیار خوب' | 'خوب' | 'میانه' | 'بد' | 'بسیار بد';
  summary: string;
  marriageAdvice: string;
  transactionAdvice: string;
}

export type EstekharehOutcome =
  | 'pending'
  | 'consulted'
  | 'done'
  | 'postponed';

export interface EstekharehEntry {
  id: string;
  surah: string;
  ayah: string;
  arabicSnippet?: string;
  translation?: string;
  pageNumber: number;
  resultLevel: 'بسیار خوب' | 'خوب' | 'میانه' | 'بد' | 'بسیار بد';
  summary: string;
  marriageAdvice: string;
  transactionAdvice: string;
  intention?: string;
  note?: string;
  outcome?: EstekharehOutcome;
  favorite?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface HafezFalEntry {
  id: string;
  poemId: number;
  title: string;
  couplet1: string;
  couplet2: string;
  reflection: string;
  question: string;
  microAction: string;
  intention?: string;
  note?: string;
  favorite?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type CompanionPersona = 'kind-friend' | 'calm-counselor' | 'wise-elder';

export type CompanionMode =
  | 'default'
  | 'night-3am'
  | 'just-listen'
  | 'anger-vent'
  | 'hard-decision'
  | 'after-fight';

export type CompanionFontStyle = 'soft' | 'literary' | 'modern';
export type CompanionFontSize = 'normal' | 'large' | 'cozy';
export type CompanionReplyLength = 'short' | 'balanced' | 'deep';
export type CompanionAmbiance = 'mist' | 'linen' | 'sage' | 'dusk';

export interface CompanionPreferences {
  companionName: string;
  userNickname: string;
  fontStyle: CompanionFontStyle;
  fontSize: CompanionFontSize;
  replyLength: CompanionReplyLength;
  ambiance: CompanionAmbiance;
  autoReadReplies: boolean;
  showQuickTopics: boolean;
  showSafetyNote: boolean;
  defaultMode: CompanionMode;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  safetyAlert?: boolean;
  suggestedBreathId?: string | null;
  createdAt: string;
}

export type SoundTrackId =
  | 'rain'
  | 'forest'
  | 'desert'
  | 'sea'
  | 'fire'
  | 'samovar'
  | 'cafe'
  | 'metro';

export interface SoundTrack {
  id: SoundTrackId;
  title: string;
  subtitle: string;
  image?: string;
  tone: string;
}

export interface BreathingPreset {
  id: string;
  title: string;
  subtitle: string;
  phases: Array<{
    label: string;
    seconds: number;
    instruction: string;
    scale: number;
  }>;
  defaultCycles: number;
}

export interface SleepStory {
  id: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  recommendedSound: SoundTrackId;
  paragraphs: string[];
}

export interface GuidedCourse {
  id: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  days: Array<{day: number; title: string; practice: string; durationMin: number}>;
}

export type WellnessPlanKind = 'anxiety' | 'mood' | 'balance';

export interface SevenDayPlanState {
  kind: WellnessPlanKind;
  sourceLabel: string;
  startedAt: string;
  completedDays: number[];
}

export interface MentalHealthTip {
  id: string;
  category: string;
  title: string;
  summary: string;
  practice: string;
  readTime: string;
}

export interface RelationshipGuide {
  id: string;
  category: string;
  title: string;
  summary: string;
  signs: string[];
  practice: string;
}

export interface AnonymousQuestion {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

export interface PsychologistReview {
  id: string;
  author: string;
  rating: number;
  date: string;
  topic: string;
  comment: string;
}

export interface PsychologistMessage {
  id: string;
  psychologistId: string;
  sender: 'user' | 'expert';
  text: string;
  createdAt: string;
}

export interface PsychologistPackage {
  id: string;
  title: string;
  sessions: number;
  durationMinutes: number;
  priceLabel: string;
  priceValue: number;
  note?: string;
}

export interface PsychologistProfile {
  id: string;
  name: string;
  title: string;
  licenseCode: string;
  specialty: string;
  experienceYears: number;
  sessionMinutes: number;
  feeLabel: string;
  feeValue?: number;
  city?: string;
  rating?: number;
  reviewCount?: number;
  completedSessions?: number;
  availableSlots: string[];
  bio: string;
  focusTags: string[];
  education?: string[];
  workHistory?: string[];
  approaches?: string[];
  languages?: string[];
  responseTime?: string;
  active?: boolean;
  packages?: PsychologistPackage[];
  initialReviews?: PsychologistReview[];
}

export type SandboxGatewayId = 'zarinpal' | 'behpardakht' | 'sadad';

export interface SandboxTransaction {
  id: string;
  bookingId?: string;
  psychologistId: string;
  psychologistName: string;
  packageTitle: string;
  amountToman: number;
  gateway: SandboxGatewayId;
  gatewayLabel: string;
  status: 'success' | 'failed' | 'cancelled';
  trackingCode: string;
  authority: string;
  createdAt: string;
}

export interface BookingRequest {
  id: string;
  psychologistId: string;
  psychologistName: string;
  specialty: string;
  slot: string;
  mode: 'صوتی' | 'تصویری' | 'متنی';
  packageTitle?: string;
  feeLabel?: string;
  amountToman?: number;
  trackingCode?: string;
  gatewayLabel?: string;
  paymentStatus?:
    | 'در انتظار پرداخت'
    | 'تأیید نمونه (آزمایشی)'
    | 'پرداخت موفق (آزمایشی)'
    | 'پرداخت ناموفق (آزمایشی)'
    | 'لغو پرداخت';
  note: string;
  status: 'در انتظار تأیید' | 'تأیید شده' | 'لغو شده';
  createdAt: string;
}

export interface FamilyMoodMember {
  id: string;
  name: string;
  role: string;
  mood: MoodId;
  updatedAt: string;
}

export interface CompanionPetState {
  name: string;
  points: number;
  streakDays: number;
  lastActiveDate: string;
  equippedAccessory: string;
  unlockedAccessories: string[];
}

export interface ModuleVisibility {
  culture: boolean;
  pet: boolean;
  family: boolean;
  konkoor: boolean;
  medicationReminder: boolean;
  aliveCheck: boolean;
  stories: boolean;
  experts: boolean;
}

export type StorageMode = 'local' | 'server';

export interface UserProfile {
  displayName: string;
  email: string;
  bio: string;
  avatarColor: 'pine' | 'amber' | 'rose' | 'blue' | 'slate';
  storageMode: StorageMode;
  storageKey: string;
  lastSyncedAt?: string;
}

export type GentleChimeId = 'none' | 'soft-bell' | 'tibetan' | 'rain-drop';
export type GentleNotificationTone = 'warm' | 'short' | 'poetic';
export type ReminderChannel = 'in-app' | 'browser' | 'both';

export interface CustomReminder {
  id: string;
  label: string;
  time: string;
  note?: string;
  enabled: boolean;
}

export interface ReminderPreferences {
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  activeDays: number[];
  deliveryChannel: ReminderChannel;
  gentleTone: GentleNotificationTone;
  chimeSound: GentleChimeId;
  snoozeMinutes: 10 | 15 | 30 | 60;
  sleepPrepEnabled: boolean;
  sleepPrepTime: string;
  waterPauseEnabled: boolean;
  waterPauseIntervalHours: 1 | 2 | 3 | 4;
  customReminders: CustomReminder[];
}

export interface AppSettings {
  theme: 'light' | 'dark';
  largeText: boolean;
  localOnlyMode: boolean;
  shareMoodMemory: boolean;
  hidePrivateNotes: boolean;
  appLockPin: string;
  worryTime: string;
  activePath: LifePathId;
  newsDietEnabled: boolean;
  newsDietNightTime: string;
  seniorCallName: string;
  seniorCallTime: string;
  microStepDoneDate: string;
  defaultPersona: CompanionPersona;
  breathChime: boolean;
  morningReminderEnabled: boolean;
  morningReminderTime: string;
  breathReminderEnabled: boolean;
  breathIntervalHours: number;
  gratitudeReminderEnabled: boolean;
  gratitudeReminderTime: string;
  gratitudeBrowserNotify: boolean;
  gratitudeReminderLastDate: string;
  gratitudeReminderSnoozeUntil: number;
  medicationLabel: string;
  medicationTime: string;
  medicationTakenDate: string;
  companionPrefs?: CompanionPreferences;
  profile?: UserProfile;
  reminderPrefs?: ReminderPreferences;
  modules: ModuleVisibility;
}

export interface AliveState {
  count: number;
  lastDate: string;
}

export interface CozyGameState {
  sparrowPets: number;
  plantStage: number;
  plantWaterCount: number;
  eggsCollected: number;
  breakfastsMade: number;
  favoriteBreakfast: string;
  pondFeeds?: number;
  petalsDropped?: number;
  journeyDate?: string;
  journeyDoneIds?: string[];
}

export interface AppState {
  moods: MoodEntry[];
  sleep: SleepEntry[];
  diary: DiaryEntry[];
  gratitude: GoodThingEntry[];
  worryItems: WorryItem[];
  futureLetters: FutureLetter[];
  brainDumps: BrainDumpEntry[];
  completedSkillIds: string[];
  griefStepsDone: number[];
  cbt: CbtEntry[];
  screenings: ScreeningRecord[];
  discoveryResults: SelfDiscoveryResult[];
  chat: ChatMessage[];
  estekharehHistory: EstekharehEntry[];
  hafezHistory?: HafezFalEntry[];
  customCopingCards: CustomCopingCard[];
  customAffirmations: AffirmationItem[];
  favoriteAffirmationIds: string[];
  savedTipIds: string[];
  readAnnouncementIds?: string[];
  wellnessPlan: SevenDayPlanState | null;
  courseProgress: Record<string, number[]>;
  bookings: BookingRequest[];
  familyMembers: FamilyMoodMember[];
  pet: CompanionPetState;
  cozyGames: CozyGameState;
  breathingSessions: number;
  alive: AliveState;
  settings: AppSettings;
}
