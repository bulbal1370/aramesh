import {useEffect, useRef, useState} from 'react';
import {
  ArrowLeft,
  Clock,
  Mic,
  Pencil,
  Square,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {MOOD_OPTIONS} from '../data/content';
import {triggerHaptic} from '../lib/eitaaSdk';
import {
  deleteVoiceMemory,
  listVoiceMemories,
  saveVoiceMemory,
  updateVoiceMemoryTitle,
} from '../lib/memoryAudioDb';
import {createId, formatPersianDateTime, toPersianDigits} from '../lib/storage';
import {VoiceInputButton} from './VoiceInputButton';
import type {AppState, MoodId, NavTab} from '../types';

interface FamilyMemoriesSectionProps {
  state: AppState;
  onUpdateFamilyMood: (memberId: string, mood: MoodId) => void;
  onJump: (tab: NavTab, subTab?: string, preset?: string) => void;
}

export function FamilyMemoriesSection({
  state,
  onUpdateFamilyMood,
  onJump,
}: FamilyMemoriesSectionProps) {
  const [memories, setMemories] = useState<
    Array<{id: string; title: string; url: string; createdAt: string}>
  >([]);
  const [memoryTitle, setMemoryTitle] = useState('');
  const [recording, setRecording] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const [recorderRef, setRecorderRef] = useState<MediaRecorder | null>(null);
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [editMemTitle, setEditMemTitle] = useState('');
  const [confirmDeleteMemId, setConfirmDeleteMemId] = useState<string | null>(null);
  const memoryUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let active = true;
    void listVoiceMemories().then((rows) => {
      if (!active) return;
      const mapped = rows.map((row) => {
        const url = URL.createObjectURL(row.blob);
        memoryUrlsRef.current.push(url);
        return {id: row.id, title: row.title, url, createdAt: row.createdAt};
      });
      setMemories(mapped);
    });
    return () => {
      active = false;
      memoryUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      memoryUrlsRef.current = [];
    };
  }, []);

  const handleToggleMemoryRecord = async () => {
    setRecError(null);
    if (recording && recorderRef) {
      recorderRef.stop();
      setRecording(false);
      setRecorderRef(null);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecError('ضبط صدا در این مرورگر پشتیبانی نمی‌شود.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      const rec = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      const pendingTitle = memoryTitle.trim();
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunks, {type: 'audio/webm'});
        const url = URL.createObjectURL(blob);
        memoryUrlsRef.current.push(url);
        const createdAt = new Date().toISOString();
        const id = createId('mem');
        setMemories((prev) => {
          const title = pendingTitle || `خاطره ${toPersianDigits(prev.length + 1)}`;
          void saveVoiceMemory({id, title, blob, createdAt}).catch(() => {});
          return [{id, title, url, createdAt}, ...prev];
        });
        setMemoryTitle('');
        stream.getTracks().forEach((tr) => tr.stop());
      };
      rec.start();
      setRecorderRef(rec);
      setRecording(true);
    } catch {
      setRecError('دسترسی به میکروفون داده نشد.');
    }
  };

  const saveEditMemoryTitle = (id: string) => {
    const clean = editMemTitle.trim();
    if (!clean) return;
    setMemories((prev) => prev.map((m) => (m.id === id ? {...m, title: clean} : m)));
    void updateVoiceMemoryTitle(id, clean).catch(() => {});
    setEditingMemId(null);
    setEditMemTitle('');
  };

  const showFamily = state.settings.modules.family;

  return (
    <div className={`grid grid-cols-1 ${showFamily ? 'lg:grid-cols-12' : ''} gap-5 items-start`}>
      {/* Offline Voice Memory Album */}
      <section
        className={`${showFamily ? 'lg:col-span-7' : ''} sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-5 border border-[#E4DACA] dark:border-[#2A3B37]`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#14635C] dark:text-[#78C6B7]">
              <Volume2 className="h-4 w-4" />
              <span className="text-xs font-bold">آرشیو خصوصی دستگاه</span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
              آلبوم خاطرات صوتی ({toPersianDigits(memories.length)})
            </h2>
            <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] leading-relaxed">
              بدون نیاز به تایپ، خاطره‌ای را با صدای خودت یا عزیزانت ضبط کن و کنار تاریخ ثبت نگه دار. همه‌ی فایل‌ها فقط روی همین گوشی ذخیره می‌شوند.
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[#E8DFD0] dark:border-[#24322E] p-3.5 space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={memoryTitle}
              onChange={(e) => setMemoryTitle(e.target.value)}
              placeholder="عنوان کوتاه خاطره (اختیاری)"
              className="flex-1 min-h-[44px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-[#FFFDF9] dark:bg-[#0F1715] px-3.5 text-sm text-[#221F1A] dark:text-[#F4EFE6] placeholder:text-[#8A8072] focus:outline-none focus:border-[#14635C]"
            />
            <VoiceInputButton
              compact
              onTranscript={(chunk) =>
                setMemoryTitle((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk))
              }
            />
          </div>
          <button
            type="button"
            onClick={() => void handleToggleMemoryRecord()}
            className={`w-full min-h-[46px] px-5 inline-flex items-center justify-center gap-2 rounded-xl text-sm font-bold cursor-pointer transition-colors ${
              recording
                ? 'bg-[#B84237] text-white'
                : 'bg-[#14635C] dark:bg-[#78C6B7] text-white dark:text-[#101716] hover:bg-[#0F4E48]'
            }`}
          >
            {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            <span>{recording ? 'توقف و ذخیره خاطره' : 'شروع ضبط خاطره صوتی'}</span>
          </button>
          {recError && <p className="text-xs text-[#B84237] dark:text-[#F0A098]">{recError}</p>}
        </div>

        {memories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DFD5C5] dark:border-[#2A3B37] py-8 px-4 text-center space-y-1">
            <p className="font-companion-literary text-base text-[#221F1A] dark:text-[#F4EFE6]">
              هنوز خاطره‌ی صوتی ثبت نشده است
            </p>
            <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
              صدای عزیزانت یا یک یادآوری کوتاه برای روزهای آینده را این‌جا نگه دار.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {memories.map((mem) => (
              <div
                key={mem.id}
                className="p-3.5 rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[#E8DFD0] dark:border-[#24322E] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  {editingMemId === mem.id ? (
                    <div className="flex-1 flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editMemTitle}
                        onChange={(e) => setEditMemTitle(e.target.value)}
                        className="flex-1 min-h-[38px] rounded-xl border border-[#DFD5C5] dark:border-[#2A3B37] bg-white dark:bg-[#0F1715] px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => saveEditMemoryTitle(mem.id)}
                        className="min-h-[38px] px-3 rounded-xl bg-[#14635C] text-white text-xs font-bold cursor-pointer"
                      >
                        ذخیره
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingMemId(null)}
                        className="h-9 w-9 rounded-xl inline-flex items-center justify-center bg-[#EFE8DC] dark:bg-[#22302C] cursor-pointer"
                        aria-label="انصراف"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6] truncate">
                        {mem.title}
                      </p>
                      <p className="text-[11px] text-[#7A6F61] dark:text-[#8E9E98] inline-flex items-center gap-1 tabular-nums mt-0.5">
                        <Clock className="h-3 w-3" />
                        <span>{formatPersianDateTime(mem.createdAt)}</span>
                      </p>
                    </div>
                  )}

                  {editingMemId !== mem.id && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMemId(mem.id);
                          setEditMemTitle(mem.title);
                        }}
                        aria-label="ویرایش عنوان خاطره"
                        className="h-9 w-9 rounded-xl inline-flex items-center justify-center text-[#5C5347] dark:text-[#A4B3AE] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      {confirmDeleteMemId === mem.id ? (
                        <div className="flex items-center gap-1 text-[11px]">
                          <button
                            type="button"
                            onClick={() => {
                              URL.revokeObjectURL(mem.url);
                              setMemories((prev) => prev.filter((x) => x.id !== mem.id));
                              void deleteVoiceMemory(mem.id).catch(() => {});
                              setConfirmDeleteMemId(null);
                            }}
                            className="min-h-[32px] px-2.5 rounded-lg bg-[#B84237] text-white font-bold cursor-pointer"
                          >
                            حذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMemId(null)}
                            className="min-h-[32px] px-2 rounded-lg bg-[#EFE8DC] dark:bg-[#22302C] cursor-pointer"
                          >
                            خیر
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMemId(mem.id)}
                          aria-label="حذف خاطره"
                          className="h-9 w-9 rounded-xl inline-flex items-center justify-center text-[#9E473C] hover:bg-[#F9ECE9] dark:hover:bg-[#311F1C] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <audio controls src={mem.url} className="w-full h-10" />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Family Circle */}
      {showFamily && (
        <aside className="lg:col-span-5 sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4 border border-[#E4DACA] dark:border-[#2A3B37]">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#9E6A1C] dark:text-[#E3BE7A]">
                <Users className="h-4 w-4" />
                <span className="text-xs font-bold">نزدیکان</span>
              </div>
              <h2 className="text-base sm:text-lg font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                حلقه حال خانواده
              </h2>
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA]">
                ثبت آرام وضعیت روزانه عزیزان
              </p>
            </div>
            <button
              type="button"
              onClick={() => onJump('manage', 'content')}
              className="min-h-[36px] px-2.5 rounded-xl text-xs font-bold text-[#14635C] dark:text-[#78C6B7] hover:bg-[#EDF5F3] dark:hover:bg-[#172823] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>مدیریت اعضا</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {state.familyMembers.length === 0 ? (
              <p className="text-xs text-[#6E675C] dark:text-[#9EB0AA] text-center py-6 rounded-2xl border border-dashed border-[#DFD5C5] dark:border-[#2A3B37]">
                هنوز عضوی به حلقه خانواده اضافه نشده است.
              </p>
            ) : (
              state.familyMembers.map((mem) => (
                <div
                  key={mem.id}
                  className="p-3.5 rounded-2xl bg-[#FAF6F0] dark:bg-[#141D1B] border border-[#E8DFD0] dark:border-[#24322E] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#221F1A] dark:text-[#F4EFE6]">
                      {mem.name}{' '}
                      <span className="text-xs font-normal text-[#6E675C] dark:text-[#9EB0AA]">
                        ({mem.role})
                      </span>
                    </p>
                    {mem.updatedAt && (
                      <span className="text-[11px] text-[#8A8072] tabular-nums">
                        {formatPersianDateTime(mem.updatedAt)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {MOOD_OPTIONS.slice(0, 4).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onUpdateFamilyMood(mem.id, m.id);
                        }}
                        className={`min-h-[36px] px-3 rounded-xl text-xs cursor-pointer transition-colors ${
                          mem.mood === m.id
                            ? `${m.softClass} ${m.textClass} font-bold`
                            : 'bg-[#FFFDF9] dark:bg-[#1D2825] border border-[#E8DFD0] dark:border-[#2A3B37] text-[#6E675C] dark:text-[#A4B3AE]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
