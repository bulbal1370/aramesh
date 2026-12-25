import type {PsychTestResultRecord} from '../data/psychTests';

const STORAGE_KEY = 'aramesh_psych_results_v1';

export function loadPsychResults(): PsychTestResultRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PsychTestResultRecord =>
        Boolean(item && typeof item.id === 'string' && typeof item.testId === 'string'),
    );
  } catch {
    return [];
  }
}

export function savePsychResults(results: PsychTestResultRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(results.slice(0, 120)));
  } catch {
    // gracefully handle storage quota errors
  }
}
