import { findSampleAccount } from '../data/sampleAccounts';
import { complaintSummary, defaultLang, isHazard, locales, speechFor, spokenDigits, type Locale, type VoicePromptKey } from '../locales';
import { normalizeAnswer } from '../nlu/localized';
import type { AnswerType } from '../voice/input';
import type { ConversationEvent, ConversationState, EditableAnswer } from './reducer';

type Command = 'repeat' | 'go back' | 'start over' | 'help' | 'stop' | 'change' | 'hazard';
export type VoiceAction = ConversationEvent | { command: Command };

export const expectations: Partial<Record<ConversationState['step'], AnswerType>> = {
  account: 'account',
  confirmAccount: 'yesNo',
  problem: 'category',
  reading: 'reading',
  billCheck: 'continue',
  statement: 'statement',
  review: 'yesNo',
  submitting: 'command',
  submissionFailed: 'retry',
  done: 'command',
};
const commands = ['repeat', 'go back', 'start over', 'help', 'stop'] as const;

export function interpretVoice(state: ConversationState, alternatives: string[], confirmedAt: string): VoiceAction | undefined {
  const primary = alternatives[0];
  if (!primary?.trim()) return;
  const lang = state.answers.language ?? defaultLang;
  if (isHazard(primary, lang)) return { command: 'hazard' };
  const { parseDigits, parseYesNo, parseCategory, commands: phrases } = speechFor(lang);
  const answer = normalizeAnswer(primary);
  const matches = (options: string[]) => options.some((phrase) => normalizeAnswer(phrase) === answer);
  const command = commands.find((candidate) => matches(phrases[candidate]));
  if (command) return { command };

  switch (state.step) {
    case 'account': {
      const id = alternatives.map(parseDigits).find((digits) => digits?.length === 10 && findSampleAccount(digits));
      if (id) return { type: 'enterAccount', id };
      break;
    }
    case 'confirmAccount': {
      const confirmation = parseYesNo(primary);
      if (confirmation !== 'unclear') return { type: 'confirmAccount', answer: confirmation };
      break;
    }
    case 'problem': {
      const category = alternatives.map(parseCategory).find(Boolean);
      if (category) return { type: 'chooseProblem', category };
      break;
    }
    case 'reading': {
      if (matches(phrases.skip)) return { type: 'enterReading', reading: 'skip' };
      const digits = alternatives.map(parseDigits).find((value) => value !== undefined && Number.isSafeInteger(Number(value)));
      if (digits !== undefined) return { type: 'enterReading', reading: Number(digits) };
      break;
    }
    case 'billCheck':
      if (matches(phrases.continue)) return { type: 'continueBillCheck' };
      break;
    case 'statement':
      return { type: 'enterStatement', statement: primary };
    case 'review': {
      if (matches(phrases.change)) return { command: 'change' };
      const targets = Object.entries(locales[lang].editableLabels) as [EditableAnswer, string][];
      const target = targets.find(([key, label]) => phrases.change.some((verb) =>
        matches([lang === defaultLang ? `${verb} ${key}` : `${label} ${verb}`, `${verb} ${label}`])));
      if (target) return { type: 'change', answer: target[0] };
      const confirmation = parseYesNo(primary);
      if (confirmation === 'yes') return { type: 'confirmReview', answer: 'yes', confirmedAt };
      if (confirmation === 'no') return { type: 'confirmReview', answer: 'no' };
      break;
    }
    case 'submissionFailed':
      if (matches(phrases.retry)) return { type: 'retrySubmission' };
      break;
  }
}

export function promptFor(state: ConversationState, safety: boolean): { key: VoicePromptKey; vars: Record<string, string> } | undefined {
  if (safety) return { key: 'safety', vars: {} };
  const lang = state.answers.language ?? defaultLang;
  const locale = locales[lang];
  switch (state.step) {
    case 'language':
      return;
    case 'confirmAccount':
      return { key: state.step, vars: { digits: spokenDigits(state.candidate.id, lang) } };
    case 'billCheck': {
      const { currentAmount, averageAmount, kind, protestEstimate } = state.diagnosis;
      return { key: state.step, vars: {
        current: String(currentAmount), average: String(averageAmount),
        reason: locale.diagnosisReasons[kind], deposit: String(protestEstimate.amount),
        estimateNote: protestEstimate.unconfirmed ? locale.feedback.estimate : '',
      } };
    }
    case 'review':
      return { key: state.step, vars: {
        summary: complaintSummary(state.preview, true), statement: state.preview.userStatement,
      } };
    case 'done':
      return { key: state.step, vars: { reference: state.reference } };
    default:
      return { key: state.step, vars: {} };
  }
}

export const voiceErrors: Partial<Record<string, keyof Locale['feedback']>> = {
  'not-allowed': 'denied',
  'service-not-allowed': 'blocked',
  'audio-capture': 'noMic',
  'language-not-supported': 'unsupported',
  unavailable: 'unavailable',
  network: 'network',
  'no-speech': 'noSpeech',
  unclear: 'unclear',
};
