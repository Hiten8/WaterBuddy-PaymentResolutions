import type { Category } from '../conversation/reducer';

export type Control = 'repeat' | 'go back' | 'start over' | 'help' | 'stop' | 'change' | 'skip' | 'continue' | 'retry';

export interface SpeechWords {
  digits: string[];
  numbers: string[];
  aliases: Record<string, number>;
  scales: Record<string, number>;
  compoundTens?: { stems: string[]; endings: string[] };
  hundreds?: Record<string, number>;
  conjunction: string;
  yes: string[];
  no: string[];
  categories: Record<Category, string[]>;
  commands: Record<Control, string[]>;
  hazard: RegExp;
}

export function normalizeNumerals(text: string) {
  return text.replace(/\p{Decimal_Number}/gu, (digit) => {
    const codePoint = digit.codePointAt(0)!;
    let first = codePoint;
    while (/\p{Decimal_Number}/u.test(String.fromCodePoint(first - 1))) first--;
    return String((codePoint - first) % 10);
  });
}

function fold(text: string) {
  return normalizeNumerals(text.normalize('NFC').toLowerCase().replace(/[\u200c\u200d]/gu, ''));
}

export function normalizeAnswer(text: string) {
  return fold(text).replace(/[^\p{L}\p{M}0-9\s]/gu, ' ').trim().replace(/\s+/gu, ' ');
}

export function localizedParsers(words: SpeechWords) {
  const numbers = new Map([...words.digits, ...words.numbers].map((word, index) => [fold(word), index]));
  for (const [word, value] of Object.entries(words.aliases)) numbers.set(fold(word), value);
  words.compoundTens?.stems.forEach((stem, index) => {
    words.compoundTens?.endings.forEach((ending, unit) => numbers.set(fold(stem + ending), (index + 2) * 10 + unit + 1));
  });
  const scales = new Map(Object.entries(words.scales).map(([word, value]) => [fold(word), value]));
  const hundreds = new Map(Object.entries(words.hundreds ?? {}).map(([word, value]) => [fold(word), value]));
  const conjunction = fold(words.conjunction);
  const yes = new Set(words.yes.map(normalizeAnswer));
  const no = new Set(words.no.map(normalizeAnswer));
  const category = new Map((Object.keys(words.categories) as Category[]).flatMap((key) =>
    words.categories[key].map((phrase) => [normalizeAnswer(phrase), key] as const)));

  function parseDigits(text: string): string | undefined {
    const numberText = fold(text).trim();
    if (!/^[\p{L}\p{M}0-9\s,.।-]+$/u.test(numberText) || /\d\s*\.\s*\d|^-/.test(numberText)) return;
    const tokens = normalizeAnswer(numberText).split(' ');
    if (!tokens[0] || tokens.at(-1) === conjunction) return;
    const digitParts = tokens.map((token) => {
      if (/^\d+$/.test(token)) return token;
      const value = numbers.get(token);
      return value !== undefined && value < 10 ? String(value) : undefined;
    });
    if (digitParts.every((part) => part !== undefined)) return digitParts.join('');

    let total = 0;
    let group = 0;
    let pending: number | undefined;
    let largerScale = Infinity;
    let usedHundred = false;
    let canJoin = false;
    for (const token of tokens) {
      if (token === conjunction && canJoin) {
        canJoin = false;
        continue;
      }
      const scale = scales.get(token);
      const compoundHundred = hundreds.get(token);
      if (compoundHundred !== undefined) {
        if (usedHundred || pending !== undefined) return;
        group = compoundHundred;
        usedHundred = true;
      } else if (scale === 100 && !usedHundred && (pending ?? 1) > 0 && (pending ?? 1) < 100) {
        group = (pending ?? 1) * scale;
        usedHundred = true;
      } else if (scale !== undefined) {
        const amount = group + (pending ?? 0);
        if (scale === 100 || scale >= largerScale || (largerScale !== Infinity && amount * scale >= largerScale)) return;
        if (!amount && (pending !== undefined || total > 0)) return;
        total += (amount || 1) * scale;
        largerScale = scale;
        group = 0;
        usedHundred = false;
      } else {
        const value = /^\d{1,2}$/.test(token) ? Number(token) : numbers.get(token);
        if (value === undefined || pending !== undefined) return;
        pending = value;
        canJoin = false;
        continue;
      }
      pending = undefined;
      canJoin = true;
    }
    const remainder = group + (pending ?? 0);
    return remainder < largerScale && Number.isSafeInteger(total + remainder) ? String(total + remainder) : undefined;
  }

  return {
    parseDigits,
    parseCategory: (text: string) => category.get(normalizeAnswer(text)),
    parseYesNo: (text: string) => {
      const answer = normalizeAnswer(text);
      return yes.has(answer) ? 'yes' : no.has(answer) ? 'no' : 'unclear';
    },
  } as const;
}
