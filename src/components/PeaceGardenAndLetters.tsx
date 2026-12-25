import {useState} from 'react';
import {Feather, Flower2, Lock, Mail, MailOpen, Mic, MicOff, Trash2, Wind} from 'lucide-react';
import {GARDEN_STAGES} from '../data/pathways';
import {createId, formatPersianDate, toPersianDigits} from '../lib/storage';
import type {FutureLetter} from '../types';

interface PeaceGardenAndLettersProps {
  points: number;
  letters: FutureLetter[];
  hidePrivateNotes: boolean;
  mode?: 'both' | 'garden' | 'letters';
  onAddLetter: (letter: FutureLetter) => void;
  onOpenLetter: (id: string) => void;
  onDeleteLetter: (id: string) => void;
}

export function PeaceGardenAndLetters({
  points,
  letters,
  hidePrivateNotes,
  mode = 'both',
  onAddLetter,
  onOpenLetter,
  onDeleteLetter,
}: PeaceGardenAndLettersProps) {
  const showGarden = mode !== 'letters';
  const showLetters = mode !== 'garden';
  const [letterTab, setLetterTab] = useState<'release' | 'future'>('release');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [monthsAhead, setMonthsAhead] = useState<1 | 3 | 6>(3);
  const [peekIds, setPeekIds] = useState<string[]>([]);
  const [savedToast, setSavedToast] = useState(false);

  // Unsent emotional release letter state (never sent, never uploaded, symbolically cleared)
  const [recipient, setRecipient] = useState('');
  const [releaseFeeling, setReleaseFeeling] = useState('حرف‌های ناگفته');
  const [releaseText, setReleaseText] = useState('');
  const [releasing, setReleasing] = useState(false);
  const [releasedDone, setReleasedDone] = useState(false);
  const [listening, setListening] = useState(false);

  const handleVoiceRelease = () => {
    const SpeechRec =
      (window as unknown as {SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown})
        .SpeechRecognition ||
      (window as unknown as {webkitSpeechRecognition?: unknown}).webkitSpeechRecognition;
    if (!SpeechRec || listening) {
      setListening(false);
      return;
    }
    try {
      const rec = new (SpeechRec as new () => {
        lang: string;
        interimResults: boolean;
        onresult: (e: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      })();
      rec.lang = 'fa-IR';
      rec.interimResults = false;
      setListening(true);
      rec.onresult = (e) => {
        const t = e.results?.[0]?.[0]?.transcript || '';
        if (t) setReleaseText((p) => (p ? `${p} ${t}` : t));
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleSymbolicRelease = () => {
    if (!releaseText.trim() || releasing) return;
    setReleasing(true);
    window.setTimeout(() => {
      setReleaseText('');
      setRecipient('');
      setReleasing(false);
      setReleasedDone(true);
    }, 520);
  };

  const stageIdx = GARDEN_STAGES.reduce(
    (acc, st, i) => (points >= st.minPoints ? i : acc),
    0,
  );
  const currentStage = GARDEN_STAGES[stageIdx];
  const nextStage = GARDEN_STAGES[stageIdx + 1];
  const pct = nextStage
    ? Math.min(100, Math.round(((points - currentStage.minPoints) / (nextStage.minPoints - currentStage.minPoints)) * 100))
    : 100;

  const handleSaveLetter = () => {
    if (!body.trim()) return;
    const unlockDate = new Date();
    unlockDate.setMonth(unlockDate.getMonth() + monthsAhead);
    onAddLetter({
      id: createId('ltr'),
      title: title.trim() || `نامه به خودِ ${toPersianDigits(monthsAhead)} ماه بعدم`,
      body: body.trim(),
      unlockAt: unlockDate.toISOString(),
      createdAt: new Date().toISOString(),
    });
    setTitle('');
    setBody('');
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 3000);
  };

  const nowMs = Date.now();

  return (
    <div className={mode === 'both' ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-start' : 'space-y-4'}>
      {/* Blooming Iranian Courtyard Garden — NEVER wilts */}
      {showGarden && (
      <div className={`${mode === 'both' ? 'lg:col-span-6' : 'max-w-2xl mx-auto'} sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F6B5C] dark:text-[#75C2B2]">
              <Flower2 className="h-4 w-4" />
              باغچه‌ی آرامش
            </span>
            <h2 className="text-lg font-bold mt-0.5 text-[#17211F] dark:text-[#EEF2F0]">
              {currentStage.title}
            </h2>
          </div>
          <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#E3F4F0] dark:bg-[#19302B] text-[#0F6B5C] dark:text-[#75C2B2] tabular-nums">
            {toPersianDigits(points)} امتیاز رشد
          </span>
        </div>

        {/* Gentle Iranian Courtyard Garden SVG */}
        <div className="rounded-2xl overflow-hidden bg-gradient-to-b from-[#DCEEEB] to-[#EAF3E5] dark:from-[#122622] dark:to-[#182920] border border-[#CFE3DC] dark:border-[#244139] p-2">
          <svg viewBox="0 0 360 190" className="w-full h-auto" role="img" aria-label="باغچه‌ی آرامش ایرانی">
            {/* Soft sun/moon glow */}
            <circle cx="302" cy="40" r="24" fill="#F2CF86" fillOpacity="0.45" />
            {/* Courtyard arches silhouette */}
            <path d="M0 155 Q90 140 180 150 Q270 140 360 155 L360 190 L0 190 Z" fill="#C4DFC3" fillOpacity="0.65" />
            {/* Ground terrace */}
            <rect x="0" y="152" width="360" height="38" fill="#B5D3B6" fillOpacity="0.55" />

            {/* Stage 3+: Turquoise Iranian pool (Howz) */}
            {stageIdx >= 3 && (
              <g>
                <ellipse cx="180" cy="166" rx="76" ry="15" fill="#E6ECE9" />
                <ellipse cx="180" cy="166" rx="68" ry="11" fill="#2A9B96" />
                <ellipse cx="180" cy="166" rx="44" ry="5" fill="#7CD4CF" fillOpacity="0.5" />
              </g>
            )}

            {/* Stage 1+: Green sprouts */}
            {stageIdx >= 1 && (
              <g stroke="#2C7A52" strokeWidth="3" strokeLinecap="round" fill="none">
                <path d="M90 154 Q88 136 80 128" />
                <path d="M90 154 Q96 138 104 130" />
                <path d="M270 154 Q266 136 258 128" />
                <path d="M270 154 Q276 138 284 130" />
              </g>
            )}

            {/* Stage 0 seed mound */}
            <ellipse cx="180" cy="154" rx="18" ry="6" fill="#7C5C3D" fillOpacity={stageIdx >= 3 ? '0' : '0.65'} />

            {/* Stage 2+: Jasmine blossoms */}
            {stageIdx >= 2 && (
              <g fill="#FFF9F0">
                <circle cx="78" cy="126" r="6" />
                <circle cx="106" cy="128" r="5" />
                <circle cx="256" cy="126" r="6" />
                <circle cx="286" cy="128" r="5" />
                <circle cx="145" cy="144" r="4.5" />
                <circle cx="215" cy="144" r="4.5" />
              </g>
            )}

            {/* Stage 4+: Pomegranate tree */}
            {stageIdx >= 4 && (
              <g>
                <rect x="46" y="102" width="10" height="52" rx="4" fill="#6D4C34" />
                <circle cx="51" cy="84" r="32" fill="#2F7D57" />
                <circle cx="34" cy="96" r="18" fill="#3B9367" />
                <circle cx="68" cy="94" r="19" fill="#256747" />
                <circle cx="42" cy="78" r="5" fill="#C84638" />
                <circle cx="60" cy="88" r="5.5" fill="#C84638" />
                <circle cx="50" cy="99" r="4.5" fill="#C84638" />
              </g>
            )}

            {/* Stage 5: Cypress & warm glowing lanterns */}
            {stageIdx >= 5 && (
              <g>
                <rect x="303" y="106" width="9" height="48" rx="4" fill="#6D4C34" />
                <ellipse cx="307" cy="82" rx="18" ry="38" fill="#215B42" />
                <circle cx="180" cy="52" r="10" fill="#F6D58E" fillOpacity="0.85" />
                <circle cx="132" cy="112" r="4.5" fill="#E892A2" />
                <circle cx="228" cy="110" r="4.5" fill="#E892A2" />
              </g>
            )}
          </svg>
        </div>

        <p className="text-xs sm:text-sm text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
          {currentStage.desc}
        </p>

        <div className="space-y-1.5">
          <div className="flex justify-between text-[11px] font-semibold text-[#6E7D79] tabular-nums">
            <span>{nextStage ? `مرحله بعد: ${nextStage.title}` : 'باغ به زیبایی کامل رسیده است'}</span>
            <span>{toPersianDigits(pct)}٪</span>
          </div>
          <div className="h-2.5 rounded-full bg-[#EBF0EC] dark:bg-[#1B2925] overflow-hidden">
            <div
              className="h-full bg-[#0F6B5C] dark:bg-[#75C2B2] transition-all duration-300"
              style={{width: `${pct}%`}}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#E3F4F0] dark:bg-[#132924] p-3.5 text-xs text-[#0F6B5C] dark:text-[#75C2B2] leading-relaxed">
          <strong>با خیال راحت:</strong> اگر چند روز هم سر نزدی، هیچ گل و درختی خشک نمی‌شود و چیزی کم نمی‌شود. این باغچه فقط آرام‌گاهِ توست.
        </div>
      </div>
      )}

      {/* Emotional Release Letter & Letter to Future Self */}
      {showLetters && (
      <div className={`${mode === 'both' ? 'lg:col-span-6' : 'max-w-3xl'} sanctuary-surface rounded-3xl p-5 sm:p-6 space-y-4`}>
        <div className="inline-flex gap-1 p-1 rounded-xl bg-[#F2EBE0] dark:bg-[#202D2A]">
          <button
            type="button"
            onClick={() => setLetterTab('release')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              letterTab === 'release'
                ? 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
                : 'text-[#5C5347] dark:text-[#B6C2BC]'
            }`}
          >
            نامه‌ی تخلیه (ارسال نمی‌شود)
          </button>
          <button
            type="button"
            onClick={() => setLetterTab('future')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              letterTab === 'future'
                ? 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
                : 'text-[#5C5347] dark:text-[#B6C2BC]'
            }`}
          >
            نامه به آینده
          </button>
        </div>

        {letterTab === 'release' ? (
          <div className="space-y-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E445A] dark:text-[#E29EB2]">
                <Feather className="h-4 w-4" />
                نامه‌ای که هرگز فرستاده نمی‌شود
              </span>
              <h2 className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
                هر چه روی دلت سنگینی می‌کند به او بنویس و سبک شو
              </h2>
              <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
                این نوشته نه جایی فرستاده می‌شود و نه ذخیره می‌ماند. هر وقت تمام شد، آن را رها می‌کنی تا از ذهنت بیرون برود.
              </p>
            </div>

            {releasedDone ? (
              <div className="rounded-2xl bg-[#E2F1EE] dark:bg-[#1B332E] p-5 text-center space-y-3 animate-enter">
                <p className="font-poetic text-2xl text-[#14635C] dark:text-[#78C6B7]">
                  «گفته شد و سبک‌تر شدی»
                </p>
                <p className="text-xs sm:text-sm text-[#17211F] dark:text-[#EEF2F0] leading-relaxed">
                  همه‌ی آن کلمه‌ها بدون اینکه به کسی آسیب بزند یا جایی ذخیره شود، از ذهنت بیرون ریخته شد. الان فقط یک نفس عمیق بکش.
                </p>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14635C] dark:text-[#78C6B7]">
                  <Wind className="h-4 w-4" />
                  <span>سه بازدم آرام و طولانی بکش</span>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => setReleasedDone(false)}
                    className="min-h-[42px] px-5 rounded-xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-xs font-bold cursor-pointer"
                  >
                    نوشتن یک نامه‌ی تخلیه‌ی تازه
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`space-y-3 transition-all duration-500 ${
                  releasing ? 'opacity-0 -translate-y-3 scale-[0.98]' : 'opacity-100'
                }`}
              >
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="خطاب به کیست؟ (مثلاً: دوستم، همسرم، پدرم، خود گذشته‌ام)"
                  className="w-full min-h-[42px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
                />

                <div className="flex flex-wrap gap-1.5">
                  {['حرف‌های ناگفته', 'دلم شکسته', 'عصبانی‌ام', 'دلتنگم', 'می‌خواهم ببخشم'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setReleaseFeeling(tag)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs cursor-pointer ${
                        releaseFeeling === tag
                          ? 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] font-semibold'
                          : 'bg-[#F4F6F4] dark:bg-[#1B2925] text-[#52605C] dark:text-[#9EB0AA]'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <textarea
                    rows={6}
                    value={releaseText}
                    onChange={(e) => setReleaseText(e.target.value)}
                    placeholder={`با خیال راحت و به زبان خودت بنویس یا با میکروفون بگو… (${releaseFeeling})`}
                    className="w-full rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] p-3.5 pl-12 text-sm leading-relaxed"
                  />
                  <button
                    type="button"
                    onClick={handleVoiceRelease}
                    aria-label="گفتن با صدا"
                    className={`absolute left-2.5 top-2.5 h-9 w-9 flex items-center justify-center rounded-lg cursor-pointer ${
                      listening
                        ? 'bg-[#B84237] text-white'
                        : 'bg-white dark:bg-[#182220] text-[#5C5347] dark:text-[#B6C2BC] border border-[#DFE6E1] dark:border-[#2A3B37]'
                    }`}
                  >
                    {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#6E7D79]">
                    {recipient.trim() ? `خطاب به: ${recipient.trim()} · ` : ''}هیچ‌جا ذخیره نمی‌شود
                  </span>
                  <button
                    type="button"
                    onClick={handleSymbolicRelease}
                    disabled={!releaseText.trim() || releasing}
                    className="min-h-[44px] px-5 rounded-xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-xs font-bold cursor-pointer disabled:opacity-45"
                  >
                    نفرست و پاک کن (سبک شو)
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
        <>
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8E445A] dark:text-[#E29EB2]">
            <Mail className="h-4 w-4" />
            نامه به آینده
          </span>
          <h2 className="text-lg font-bold text-[#17211F] dark:text-[#EEF2F0]">
            یک نامه برای خودِ چند ماه بعدت بنویس
          </h2>
          <p className="text-xs text-[#52605C] dark:text-[#9EB0AA] leading-relaxed">
            فقط روی گوشی خودت مهر و موم می‌شود تا در زمان انتخابی بازش کنی.
          </p>
        </div>

        <div className="space-y-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان کوتاه (مثلاً: یادت بمونه چطور از امروز گذشتی)"
            className="w-full min-h-[42px] rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] px-3 text-sm"
          />
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="برای خودت در آینده چی می‌خوای بنویسی؟ یک امید، یک یادآوری مهربان یا یک آرزو..."
            className="w-full rounded-xl border border-[#DFE6E1] dark:border-[#23332F] bg-[#F4F6F4] dark:bg-[#0C1311] p-3 text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex gap-1 p-1 rounded-xl bg-[#EBF0EC] dark:bg-[#1B2925]">
              {([1, 3, 6] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMonthsAhead(m)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                    monthsAhead === m
                      ? 'bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017]'
                      : 'text-[#52605C] dark:text-[#9EB0AA]'
                  }`}
                >
                  {toPersianDigits(m)} ماه بعد
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleSaveLetter}
              disabled={!body.trim()}
              className="min-h-[42px] px-5 rounded-xl bg-[#8E445A] dark:bg-[#E29EB2] text-white dark:text-[#231017] text-xs font-bold cursor-pointer disabled:opacity-45"
            >
              مهر و ذخیره نامه
            </button>
          </div>
          {savedToast && (
            <p className="text-xs font-semibold text-[#0F6B5C] dark:text-[#75C2B2]">
              نامه با مهر آرامش روی دستگاهت ذخیره شد.
            </p>
          )}
        </div>

        <div className="space-y-2 pt-3 border-t border-[#DFE6E1] dark:border-[#23332F]">
          <p className="text-xs font-bold text-[#52605C] dark:text-[#9EB0AA]">
            نامه‌های ذخیره‌شده ({toPersianDigits(letters.length)})
          </p>
          {letters.length === 0 ? (
            <p className="text-xs text-[#6E7D79]">هنوز نامه‌ای به آینده ننوشته‌ای.</p>
          ) : (
            letters.map((ltr) => {
              const isDue = new Date(ltr.unlockAt).getTime() <= nowMs;
              const isRevealed = Boolean(ltr.openedAt) || peekIds.includes(ltr.id);
              return (
                <div
                  key={ltr.id}
                  className="p-3.5 rounded-2xl bg-[#F4F6F4] dark:bg-[#1B2925] space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {isDue || isRevealed ? (
                        <MailOpen className="h-4 w-4 text-[#8E445A] dark:text-[#E29EB2] shrink-0" />
                      ) : (
                        <Lock className="h-4 w-4 text-[#6E7D79] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{ltr.title}</p>
                        <p className="text-[11px] text-[#6E7D79]">
                          زمان باز شدن: {formatPersianDate(ltr.unlockAt)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteLetter(ltr.id)}
                      aria-label="حذف نامه"
                      className="p-1 text-[#B84237] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {isRevealed ? (
                    <p className="text-xs text-[#17211F] dark:text-[#EEF2F0] leading-relaxed whitespace-pre-line pt-1 border-t border-[#DFE6E1] dark:border-[#2A3B36]">
                      {hidePrivateNotes ? '••• نامه خصوصی پنهان شده است •••' : ltr.body}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (isDue) onOpenLetter(ltr.id);
                        setPeekIds((prev) => [...prev, ltr.id]);
                      }}
                      className="text-xs font-semibold text-[#8E445A] dark:text-[#E29EB2] cursor-pointer hover:underline"
                    >
                      {isDue ? 'باز کردن نامه' : 'باز کردن زودتر از موعد'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
        </>
        )}
      </div>
      )}
    </div>
  );
}
