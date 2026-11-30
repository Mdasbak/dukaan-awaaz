import type { CustomerListItem } from '@/lib/customers/queries';
import type { RepaymentPaymentMethod } from '@/lib/validators/customers';

export type VoiceLanguageCode = 'en-IN' | 'ta-IN';

export type ParsedRepaymentCommand =
  | {
      status: 'ready';
      intent: 'repayment';
      customer: CustomerListItem;
      amount: number;
      paymentMethod: RepaymentPaymentMethod;
      transcript: string;
    }
  | {
      status: 'ambiguous_customer';
      intent: 'repayment';
      candidates: CustomerListItem[];
      amount: number;
      paymentMethod: RepaymentPaymentMethod;
      transcript: string;
      message: string;
    }
  | {
      status: 'customer_not_found';
      intent: 'repayment';
      amount: number;
      paymentMethod: RepaymentPaymentMethod;
      transcript: string;
      message: string;
    }
  | {
      status: 'ambiguous_amount';
      intent: 'repayment';
      amounts: number[];
      transcript: string;
      message: string;
    }
  | {
      status: 'missing_amount';
      intent: 'repayment';
      customer?: CustomerListItem;
      transcript: string;
      message: string;
    }
  | {
      status: 'unsupported_intent';
      detectedType: 'credit_sale' | 'sale_or_expense';
      transcript: string;
      message: string;
    }
  | {
      status: 'unrecognized';
      transcript: string;
      message: string;
    };

const TAMIL_WORD_NUMBERS: Record<string, number> = {
  நூறு: 100,
  இருநூறு: 200,
  முன்னூறு: 300,
  நானூறு: 400,
  ஐநூறு: 500,
  அறுநூறு: 600,
  எழுநூறு: 700,
  எண்ணூறு: 800,
  தொள்ளாயிரம்: 900,
  ஆயிரம்: 1000,
  ரெண்டாயிரம்: 2000,
  இரண்டாயிரம்: 2000,
  ஐயாயிரம்: 5000,
};

const REPAYMENT_CUES = [
  // English
  'paid back',
  'gave back',
  'paid',
  'repaid',
  'repayment',
  'received',
  'collected',
  'returned',
  'settled',
  'cleared',
  'payment',
  'udhaar paid',
  'credit paid',
  // Tanglish
  'koduthar',
  'koduthanga',
  'koduthan',
  'kodutha',
  'thiruppi',
  'kattinar',
  'kattinanga',
  'vasool',
  'varavu',
  // Tamil
  'திருப்பி',
  'கொடுத்தார்',
  'கொடுத்தாங்க',
  'கொடுத்தான்',
  'கொடுத்தாள்',
  'கொடுத்தது',
  'கட்டினார்',
  'கட்டினாங்க',
  'செலுத்தினார்',
  'செலுத்தாங்க',
  'வசூல்',
  'வரவு',
  'அடைத்தார்',
  'வாங்கியாச்சு',
];

const CREDIT_SALE_CUES = [
  'credit sale',
  'on credit',
  'udhaar',
  'udhar',
  'bakki',
  'kadan koduthen',
  'கடன் கொடுத்தேன்',
  'கடனுக்கு',
  'கடன் விற்றேன்',
  'பாக்கி எழுது',
];

const SALE_OR_EXPENSE_CUES = [
  'cash sale',
  'expense',
  'expenses',
  'spent',
  'bought',
  'விற்பனை',
  'செலவு',
  'செலவானது',
  'வாங்கினேன்',
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[₹.,!?;:'"()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const TAMIL_INDEPENDENT_VOWELS: Record<string, string> = {
  அ: 'a',
  ஆ: 'aa',
  இ: 'i',
  ஈ: 'ee',
  உ: 'u',
  ஊ: 'oo',
  எ: 'e',
  ஏ: 'e',
  ஐ: 'ai',
  ஒ: 'o',
  ஓ: 'o',
  ஔ: 'au',
};

const TAMIL_CONSONANTS: Record<string, string> = {
  க: 'k',
  ங: 'ng',
  ச: 's',
  ஞ: 'nj',
  ட: 't',
  ண: 'n',
  த: 'th',
  ந: 'n',
  ப: 'p',
  ம: 'm',
  ய: 'y',
  ர: 'r',
  ல: 'l',
  வ: 'v',
  ழ: 'zh',
  ள: 'l',
  ற: 'r',
  ன: 'n',
  ஜ: 'j',
  ஷ: 'sh',
  ஸ: 's',
  ஹ: 'h',
};

const TAMIL_VOWEL_SIGNS: Record<string, string> = {
  '\u0bbe': 'aa', // ா
  '\u0bbf': 'i', // ி
  '\u0bc0': 'ee', // ீ
  '\u0bc1': 'u', // ு
  '\u0bc2': 'oo', // ூ
  '\u0bc6': 'e', // ெ
  '\u0bc7': 'e', // ே
  '\u0bc8': 'ai', // ை
  '\u0bca': 'o', // ொ
  '\u0bcb': 'o', // ோ
  '\u0bcc': 'au', // ௌ
};

const TAMIL_PULLI = '\u0bcd'; // ்

function transliterateTamilToLatin(input: string): string {
  let out = '';
  const chars = Array.from(input);

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (ch in TAMIL_INDEPENDENT_VOWELS) {
      out += TAMIL_INDEPENDENT_VOWELS[ch];
      continue;
    }

    if (ch in TAMIL_CONSONANTS) {
      const base = TAMIL_CONSONANTS[ch];
      const next = chars[i + 1];

      if (next === TAMIL_PULLI) {
        out += base;
        i += 1;
      } else if (next && next in TAMIL_VOWEL_SIGNS) {
        out += base + TAMIL_VOWEL_SIGNS[next];
        i += 1;
      } else {
        out += `${base}a`;
      }
      continue;
    }

    out += ch;
  }

  return out;
}

function phoneticKey(token: string): string {
  const latin = transliterateTamilToLatin(token.toLowerCase());
  return latin
    .replace(/[^a-z0-9]/g, '')
    .replace(/aa/g, 'a')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u')
    .replace(/sh|ch/g, 's')
    .replace(/th|dh/g, 't')
    .replace(/bh/g, 'b')
    .replace(/ph/g, 'p')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/zh/g, 'l')
    .replace(/g/g, 'k')
    .replace(/d/g, 't')
    .replace(/b/g, 'p')
    .replace(/w/g, 'v')
    .replace(/(.)\1+/g, '$1');
}

function extractAmounts(transcript: string): number[] {
  const cleaned = transcript.replace(/(\d),(?=\d)/g, '$1');
  const matches = cleaned.match(/\d+(?:\.\d{1,2})?/g) ?? [];
  const unique = new Set<number>();

  for (const raw of matches) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0) {
      unique.add(Math.round(parsed * 100) / 100);
    }
  }

  if (unique.size === 0) {
    const normalized = normalizeText(transcript);
    for (const [word, value] of Object.entries(TAMIL_WORD_NUMBERS)) {
      if (normalized.includes(word)) {
        unique.add(value);
      }
    }
  }

  return Array.from(unique);
}

function extractPaymentMethod(transcript: string): RepaymentPaymentMethod {
  const lower = transcript.toLowerCase();

  if (
    /\b(upi|gpay|google\s*pay|phonepe|paytm|bhim|qr)\b/.test(lower) ||
    /யுபிஐ|ஜிபே|கூகுள்\s*பே|போன்பே/.test(lower)
  ) {
    return 'upi';
  }
  if (
    /\b(bank|neft|imps|rtgs|account\s*transfer|cheque)\b/.test(lower) ||
    /வங்கி|அக்கவுண்ட்/.test(lower)
  ) {
    return 'bank';
  }
  if (/\b(other)\b/.test(lower)) {
    return 'other';
  }
  return 'cash';
}

function includesAnyCue(normalized: string, cues: readonly string[]): boolean {
  return cues.some((cue) => normalized.includes(cue));
}

function matchCustomersInTranscript(
  transcript: string,
  customers: readonly CustomerListItem[],
): {
  exact: CustomerListItem[];
  partial: CustomerListItem[];
  phonetic: CustomerListItem[];
} {
  const normalizedTranscript = ` ${normalizeText(transcript)} `;
  const rawTokens = normalizedTranscript
    .trim()
    .split(' ')
    .filter((t) => t.length >= 2);
  const transcriptTokens = new Set(rawTokens);
  const transcriptPhoneticTokens = new Set(
    rawTokens.map((t) => phoneticKey(t)).filter((k) => k.length >= 3),
  );

  const exact: CustomerListItem[] = [];
  const partial: CustomerListItem[] = [];
  const phonetic: CustomerListItem[] = [];

  for (const customer of customers) {
    const normalizedName = normalizeText(customer.name);
    if (!normalizedName) continue;

    if (normalizedTranscript.includes(` ${normalizedName} `)) {
      exact.push(customer);
      continue;
    }

    const nameTokens = normalizedName
      .split(' ')
      .filter((token) => token.length >= 3);

    if (nameTokens.some((token) => transcriptTokens.has(token))) {
      partial.push(customer);
      continue;
    }

    if (
      nameTokens.some((token) => {
        const key = phoneticKey(token);
        return key.length >= 3 && transcriptPhoneticTokens.has(key);
      })
    ) {
      phonetic.push(customer);
    }
  }

  return { exact, partial, phonetic };
}

/**
 * Parses a spoken/typed Tamil or English command strictly for customer repayment
 * intent without silently guessing ambiguous customers or amounts.
 */
export function parseVoiceCommand(
  rawTranscript: string,
  customers: readonly CustomerListItem[],
  language: VoiceLanguageCode,
): ParsedRepaymentCommand {
  const transcript = rawTranscript.trim();
  const normalized = normalizeText(transcript);
  const isTamil = language === 'ta-IN';

  if (!normalized) {
    return {
      status: 'unrecognized',
      transcript,
      message: isTamil
        ? 'குரல் பதிவு காலியாக உள்ளது. மீண்டும் முயற்சிக்கவும்.'
        : 'No speech detected. Please tap the mic and speak clearly.',
    };
  }

  // Explicitly block unsupported intents (Phase 5: transactions INSERT disabled)
  const hasRepaymentCue = includesAnyCue(normalized, REPAYMENT_CUES);
  const hasCreditSaleCue = includesAnyCue(normalized, CREDIT_SALE_CUES);
  const hasSaleOrExpenseCue = includesAnyCue(normalized, SALE_OR_EXPENSE_CUES);

  if (hasCreditSaleCue && !hasRepaymentCue) {
    return {
      status: 'unsupported_intent',
      detectedType: 'credit_sale',
      transcript,
      message: isTamil
        ? 'புதிய கடன் விற்பனை (Phase 5) இன்னும் இயக்கப்படவில்லை. இப்போது வாடிக்கையாளர் கடன் வரவு (repayment) மட்டுமே குரல் மூலம் பதிவு செய்ய முடியும்.'
        : 'New credit sales cannot be saved yet because transaction entry is reserved for Phase 5. Voice Assistant currently supports customer repayments.',
    };
  }

  if (hasSaleOrExpenseCue && !hasRepaymentCue) {
    return {
      status: 'unsupported_intent',
      detectedType: 'sale_or_expense',
      transcript,
      message: isTamil
        ? 'விற்பனை மற்றும் செலவு பதிவுகள் (Phase 5) இன்னும் இயக்கப்படவில்லை. இப்போது வாடிக்கையாளர் கடன் வரவு (repayment) மட்டுமே பதிவு செய்ய முடியும்.'
        : 'Cash sales and expenses cannot be saved yet (Phase 5). Voice Assistant currently supports customer repayments.',
    };
  }

  if (!hasRepaymentCue) {
    return {
      status: 'unrecognized',
      transcript,
      message: isTamil
        ? 'கடன் வரவு (repayment) கட்டளை புரியவில்லை. உதாரணம்: "ரமேஷ் 200 ரூபாய் திருப்பி கொடுத்தார்".'
        : 'Could not recognize a repayment command. Try saying: "Ramesh paid 200 rupees".',
    };
  }

  const amounts = extractAmounts(transcript);
  if (amounts.length === 0) {
    const { exact, partial, phonetic } = matchCustomersInTranscript(
      transcript,
      customers,
    );
    const matched =
      exact.length === 1
        ? exact[0]
        : partial.length === 1
          ? partial[0]
          : phonetic.length === 1
            ? phonetic[0]
            : undefined;
    return {
      status: 'missing_amount',
      intent: 'repayment',
      customer: matched,
      transcript,
      message: isTamil
        ? 'தொகையைக் கண்டறிய முடியவில்லை. தொகையுடன் மீண்டும் சொல்லவும்.'
        : 'Could not detect the repayment amount. Please include the rupee amount.',
    };
  }

  if (amounts.length > 1) {
    return {
      status: 'ambiguous_amount',
      intent: 'repayment',
      amounts,
      transcript,
      message: isTamil
        ? `பல தொகைகள் (${amounts.join(', ')}) உள்ளன. ஒரே ஒரு தொகையைத் தெளிவாகச் சொல்லவும்.`
        : `Multiple amounts detected (${amounts.join(', ')}). Please repeat with a single clear amount.`,
    };
  }

  const amount = amounts[0];
  const paymentMethod = extractPaymentMethod(transcript);
  const { exact, partial, phonetic } = matchCustomersInTranscript(
    transcript,
    customers,
  );

  if (exact.length === 1) {
    return {
      status: 'ready',
      intent: 'repayment',
      customer: exact[0],
      amount,
      paymentMethod,
      transcript,
    };
  }

  if (exact.length > 1) {
    return {
      status: 'ambiguous_customer',
      intent: 'repayment',
      candidates: exact,
      amount,
      paymentMethod,
      transcript,
      message: isTamil
        ? 'ஒன்றுக்கு மேற்பட்ட வாடிக்கையாளர்கள் பொருந்துகிறார்கள். சரியானவரைத் தேர்ந்தெடுக்கவும்.'
        : 'Multiple customers match that name. Please select the exact customer below.',
    };
  }

  if (partial.length === 1) {
    return {
      status: 'ready',
      intent: 'repayment',
      customer: partial[0],
      amount,
      paymentMethod,
      transcript,
    };
  }

  if (partial.length > 1) {
    return {
      status: 'ambiguous_customer',
      intent: 'repayment',
      candidates: partial,
      amount,
      paymentMethod,
      transcript,
      message: isTamil
        ? 'ஒன்றுக்கு மேற்பட்ட வாடிக்கையாளர்கள் பொருந்துகிறார்கள். சரியானவரைத் தேர்ந்தெடுக்கவும்.'
        : 'Multiple customers share that name. Please choose the exact customer below.',
    };
  }

  if (phonetic.length === 1) {
    return {
      status: 'ready',
      intent: 'repayment',
      customer: phonetic[0],
      amount,
      paymentMethod,
      transcript,
    };
  }

  if (phonetic.length > 1) {
    return {
      status: 'ambiguous_customer',
      intent: 'repayment',
      candidates: phonetic,
      amount,
      paymentMethod,
      transcript,
      message: isTamil
        ? 'ஒன்றுக்கு மேற்பட்ட வாடிக்கையாளர்கள் பொருந்துகிறார்கள். சரியானவரைத் தேர்ந்தெடுக்கவும்.'
        : 'Multiple customers match that name. Please choose the exact customer below.',
    };
  }

  return {
    status: 'customer_not_found',
    intent: 'repayment',
    amount,
    paymentMethod,
    transcript,
    message: isTamil
      ? 'உங்கள் வாடிக்கையாளர் பட்டியலில் பொருந்தும் பெயர் கிடைக்கவில்லை.'
      : 'No matching customer found in your customer list. Please check the name or add the customer first.',
  };
}
