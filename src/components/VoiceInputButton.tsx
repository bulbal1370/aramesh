import {useEffect, useRef, useState} from 'react';
import {Mic, MicOff} from 'lucide-react';
import {triggerHaptic} from '../lib/eitaaSdk';
import {startVoiceSession, type VoiceLang, type VoiceSessionHandle} from '../lib/voiceDictation';

interface VoiceInputButtonProps {
  onTranscript: (chunk: string) => void;
  onError?: (msg: string) => void;
  lang?: VoiceLang;
  label?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Reusable inline Persian voice-to-text trigger button for prominent writing areas.
 */
export function VoiceInputButton({
  onTranscript,
  onError,
  lang = 'fa-IR',
  label = 'صوت به متن',
  compact = false,
  className = '',
}: VoiceInputButtonProps) {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const sessionRef = useRef<VoiceSessionHandle | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  useEffect(() => {
    return () => {
      sessionRef.current?.abort();
    };
  }, []);

  const toggle = () => {
    setLocalError(null);
    if (listening) {
      triggerHaptic('light');
      sessionRef.current?.stop();
      sessionRef.current = null;
      setListening(false);
      setInterim('');
      return;
    }

    triggerHaptic('select');
    const handle = startVoiceSession({
      lang,
      continuous: true,
      onStart: () => {
        setListening(true);
        setInterim('');
      },
      onInterim: (text) => setInterim(text),
      onFinal: (chunk) => {
        onTranscriptRef.current(chunk);
        triggerHaptic('light');
      },
      onError: (msg, fatal) => {
        if (onError) onError(msg);
        else setLocalError(msg);
        if (fatal) {
          sessionRef.current = null;
          setListening(false);
          setInterim('');
        }
      },
      onEnd: () => {
        sessionRef.current = null;
        setListening(false);
        setInterim('');
      },
    });
    if (handle) sessionRef.current = handle;
  };

  return (
    <div className={`inline-flex flex-col items-end gap-1 ${className}`}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={listening}
        aria-label={listening ? 'توقف ضبط صدا' : label}
        title={listening ? 'توقف ضبط' : label}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-bold cursor-pointer transition-all active:scale-[0.95] whitespace-nowrap ${
          compact ? 'h-9 w-9' : 'min-h-[36px] px-3 text-[11px]'
        } ${
          listening
            ? 'bg-[#B84237] text-white shadow-sm'
            : 'bg-[#E5F2EE] dark:bg-[#1B332E] text-[#14635C] dark:text-[#78C6B7] border border-[#C6E1D9] dark:border-[#2A4C43] hover:opacity-90'
        }`}
      >
        {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        {!compact && <span>{listening ? 'در حال شنیدن…' : label}</span>}
      </button>

      {listening && interim && (
        <span className="text-[11px] text-[#14635C] dark:text-[#78C6B7] max-w-[220px] truncate">
          {interim}
        </span>
      )}
      {!onError && localError && (
        <span className="text-[10px] text-[#9E382E] dark:text-[#F0ACA2] max-w-[220px] text-right leading-snug">
          {localError}
        </span>
      )}
    </div>
  );
}
