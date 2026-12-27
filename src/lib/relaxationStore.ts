import {createId, getTodayKey} from './storage';
import type {RelaxationExerciseId} from '../data/relaxationCatalog';

export interface RelaxationLogEntry {
  id: string;
  exerciseId: RelaxationExerciseId;
  title: string;
  durationSec: number;
  createdAt: string;
  dateKey: string;
}

export interface ParkedWorry {
  id: string;
  text: string;
  createdAt: string;
  resolved: boolean;
}

export interface WorryTimeConfig {
  enabled: boolean;
  timeHHMM: string; // e.g. "17:30"
  durationMin: number; // default 15
  parked: ParkedWorry[];
}

export interface WorryWriteSession {
  id: string;
  rawDump: string;
  inControl: string[];
  outOfControl: string[];
  chosenFocus: string;
  smallStep: string;
  durationSec: number;
  createdAt: string;
}

export interface ThreeGoodThingsEntry {
  id: string;
  dateKey: string;
  items: [string, string, string];
  whyGood: string;
  createdAt: string;
}

export interface CustomSafePlace {
  title: string;
  sight: string;
  sound: string;
  smell: string;
  temp: string;
}

const LOGS_KEY = 'aramesh_relax_logs_v1';
const WORRY_TIME_KEY = 'aramesh_worry_time_v1';
const WORRY_WRITE_KEY = 'aramesh_worry_write_v1';
const GOOD_THINGS_KEY = 'aramesh_three_good_v1';
const SAFE_PLACE_KEY = 'aramesh_custom_safe_place_v1';

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function loadRelaxationLogs(): RelaxationLogEntry[] {
  const list = readJson<RelaxationLogEntry[]>(LOGS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function recordRelaxationSession(
  exerciseId: RelaxationExerciseId,
  title: string,
  durationSec: number,
): RelaxationLogEntry[] {
  const next: RelaxationLogEntry[] = [
    {
      id: createId('rlx'),
      exerciseId,
      title,
      durationSec: Math.max(10, Math.round(durationSec)),
      createdAt: new Date().toISOString(),
      dateKey: getTodayKey(),
    },
    ...loadRelaxationLogs(),
  ].slice(0, 120);
  writeJson(LOGS_KEY, next);
  return next;
}

export function getTodayCompletedIds(logs: RelaxationLogEntry[]): Set<RelaxationExerciseId> {
  const today = getTodayKey();
  const set = new Set<RelaxationExerciseId>();
  logs.forEach((l) => {
    if (l.dateKey === today) set.add(l.exerciseId);
  });
  return set;
}

export function loadWorryTimeConfig(): WorryTimeConfig {
  const fallback: WorryTimeConfig = {
    enabled: false,
    timeHHMM: '17:30',
    durationMin: 15,
    parked: [],
  };
  const saved = readJson<Partial<WorryTimeConfig>>(WORRY_TIME_KEY, fallback);
  return {
    enabled: Boolean(saved.enabled),
    timeHHMM: typeof saved.timeHHMM === 'string' && /^\d{2}:\d{2}$/.test(saved.timeHHMM) ? saved.timeHHMM : '17:30',
    durationMin: typeof saved.durationMin === 'number' ? saved.durationMin : 15,
    parked: Array.isArray(saved.parked) ? saved.parked : [],
  };
}

export function saveWorryTimeConfig(config: WorryTimeConfig): void {
  writeJson(WORRY_TIME_KEY, config);
}

export function loadWorryWriteSessions(): WorryWriteSession[] {
  const list = readJson<WorryWriteSession[]>(WORRY_WRITE_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveWorryWriteSessions(list: WorryWriteSession[]): void {
  writeJson(WORRY_WRITE_KEY, list.slice(0, 60));
}

export function loadThreeGoodThings(): ThreeGoodThingsEntry[] {
  const list = readJson<ThreeGoodThingsEntry[]>(GOOD_THINGS_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveThreeGoodThings(list: ThreeGoodThingsEntry[]): void {
  writeJson(GOOD_THINGS_KEY, list.slice(0, 120));
}

export function loadCustomSafePlace(): CustomSafePlace {
  return readJson<CustomSafePlace>(SAFE_PLACE_KEY, {
    title: '',
    sight: '',
    sound: '',
    smell: '',
    temp: '',
  });
}

export function saveCustomSafePlace(place: CustomSafePlace): void {
  writeJson(SAFE_PLACE_KEY, place);
}
