import type { ComplaintDraft, Lang } from '../conversation/reducer';
import { parseCategory, parseDigits, parseYesNo } from '../nlu/english';
import { localizedParsers, normalizeAnswer, type Control } from '../nlu/localized';
import { en, type Locale } from './en';
import { hi, hiWords } from './hi';
import { kn, knWords } from './kn';

export type { Locale, VoicePromptKey } from './en';

export const defaultLang: Lang = 'en-IN';
export const locales: Record<Lang, Locale> = { 'en-IN': en, 'kn-IN': kn, 'hi-IN': hi };

const englishCommands: Record<Control, string[]> = {
  repeat: ['repeat'], 'go back': ['go back'], 'start over': ['start over'], help: ['help'], stop: ['stop'],
  change: ['change'], skip: ['skip', 'skip reading', 'skip the reading'], continue: ['continue', 'next'], retry: ['retry'],
};
const englishHazard = /\b(?:sparks?|sparking|(?:fallen|downed) (?:power lines?|wires?)|shocks?|shocked|electrocut(?:ed|ion))\b/i;
const speech = {
  'en-IN': { parseCategory, parseDigits, parseYesNo, commands: englishCommands, hazard: englishHazard },
  'hi-IN': { ...localizedParsers(hiWords), ...hiWords, summary: hi.summary, summaryReading: hi.summaryReading },
  'kn-IN': { ...localizedParsers(knWords), ...knWords, summary: kn.summary, summaryReading: kn.summaryReading },
};

export function speechFor(lang: Lang) {
  return speech[lang];
}

export function isHazard(text: string, lang: Lang) {
  return englishHazard.test(text) || speechFor(lang).hazard.test(normalizeAnswer(text));
}

export function formatText(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? ''));
}

export function spokenDigits(digits: string, lang: Lang) {
  const grammar = speechFor(lang);
  return [...digits].map((digit) => 'digits' in grammar ? grammar.digits[Number(digit)] : digit).join(', ');
}

export function complaintSummary(draft: Omit<ComplaintDraft, 'confirmedAt'>, spoken = false) {
  const { language, summaryEnglish, accountId, billMonth, category, reportedReading } = draft;
  const grammar = speechFor(language);
  if (!('summary' in grammar)) {
    return spoken ? summaryEnglish.replace(accountId, spokenDigits(accountId, language)) : summaryEnglish;
  }
  const summary = formatText(grammar.summary, {
    month: billMonth,
    account: spoken ? spokenDigits(accountId, language) : accountId,
    issue: locales[language].categories[category].label,
  });
  return reportedReading === undefined ? summary : summary + formatText(grammar.summaryReading, { reading: reportedReading });
}
