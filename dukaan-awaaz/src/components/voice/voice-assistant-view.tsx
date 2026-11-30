'use client';

import {
  useActionState,
  useCallback,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  CreditCard,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  recordRepaymentAction,
  type RepaymentActionState,
} from '@/app/actions/customers';
import type { CustomerListItem } from '@/lib/customers/queries';
import { getKolkataDateString } from '@/lib/date';
import { formatINR } from '@/lib/format';
import type { LanguagePreference } from '@/lib/validators/auth';
import type { RepaymentPaymentMethod } from '@/lib/validators/customers';
import {
  parseVoiceCommand,
  type ParsedRepaymentCommand,
  type VoiceLanguageCode,
} from '@/lib/voice/parser';

type SpeechRecognitionAlternativeLike = {
  transcript: string;
};

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
};

type SpeechRecognitionErrorEventLike = {
  error: string;
};

type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

type WindowWithSpeech = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor;
  webkitSpeechRecognition?: SpeechRecognitionConstructor;
};

type VoiceAssistantViewProps = {
  customers: CustomerListItem[];
  directoryError: string | null;
  preferredLanguage: LanguagePreference;
};

const INITIAL_REPAYMENT_STATE: RepaymentActionState = { status: 'idle' };

const EXAMPLE_COMMANDS: {
  lang: VoiceLanguageCode;
  label: string;
  text: string;
}[] = [
  {
    lang: 'en-IN',
    label: 'English',
    text: 'Ramesh paid 200 rupees',
  },
  {
    lang: 'en-IN',
    label: 'English + UPI',
    text: 'Received 500 rs from Suresh via UPI',
  },
  {
    lang: 'ta-IN',
    label: 'தமிழ்',
    text: 'ரமேஷ் 200 ரூபாய் திருப்பி கொடுத்தார்',
  },
  {
    lang: 'ta-IN',
    label: 'தமிழ் + UPI',
    text: 'சுரேஷ் 500 ரூபாய் யுபிஐ கடன் கட்டினார்',
  },
];

const emptySubscribe = () => () => {};

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as WindowWithSpeech;
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function getSpeechCapabilitiesSnapshot(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

function getServerSpeechSnapshot(): boolean {
  return true;
}

function getTtsCapabilitiesSnapshot(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function getServerTtsSnapshot(): boolean {
  return false;
}

export function VoiceAssistantView({
  customers,
  directoryError,
  preferredLanguage,
}: VoiceAssistantViewProps) {
  const router = useRouter();
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const latestTranscriptRef = useRef('');

  const speechSupported = useSyncExternalStore(
    emptySubscribe,
    getSpeechCapabilitiesSnapshot,
    getServerSpeechSnapshot,
  );
  const ttsSupported = useSyncExternalStore(
    emptySubscribe,
    getTtsCapabilitiesSnapshot,
    getServerTtsSnapshot,
  );

  const [selectedLang, setSelectedLang] = useState<VoiceLanguageCode>(
    preferredLanguage === 'ta' ? 'ta-IN' : 'en-IN',
  );
  const [voicePhase, setVoicePhase] = useState<
    'idle' | 'listening' | 'processing' | 'ready'
  >('idle');
  const [transcript, setTranscript] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [parsedResult, setParsedResult] = useState<ParsedRepaymentCommand | null>(
    null,
  );
  const [overrideMethod, setOverrideMethod] =
    useState<RepaymentPaymentMethod>('cash');
  const [savedBanner, setSavedBanner] = useState<{
    customerId: string;
    customerName: string;
    amount: number;
    remainingBalance?: number;
  } | null>(null);

  const speakText = useCallback(
    (text: string, lang: VoiceLanguageCode) => {
      if (!ttsEnabled || !ttsSupported || typeof window === 'undefined') return;
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;

        const voices = synth.getVoices();
        const prefix = lang.split('-')[0].toLowerCase();
        const matchedVoice =
          voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ??
          voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }
        synth.speak(utterance);
      } catch {
        // Ignore TTS playback failures gracefully on restricted browsers.
      }
    },
    [ttsEnabled, ttsSupported],
  );

  const buildConfirmationSpeech = useCallback(
    (customerName: string, amount: number, lang: VoiceLanguageCode) => {
      if (lang === 'ta-IN') {
        return `${customerName} கடன் வரவு ${amount} ரூபாய். சேமிக்க Confirm அழுத்தவும்.`;
      }
      return `Confirm repayment of ${amount} rupees from ${customerName}. Please tap Confirm to save.`;
    },
    [],
  );

  const [repaymentState, submitRepayment, isSaving] = useActionState(
    async (prevState: RepaymentActionState, formData: FormData) => {
      const result = await recordRepaymentAction(prevState, formData);
      if (result.status === 'success' && parsedResult?.status === 'ready') {
        const savedCustomer = parsedResult.customer;
        const savedAmount = parsedResult.amount;
        setSavedBanner({
          customerId: savedCustomer.id,
          customerName: savedCustomer.name,
          amount: savedAmount,
          remainingBalance: result.remainingBalance,
        });
        setParsedResult(null);
        setVoicePhase('idle');
        speakText(
          selectedLang === 'ta-IN'
            ? `${savedCustomer.name} ${savedAmount} ரூபாய் வரவு சேமிக்கப்பட்டது.`
            : `Saved ${savedAmount} rupees repayment from ${savedCustomer.name}.`,
          selectedLang,
        );
        router.refresh();
      }
      return result;
    },
    INITIAL_REPAYMENT_STATE,
  );

  const runParse = useCallback(
    (rawText: string, lang: VoiceLanguageCode) => {
      setVoicePhase('processing');
      setSavedBanner(null);
      const result = parseVoiceCommand(rawText, customers, lang);
      setParsedResult(result);
      setVoicePhase('ready');

      if (result.status === 'ready') {
        setOverrideMethod(result.paymentMethod);
        speakText(
          buildConfirmationSpeech(result.customer.name, result.amount, lang),
          lang,
        );
      }
    },
    [buildConfirmationSpeech, customers, speakText],
  );

  const startListening = () => {
    setSpeechError(null);
    setSavedBanner(null);

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      setSpeechError(
        'Web Speech API is not supported in this browser. Use Chrome/Edge or type a command below.',
      );
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore cleanup errors
    }

    const recognition = new RecognitionCtor();
    recognition.lang = selectedLang;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 1;

    latestTranscriptRef.current = '';
    setTranscript('');
    setParsedResult(null);

    recognition.onstart = () => {
      setVoicePhase('listening');
    };

    recognition.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res && res[0]) {
          combined += res[0].transcript;
        }
      }
      latestTranscriptRef.current = combined.trim();
      setTranscript(latestTranscriptRef.current);
    };

    recognition.onerror = (event) => {
      setVoicePhase('idle');
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setSpeechError(
          'Microphone permission was denied. Please allow microphone access in your browser settings or type below.',
        );
      } else if (event.error === 'no-speech') {
        setSpeechError(
          selectedLang === 'ta-IN'
            ? 'குரல் கேட்கவில்லை. மைக் பட்டனை அழுத்தி தெளிவாகப் பேசவும்.'
            : 'No speech detected. Tap the microphone and speak clearly.',
        );
      } else if (event.error !== 'aborted') {
        setSpeechError(`Speech recognition error: ${event.error}. You can edit or type the command below.`);
      }
    };

    recognition.onend = () => {
      const captured = latestTranscriptRef.current.trim();
      if (captured.length > 0) {
        runParse(captured, selectedLang);
      } else {
        setVoicePhase('idle');
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setVoicePhase('idle');
      setSpeechError('Could not start microphone. Please try again.');
    }
  };

  const stopListening = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      setVoicePhase('idle');
    }
  };

  const handleCancelConfirmation = () => {
    setParsedResult(null);
    setVoicePhase('idle');
    if (ttsSupported && typeof window !== 'undefined') {
      window.speechSynthesis.cancel();
    }
  };

  const handleSelectAmbiguousCustomer = (customer: CustomerListItem) => {
    if (parsedResult?.status !== 'ambiguous_customer') return;
    setOverrideMethod(parsedResult.paymentMethod);
    setParsedResult({
      status: 'ready',
      intent: 'repayment',
      customer,
      amount: parsedResult.amount,
      paymentMethod: parsedResult.paymentMethod,
      transcript: parsedResult.transcript,
    });
    speakText(
      buildConfirmationSpeech(customer.name, parsedResult.amount, selectedLang),
      selectedLang,
    );
  };

  const isListening = voicePhase === 'listening';
  const todayYmd = getKolkataDateString();

  const readyCustomer =
    parsedResult?.status === 'ready' ? parsedResult.customer : null;
  const readyAmount = parsedResult?.status === 'ready' ? parsedResult.amount : 0;
  const exceedsOutstanding =
    readyCustomer !== null && readyAmount > readyCustomer.outstanding;
  const hasInvalidBalance =
    readyCustomer !== null &&
    (readyCustomer.outstanding <= 0 || readyCustomer.isInconsistent);

  return (
    <div className="space-y-6">
      {/* Header & Language Selector */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-5 shadow-xl shadow-black/30 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-0.5 text-xs font-medium text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Voice-First Repayment Entry</span>
            </div>
            <h1 className="mt-2.5 text-2xl font-semibold tracking-tight text-white">
              Dukaan Awaaz Voice Assistant
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Speak in Tamil or English to record customer udhaar repayments
              safely.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Language Toggle */}
            <div
              role="group"
              aria-label="Voice recognition language"
              className="inline-flex rounded-xl border border-slate-800 bg-[#060B16] p-1"
            >
              {[
                { code: 'en-IN' as const, label: 'English (IN)' },
                { code: 'ta-IN' as const, label: 'தமிழ் (IN)' },
              ].map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  disabled={isListening || isSaving}
                  onClick={() => setSelectedLang(lang.code)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    selectedLang === lang.code
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  } disabled:opacity-60`}
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>{lang.label}</span>
                </button>
              ))}
            </div>

            {/* TTS Toggle */}
            {ttsSupported ? (
              <button
                type="button"
                onClick={() => setTtsEnabled((prev) => !prev)}
                aria-label={
                  ttsEnabled ? 'Mute voice readout' : 'Enable voice readout'
                }
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060B16] px-3 text-xs font-medium text-slate-300 transition hover:border-emerald-500/40 hover:text-white"
              >
                {ttsEnabled ? (
                  <Volume2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <VolumeX className="h-4 w-4 text-slate-500" />
                )}
                <span>{ttsEnabled ? 'Voice On' : 'Muted'}</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Directory Load Error */}
      {directoryError ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{directoryError}</span>
        </div>
      ) : null}

      {/* Unsupported Browser Notice */}
      {!speechSupported ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <MicOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Live microphone recognition is unavailable in this browser (Web
            Speech API requires Chrome, Edge, or Android Chrome). You can still
            test or type commands in the box below.
          </span>
        </div>
      ) : null}

      {/* Microphone & Transcript Card */}
      <section className="rounded-3xl border border-slate-800/90 bg-[#0B1324] p-6 shadow-xl shadow-black/30 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <button
            type="button"
            disabled={!speechSupported || isSaving || Boolean(directoryError)}
            onClick={isListening ? stopListening : startListening}
            aria-label={isListening ? 'Stop listening' : 'Start speaking'}
            className={`relative flex h-28 w-28 items-center justify-center rounded-full shadow-2xl transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
              isListening
                ? 'bg-rose-500 text-white ring-8 ring-rose-500/25 animate-pulse'
                : 'bg-emerald-500 text-slate-950 shadow-emerald-500/25 hover:bg-emerald-400 ring-8 ring-emerald-500/15'
            }`}
          >
            {isListening ? (
              <MicOff className="h-11 w-11" />
            ) : (
              <Mic className="h-11 w-11" />
            )}
          </button>

          <p className="mt-4 text-sm font-semibold text-white">
            {isListening
              ? selectedLang === 'ta-IN'
                ? 'கேட்கிறது... பேசி முடித்ததும் நிறுத்த அழுத்தவும்'
                : 'Listening... Tap to stop'
              : voicePhase === 'processing'
                ? 'Understanding command...'
                : selectedLang === 'ta-IN'
                  ? 'பேச மைக் பட்டனை அழுத்தவும்'
                  : 'Tap the microphone and speak'}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Active language:{' '}
            <span className="font-medium text-emerald-300">
              {selectedLang === 'ta-IN' ? 'Tamil (ta-IN)' : 'English (en-IN)'}
            </span>{' '}
            • Loaded {customers.length} customer(s)
          </p>
        </div>

        {/* Speech Error */}
        {speechError ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{speechError}</span>
          </div>
        ) : null}

        {/* Transcript Display & Manual Edit Fallback */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (transcript.trim()) {
              runParse(transcript, selectedLang);
            }
          }}
          className="mt-6 space-y-2"
        >
          <label
            htmlFor="voice-transcript"
            className="block text-left text-xs font-medium uppercase tracking-wider text-slate-400"
          >
            Spoken Transcript (editable)
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="voice-transcript"
              type="text"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={
                selectedLang === 'ta-IN'
                  ? 'உதாரணம்: ரமேஷ் 200 ரூபாய் திருப்பி கொடுத்தார்'
                  : 'e.g., Ramesh paid 200 rupees'
              }
              className="h-11 flex-1 rounded-xl border border-slate-700/80 bg-[#060B16] px-4 text-sm text-white placeholder:text-slate-500 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
            <button
              type="submit"
              disabled={!transcript.trim() || isListening || isSaving}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#060B16] px-4 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Understand Command</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>

        {/* Sample Commands */}
        <div className="mt-5 border-t border-slate-800/80 pt-4">
          <p className="text-xs font-medium text-slate-400">
            Example commands (tap to test):
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {EXAMPLE_COMMANDS.map((example) => (
              <button
                key={example.text}
                type="button"
                disabled={isListening || isSaving}
                onClick={() => {
                  setSelectedLang(example.lang);
                  setTranscript(example.text);
                  setSpeechError(null);
                  runParse(example.text, example.lang);
                }}
                className="rounded-xl border border-slate-800 bg-[#060B16]/80 px-3 py-1.5 text-left text-xs text-slate-300 transition hover:border-emerald-500/40 hover:text-white disabled:opacity-50"
              >
                <span className="mr-1.5 text-[10px] font-semibold text-emerald-400">
                  {example.label}:
                </span>
                <span>&ldquo;{example.text}&rdquo;</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Success Banner */}
      {savedBanner ? (
        <section
          role="status"
          className="rounded-3xl border border-emerald-500/35 bg-emerald-500/10 p-6 shadow-xl shadow-black/25"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  Repayment Recorded Successfully
                </h2>
                <p className="mt-1 text-sm text-emerald-100">
                  Saved {formatINR(savedBanner.amount)} repayment from{' '}
                  <strong>{savedBanner.customerName}</strong>.
                  {typeof savedBanner.remainingBalance === 'number'
                    ? ` Remaining udhaar balance: ${formatINR(savedBanner.remainingBalance)}.`
                    : ''}
                </p>
              </div>
            </div>

            <Link
              href={`/customers/${savedBanner.customerId}`}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <span>View Customer Ledger</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      ) : null}

      {/* Ambiguous Customer Picker */}
      {parsedResult?.status === 'ambiguous_customer' ? (
        <section className="rounded-3xl border border-amber-500/35 bg-[#0B1324] p-6 shadow-xl shadow-black/30">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="flex-1">
              <h2 className="text-base font-semibold text-white">
                Select Exact Customer
              </h2>
              <p className="mt-1 text-xs text-slate-300">
                {parsedResult.message} (Amount: {formatINR(parsedResult.amount)})
              </p>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {parsedResult.candidates.map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => handleSelectAmbiguousCustomer(candidate)}
                    className="flex items-center justify-between rounded-2xl border border-slate-700 bg-[#060B16] px-4 py-3 text-left transition hover:border-emerald-500"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {candidate.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {candidate.phone ?? 'No phone'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-sm font-semibold text-sky-300">
                        {formatINR(candidate.outstanding)}
                      </p>
                      <p className="text-[10px] text-slate-400">due</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Parse Error / Unsupported Command Feedback */}
      {parsedResult &&
      parsedResult.status !== 'ready' &&
      parsedResult.status !== 'ambiguous_customer' ? (
        <section
          role="alert"
          className="rounded-3xl border border-amber-500/35 bg-amber-500/10 p-5 text-sm text-amber-100"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div className="space-y-1.5">
              <p className="font-semibold text-white">
                {parsedResult.status === 'unsupported_intent'
                  ? 'Unsupported Command in Current Phase'
                  : 'Needs Clarification'}
              </p>
              <p className="text-xs leading-relaxed text-amber-100/90">
                {parsedResult.message}
              </p>
              {parsedResult.status === 'customer_not_found' ? (
                <Link
                  href="/customers?action=new"
                  className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-emerald-300 hover:underline"
                >
                  <span>Go to Customers to add or verify customer name</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {/* Explicit Confirmation Card (Never auto-saves!) */}
      {parsedResult?.status === 'ready' && readyCustomer ? (
        <section className="rounded-3xl border border-emerald-500/35 bg-[#0B1324] p-6 shadow-2xl shadow-black/40">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  Confirm Repayment Before Saving
                </h2>
                <p className="text-xs text-slate-400">
                  Review details below. Nothing is saved until you press Confirm.
                </p>
              </div>
            </div>

            {ttsSupported ? (
              <button
                type="button"
                onClick={() =>
                  speakText(
                    buildConfirmationSpeech(
                      readyCustomer.name,
                      readyAmount,
                      selectedLang,
                    ),
                    selectedLang,
                  )
                }
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-[#060B16] px-2.5 text-xs text-slate-300 hover:text-white"
              >
                <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                <span>Speak again</span>
              </button>
            ) : null}
          </div>

          {repaymentState.status === 'error' && repaymentState.message ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{repaymentState.message}</span>
            </div>
          ) : null}

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-[#060B16]/80 p-4">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Customer
              </p>
              <p className="mt-1 text-base font-semibold text-white">
                {readyCustomer.name}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Current due:{' '}
                <span className="font-mono text-sky-300">
                  {formatINR(readyCustomer.outstanding)}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#060B16]/80 p-4">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Action &amp; Amount
              </p>
              <p className="mt-1 font-mono text-xl font-semibold text-emerald-300">
                {formatINR(readyAmount)}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                Udhaar Repayment • {todayYmd}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#060B16]/80 p-4">
              <label
                htmlFor="voice-payment-method"
                className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Payment Method</span>
              </label>
              <select
                id="voice-payment-method"
                value={overrideMethod}
                onChange={(e) =>
                  setOverrideMethod(e.target.value as RepaymentPaymentMethod)
                }
                className="mt-2 h-9 w-full rounded-lg border border-slate-700 bg-[#0B1324] px-2.5 text-xs font-medium text-white focus:border-emerald-500 focus:outline-none"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          {hasInvalidBalance ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>
                {readyCustomer.isInconsistent
                  ? 'This customer has an inconsistent ledger balance (repayments exceed credit sales). Repayments are blocked.'
                  : `${readyCustomer.name} currently has ₹0 outstanding udhaar, so no repayment can be recorded.`}
              </span>
            </div>
          ) : exceedsOutstanding ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>
                Repayment amount ({formatINR(readyAmount)}) exceeds{' '}
                {readyCustomer.name}&apos;s outstanding balance of{' '}
                {formatINR(readyCustomer.outstanding)}.
              </span>
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-400">
              After saving, remaining udhaar balance will be{' '}
              <span className="font-mono font-semibold text-white">
                {formatINR(readyCustomer.outstanding - readyAmount)}
              </span>
              .
            </p>
          )}

          <form
            action={submitRepayment}
            className="mt-5 flex flex-wrap items-center justify-end gap-3"
          >
            <input type="hidden" name="customerId" value={readyCustomer.id} />
            <input type="hidden" name="amount" value={String(readyAmount)} />
            <input type="hidden" name="paymentMethod" value={overrideMethod} />
            <input type="hidden" name="paymentDate" value={todayYmd} />

            <button
              type="button"
              disabled={isSaving}
              onClick={handleCancelConfirmation}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-700 bg-[#060B16] px-4 text-xs font-semibold text-slate-300 transition hover:border-slate-500 hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
              <span>Cancel</span>
            </button>

            <button
              type="submit"
              disabled={isSaving || hasInvalidBalance || exceedsOutstanding}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-500 px-5 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving via RPC...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Confirm &amp; Save Repayment</span>
                </>
              )}
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
