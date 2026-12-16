// Editorial formatting & category helpers for the Studio Arella Public Blog

export const PRIMARY_NAV_CATEGORIES = [
  { label: 'All News', value: '' },
  { label: 'Politics', value: 'POLITICS' },
  { label: 'Business', value: 'BUSINESS' },
  { label: 'Technology', value: 'TECHNOLOGY' },
  { label: 'Culture', value: 'CULTURE' },
  { label: 'World', value: 'WORLD' },
  { label: 'Sports', value: 'SPORTS' },
] as const;

export const ALL_FILTER_CATEGORIES = [
  { label: 'All Stories', value: '' },
  { label: 'Politics', value: 'POLITICS' },
  { label: 'Business', value: 'BUSINESS' },
  { label: 'Technology', value: 'TECHNOLOGY' },
  { label: 'Culture', value: 'CULTURE' },
  { label: 'World', value: 'WORLD' },
  { label: 'Sports', value: 'SPORTS' },
  { label: 'Health', value: 'HEALTH' },
  { label: 'Science', value: 'SCIENCE' },
] as const;

const PRESERVED_ACRONYMS = new Set([
  'ADC', 'APC', 'PDP', 'LP', 'NNPP', 'APGA', 'SDP', 'YPP',
  'INEC', 'EDOGIS', 'RMD', 'NCS', 'EFCC', 'ICPC', 'CBN', 'NNPC',
  'NDDC', 'FERMA', 'NEMA', 'FRSC', 'JAMB', 'WAEC', 'NYSC', 'ASUU',
  'NLC', 'TUC', 'NBA', 'NMA', 'NUJ', 'NCC', 'NITDA', 'FIRS', 'FAAC',
  'ECOWAS', 'AU', 'UN', 'EU', 'US', 'USA', 'UK', 'UAE', 'IMF', 'WTO', 'WHO',
  'AI', 'IT', 'EV', 'EVS', 'DOOH', 'OOH', 'LED', 'LCD', 'TV', 'FM',
  'CEO', 'CFO', 'CTO', 'COO', 'DG', 'MD', 'VP', 'SAN', 'GCFR', 'GCON',
  'GDP', 'VAT', 'FX', 'SME', 'SMES', 'NGO', 'NGOS', 'VIP', 'POS', 'ATM',
  'B2B', 'B2C', 'API', 'IOS', 'VR', 'AR', 'XR', 'ID', 'HQ',
]);

const SPECIAL_BRANDS: Record<string, string> = {
  BEMSSOFT: 'BemsSoft',
  BEMS: 'Bems',
  IPHONE: 'iPhone',
  IPAD: 'iPad',
  MACOS: 'macOS',
  YOUTUBE: 'YouTube',
  WHATSAPP: 'WhatsApp',
  TIKTOK: 'TikTok',
  LINKEDIN: 'LinkedIn',
  PAYSTACK: 'Paystack',
};

const LOWERCASE_CONNECTORS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from',
  'in', 'into', 'nor', 'of', 'on', 'onto', 'or', 'per', 'so',
  'the', 'to', 'up', 'via', 'vs', 'with', 'yet',
]);

function formatSingleToken(rawWord: string, forceCapitalize: boolean): string {
  if (!rawWord) return rawWord;

  // Match leading punctuation, core token, and trailing punctuation
  const match = rawWord.match(/^([^a-zA-Z0-9₦]*)([a-zA-Z0-9'’₦]+)(.*)$/);
  if (!match) return rawWord;

  const [, prefix, core, suffix] = match;
  const normalizedApostrophe = core.replace(/’/g, "'");
  const [base, possessive] = normalizedApostrophe.split("'");
  const upperBase = base.toUpperCase();

  let formattedBase: string;

  if (SPECIAL_BRANDS[upperBase]) {
    formattedBase = SPECIAL_BRANDS[upperBase];
  } else if (PRESERVED_ACRONYMS.has(upperBase)) {
    formattedBase = upperBase;
  } else if (/^N\d+/i.test(base) || /^₦\d+/.test(base)) {
    // Nigerian Naira shorthand like N750 -> N750
    formattedBase = base.toUpperCase();
  } else if (/^\d/.test(base)) {
    // Ordinals or numbers like 2027, 66, 1ST, 2ND
    formattedBase = /^\d+(ST|ND|RD|TH)$/i.test(base) ? base.toLowerCase() : base;
  } else {
    const lower = base.toLowerCase();
    if (!forceCapitalize && LOWERCASE_CONNECTORS.has(lower)) {
      formattedBase = lower;
    } else {
      formattedBase = lower.charAt(0).toUpperCase() + lower.slice(1);
    }
  }

  const formattedPossessive = possessive !== undefined ? `'${possessive.toLowerCase()}` : '';
  return `${prefix}${formattedBase}${formattedPossessive}${suffix}`;
}

/**
 * Converts shouting ALL-CAPS headlines from wire/newsroom copy into poised
 * editorial Title Case while preserving acronyms (ADC, APC, INEC, EDOGIS, AI...)
 * and leaving mixed-case headlines untouched.
 */
export function formatHeadline(title?: string | null): string {
  if (!title) return '';
  const trimmed = title.trim();
  const lettersOnly = trimmed.replace(/[^a-zA-Z]/g, '');
  if (lettersOnly.length < 5) return trimmed;

  // Check if >= 85% of letters are uppercase (handles ALL-CAPS headlines safely)
  const upperCount = lettersOnly.replace(/[^A-Z]/g, '').length;
  const isAllCaps = upperCount / lettersOnly.length >= 0.85;
  if (!isAllCaps) return trimmed;

  const spaceTokens = trimmed.split(/\s+/);
  let forceNextCap = true;

  return spaceTokens
    .map((token, idx) => {
      const isFirstOrLast = idx === 0 || idx === spaceTokens.length - 1;
      // Handle hyphenated compounds such as SOUTH-EAST or VICE-PRESIDENTIAL
      const parts = token.split('-');
      const formatted = parts
        .map((part, pIdx) =>
          formatSingleToken(part, isFirstOrLast || forceNextCap || pIdx > 0)
        )
        .join('-');

      // Capitalize word immediately following a colon, em-dash, or question mark
      forceNextCap = /[:?!—–]$/.test(token);
      return formatted;
    })
    .join(' ');
}

export function formatEditorialDate(
  dateStr?: string | null,
  variant: 'short' | 'long' = 'short'
): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: variant === 'long' ? 'long' : 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatCompactCount(n?: number | null): string {
  const num = Number(n || 0);
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(num % 1_000_000 === 0 ? 0 : 1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(num % 1_000 === 0 ? 0 : 1)}k`;
  return String(num);
}

export function getReadingMinutes(
  readingTimeMinutes?: number | null,
  content?: string | null
): number {
  if (readingTimeMinutes && readingTimeMinutes > 0) return readingTimeMinutes;
  if (!content) return 3;
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.round(words / 200));
}
