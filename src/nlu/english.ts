import type { Category } from '../conversation/reducer';

const units = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const teens = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tens = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const scales = new Map([
  ['billion', 1_000_000_000], ['crore', 10_000_000], ['million', 1_000_000],
  ['lakh', 100_000], ['thousand', 1_000],
]);

export function normalize(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim().replace(/\s+/g, ' ');
}

function digit(word: string) {
  if (/^\d$/.test(word)) return Number(word);
  return (word === 'oh' || word === 'o') ? 0 : units.indexOf(word);
}

function underHundred(words: string[]) {
  const first = words[0];
  if (words.length === 1 && digit(first) >= 0) return digit(first);
  if (words.length === 1 && teens.includes(first)) return 10 + teens.indexOf(first);
  const tensIndex = tens.indexOf(first);
  if (tensIndex < 0 || words.length > 2) return undefined;
  const last = words.length === 2 ? digit(words[1]) : 0;
  if (last < 0 || (words.length === 2 && last === 0)) return undefined;
  return 20 + 10 * tensIndex + last;
}

function underThousand(words: string[]) {
  if (words[1] !== 'hundred') return underHundred(words);
  const hundreds = digit(words[0]);
  if (hundreds <= 0) return undefined;
  if (words.length === 2) return hundreds * 100;
  const remainder = underHundred(words.slice(2));
  return remainder === undefined ? undefined : hundreds * 100 + remainder;
}

export function parseDigits(text: string): string | undefined {
  if (!/^[a-z\d\s,.-]+$/i.test(text) || /\d\s*\.\s*\d/.test(text) || /^\s*-/.test(text)) return;
  const words = normalize(text).split(' ');
  if (!words[0]) return;
  let digits = '';
  for (let index = 0; index < words.length; index++) {
    const word = words[index];
    if (/^\d+$/.test(word)) {
      digits += word;
    } else if (word === 'double' || word === 'triple') {
      const repeated = digit(words[++index] ?? '');
      if (repeated < 0) break;
      digits += String(repeated).repeat(word === 'double' ? 2 : 3);
    } else {
      const value = digit(word);
      if (value < 0) break;
      digits += value;
    }
    if (index === words.length - 1) return digits;
  }

  let total = 0;
  let previousScale = Infinity;
  let group: string[] = [];
  for (const word of words) {
    if (word === 'and' && (group.at(-1) === 'hundred' || (!group.length && total > 0))) continue;
    const scale = scales.get(word);
    if (scale === undefined) {
      group.push(word);
      continue;
    }
    const amount = underThousand(group);
    if (!amount || scale >= previousScale) return;
    total += amount * scale;
    previousScale = scale;
    group = [];
  }
  const remainder = group.length ? underThousand(group) : 0;
  if (remainder !== undefined && remainder < previousScale) return String(total + remainder);
}

export function parseYesNo(text: string): 'yes' | 'no' | 'unclear' {
  const answer = normalize(text);
  if (['yes', 'yes please', 'yes that s right', 'yes that is right', 'yes that s correct', 'yes confirm', 'yes submit', 'yes submit it'].includes(answer)) return 'yes';
  if (['no', 'no thanks', 'no thank you', 'no that s wrong', 'no that is wrong', 'no don t submit'].includes(answer)) return 'no';
  return 'unclear';
}

export function parseCategory(text: string): Category | undefined {
  const answer = normalize(text);
  if (/^(?:(?:my |the )?bill is )?(?:too high|high bill|high|higher than usual)$/.test(answer)) return 'high_bill';
  if (/^(?:wrong (?:meter )?reading|(?:the |my )?(?:meter )?reading is (?:wrong|incorrect)|incorrect (?:meter )?reading)$/.test(answer)) return 'wrong_reading';
  if (['something else', 'other', 'other issue'].includes(answer)) return 'other';
}
