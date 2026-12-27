import {useMemo, useState} from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Edit3,
  Trash2,
} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import {
  buildMoodLogCsv,
  formatExactPersianTimestamp,
  formatShortPersianTime,
  getDayBucketLabel,
  getMoodCategoryById,
  getMoodIconComponent,
  getMoodToneClasses,
  getMoodValence,
  MOOD_ENERGY_OPTIONS,
  MOOD_INTENSITY_LABELS,
  MOOD_VALENCE_META,
  MOOD_VALENCE_ORDER,
  type MoodCategoryItem,
} from '../lib/moodStore';
import {toPersianDigits} from '../lib/storage';
import type {MoodEntry, MoodValence} from '../types';

interface MoodLogTimelineProps {
  moods: MoodEntry[];
  categories: MoodCategoryItem[];
  hidePrivateNotes: boolean;
  onEditEntry: (entry: MoodEntry) => void;
  onDeleteMood: (id: string) => void;
}

export function MoodLogTimeline({
  moods,
  categories,
  hidePrivateNotes,
  onEditEntry,
  onDeleteMood,
}: MoodLogTimelineProps) {
  const [filterValence, setFilterValence] = useState<'all' | MoodValence>('all');
  const [expanded, setExpanded] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sortedMoods = useMemo(
    () =>
      [...moods].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [moods],
  );

  const stats = useMemo(() => {
    const now = new Date();
    const todayEntries = sortedMoods.filter((m) => {
      const d = new Date(m.createdAt);
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    });

    const recentSlice = sortedMoods.slice(0, 30);
    const counts: Record<MoodValence, number> = {good: 0, neutral: 0, bad: 0};
    let intensitySum = 0;
    let intensityCount = 0;

    for (const m of recentSlice) {
      counts[getMoodValence(m, categories)] += 1;
      if (typeof m.intensity === 'number') {
        intensitySum += m.intensity;
        intensityCount += 1;
      }
    }

    const totalRecent = recentSlice.length;
    const dominantValence: MoodValence | null =
      totalRecent === 0
        ? null
        : MOOD_VALENCE_ORDER.reduce((best, curr) =>
            counts[curr] > counts[best] ? curr : best,
          'good' as MoodValence);

    return {
      todayCount: todayEntries.length,
      counts,
      totalRecent,
      dominantValence,
      avgIntensity:
        intensityCount > 0 ? Math.round((intensitySum / intensityCount) * 10) / 10 : null,
    };
  }, [sortedMoods, categories]);

  const filteredMoods = useMemo(
    () =>
      filterValence === 'all'
        ? sortedMoods
        : sortedMoods.filter((m) => getMoodValence(m, categories) === filterValence),
    [sortedMoods, filterValence, categories],
  );

  const visibleMoods = expanded ? filteredMoods : filteredMoods.slice(0, 3);

  const groupedByDay = useMemo(() => {
    const groups: Array<{label: string; items: MoodEntry[]}> = [];
    for (const entry of visibleMoods) {
      const label = getDayBucketLabel(entry.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) {
        last.items.push(entry);
      } else {
        groups.push({label, items: [entry]});
      }
    }
    return groups;
  }, [visibleMoods]);

  const handleExportCsv = () => {
    if (sortedMoods.length === 0) return;
    triggerHaptic('light');
    const csv = buildMoodLogCsv(sortedMoods, categories);
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aramesh-mood-log-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  if (sortedMoods.length === 0) {
    return (
      <div className="pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
        <p>هنوز هیچ حالی ثبت نشده؛ با انتخاب خوب، خنثی یا بد اولین لحظه با زمان دقیق ثبت می‌شود.</p>
      </div>
    );
  }

  return (
    <div className="pt-5 border-t border-[var(--border)] space-y-4">
      {/* Compact Pattern & Summary Strip (Zero-pill clean typography) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-secondary)] tabular-nums">
            <span className="font-extrabold text-[var(--ink)]">گزارش دقیق حال‌ها</span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span>امروز {toPersianDigits(stats.todayCount)} ثبت</span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span>مجموع {toPersianDigits(sortedMoods.length)}</span>
            {stats.dominantValence && (
              <>
                <span aria-hidden="true" className="opacity-40">·</span>
                <span className={MOOD_VALENCE_META[stats.dominantValence].textClass}>
                  غالب اخیر: {MOOD_VALENCE_META[stats.dominantValence].label}
                </span>
              </>
            )}
            {stats.avgIntensity !== null && (
              <>
                <span aria-hidden="true" className="opacity-40">·</span>
                <span>میانگین شدت {toPersianDigits(stats.avgIntensity)}/۵</span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[38px] px-3 rounded-xl border border-[#DFD6C7] dark:border-[#2A3B37] bg-[#FAF6F0] dark:bg-[#192522] text-xs font-semibold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>خروجی CSV</span>
        </button>
      </div>

      {/* Valence Ratio Bar */}
      {stats.totalRecent > 0 && (
        <div className="space-y-1.5">
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#ECE4D8] dark:bg-[#23322E]"
            role="img"
            aria-label="نسبت حال‌های خوب، خنثی و بد"
          >
            {MOOD_VALENCE_ORDER.map((v) => {
              const pct = Math.round((stats.counts[v] / stats.totalRecent) * 100);
              if (pct <= 0) return null;
              return (
                <div
                  key={v}
                  className={`${MOOD_VALENCE_META[v].barClass} h-full transition-all duration-300`}
                  style={{width: `${pct}%`}}
                  title={`${MOOD_VALENCE_META[v].label}: ${toPersianDigits(pct)}٪`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--ink-muted)] tabular-nums">
            {MOOD_VALENCE_ORDER.map((v) => {
              const pct = Math.round((stats.counts[v] / stats.totalRecent) * 100);
              return (
                <span key={v} className="inline-flex items-center gap-1.5">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${MOOD_VALENCE_META[v].barClass}`}
                    aria-hidden="true"
                  />
                  <span>
                    {MOOD_VALENCE_META[v].label}: {toPersianDigits(stats.counts[v])} ({toPersianDigits(pct)}٪)
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Filter Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-2xl bg-[#F2EBE0] dark:bg-[#1C2825] overflow-x-auto no-scrollbar">
        {(
          [
            {id: 'all', label: `همه (${toPersianDigits(sortedMoods.length)})`},
            ...MOOD_VALENCE_ORDER.map((v) => ({
              id: v,
              label: `${MOOD_VALENCE_META[v].label} (${toPersianDigits(
                sortedMoods.filter((m) => getMoodValence(m, categories) === v).length,
              )})`,
            })),
          ] as Array<{id: 'all' | MoodValence; label: string}>
        ).map((tab) => {
          const active = filterValence === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('select');
                setFilterValence(tab.id);
              }}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex-1 sm:flex-initial cursor-pointer transition-colors tabular-nums ${
                active
                  ? 'bg-[#FFFDF9] dark:bg-[#111A18] text-[#14635C] dark:text-[#78C6B7] shadow-xs'
                  : 'text-[#5C5347] dark:text-[#A4B3AE]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Exact Timestamped Entries */}
      {filteredMoods.length === 0 ? (
        <p className="py-5 text-center text-xs text-[var(--ink-muted)]">
          ثبتی در این دسته وجود ندارد.
        </p>
      ) : (
        <div className="space-y-4">
          {groupedByDay.map((group) => (
            <div key={group.label} className="space-y-2">
              <p className="text-[11px] font-bold text-[#7A6F61] dark:text-[#8E9F99]">
                {group.label}
              </p>

              <div className="divide-y divide-[#EDE6DA] dark:divide-[#23322E] rounded-2xl border border-[#ECE4D8] dark:border-[#243430] bg-[#FAF6F0]/75 dark:bg-[#141F1C]">
                {group.items.map((entry) => {
                  const valence = getMoodValence(entry, categories);
                  const valenceMeta = MOOD_VALENCE_META[valence];
                  const cat = getMoodCategoryById(entry.mood, categories);
                  const Icon = getMoodIconComponent(cat?.icon || valenceMeta.icon);
                  const tone = getMoodToneClasses(cat?.tone || 'teal');
                  const triggerList =
                    entry.triggers && entry.triggers.length > 0
                      ? entry.triggers
                      : entry.trigger
                        ? [entry.trigger]
                        : [];
                  const secondaryLabels = (entry.secondaryMoods || []).map(
                    (id) => getMoodCategoryById(id, categories)?.label || id,
                  );
                  const energyLabel = entry.energy
                    ? MOOD_ENERGY_OPTIONS.find((e) => e.id === entry.energy)?.label
                    : undefined;
                  const backdated =
                    entry.loggedAt &&
                    Math.abs(
                      new Date(entry.loggedAt).getTime() - new Date(entry.createdAt).getTime(),
                    ) > 5 * 60 * 1000;

                  return (
                    <div
                      key={entry.id}
                      className="p-3.5 sm:p-4 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <span
                          className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.softClass} ${tone.textClass}`}
                        >
                          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                        </span>

                        <div className="min-w-0 flex-1 space-y-1">
                          {/* Primary headline + unboxed valence / secondary emotions */}
                          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                            <span className="text-sm font-extrabold text-[var(--ink)]">
                              {cat?.label || entry.mood}
                            </span>
                            <span className={`text-[11px] font-bold ${valenceMeta.textClass}`}>
                              {valenceMeta.label}
                            </span>
                            {secondaryLabels.length > 0 && (
                              <span className="text-xs text-[var(--ink-secondary)]">
                                · همراه با {secondaryLabels.join('، ')}
                              </span>
                            )}
                          </div>

                          {/* Exact timestamp & numeric meta */}
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#6E675C] dark:text-[#96ABA5] tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 opacity-75" />
                              <span>{formatShortPersianTime(entry.createdAt, true)}</span>
                            </span>
                            {typeof entry.intensity === 'number' && (
                              <>
                                <span aria-hidden="true" className="opacity-40">·</span>
                                <span>
                                  شدت {toPersianDigits(entry.intensity)}/۵ ({MOOD_INTENSITY_LABELS[entry.intensity]})
                                </span>
                              </>
                            )}
                            {energyLabel && (
                              <>
                                <span aria-hidden="true" className="opacity-40">·</span>
                                <span>{energyLabel}</span>
                              </>
                            )}
                            {entry.location && (
                              <>
                                <span aria-hidden="true" className="opacity-40">·</span>
                                <span>{entry.location}</span>
                              </>
                            )}
                            {backdated && entry.loggedAt && (
                              <>
                                <span aria-hidden="true" className="opacity-40">·</span>
                                <span title={formatExactPersianTimestamp(entry.loggedAt, true)}>
                                  ثبت‌شده در {formatShortPersianTime(entry.loggedAt, false)}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Context: triggers & body signals as clean text */}
                          {(triggerList.length > 0 || (entry.bodySignals && entry.bodySignals.length > 0)) && (
                            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                              {triggerList.length > 0 && (
                                <span>علت: {triggerList.join('، ')}</span>
                              )}
                              {triggerList.length > 0 && entry.bodySignals && entry.bodySignals.length > 0 && (
                                <span aria-hidden="true"> · </span>
                              )}
                              {entry.bodySignals && entry.bodySignals.length > 0 && (
                                <span>بدن: {entry.bodySignals.join('، ')}</span>
                              )}
                            </p>
                          )}

                          {/* Private note */}
                          {entry.note && !hidePrivateNotes && (
                            <p className="text-xs text-[#3D372E] dark:text-[#D1DDD8] leading-relaxed pt-0.5">
                              «{entry.note}»
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditEntry(entry)}
                          aria-label="ویرایش ثبت"
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EFE8DC] dark:bg-[#202F2B] text-[#14534A] dark:text-[#78C6B7] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === entry.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('warning');
                              onDeleteMood(entry.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[36px] px-2.5 rounded-xl bg-[#B84237] text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            تأیید
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(entry.id)}
                            aria-label="حذف ثبت"
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCECE9] dark:bg-[#311F1C] text-[#9E382E] dark:text-[#E8A095] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {filteredMoods.length > 3 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="w-full min-h-[44px] rounded-xl border border-[#DFD6C7] dark:border-[#2A3B37] text-xs font-bold text-[#14635C] dark:text-[#78C6B7] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-4 w-4" />
                  <span>نمایش کمتر</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" />
                  <span>نمایش همه‌ی {toPersianDigits(filteredMoods.length)} ثبت دقیق</span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
