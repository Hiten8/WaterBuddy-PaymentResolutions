import { findSampleAccount } from '../data/sampleAccounts';
import { diagnosisReasons, editableLabels, type VoicePromptKey } from '../locales/en';
import { normalize, parseCategory, parseDigits, parseYesNo } from '../nlu/english';
import type { AnswerType } from '../voice/input';
import type { ConversationEvent, ConversationState, EditableAnswer } from './reducer';

type Command = 'repeat' | 'go back' | 'start over' | 'help' | 'stop' | 'change' | 'hazard';
export type VoiceAction = ConversationEvent | { command: Command };

export const hazard = /\b(?:sparks?|sparking|(?:fallen|downed) (?:power lines?|wires?)|shocks?|shocked|electrocut(?:ed|ion))\b/i;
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
const commands = new Set(['repeat', 'go back', 'start over', 'help', 'stop']);
const changeTargets = Object.entries(editableLabels) as [EditableAnswer, string][];

export function interpretVoice(state: ConversationState, alternatives: string[], confirmedAt: string): VoiceAction | undefined {
  const primary = alternatives[0];
  if (!primary?.trim()) return;
  if (hazard.test(primary)) return { command: 'hazard' };
  const answer = normalize(primary);
  if (commands.has(answer)) return { command: answer as Command };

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
      if (['skip', 'skip reading', 'skip the reading'].includes(answer)) return { type: 'enterReading', reading: 'skip' };
      const digits = alternatives.map(parseDigits).find((value) => value !== undefined && Number.isSafeInteger(Number(value)));
      if (digits !== undefined) return { type: 'enterReading', reading: Number(digits) };
      break;
    }
    case 'billCheck':
      if (['continue', 'next'].includes(answer)) return { type: 'continueBillCheck' };
      break;
    case 'statement':
      return { type: 'enterStatement', statement: primary };
    case 'review': {
      if (answer === 'change') return { command: 'change' };
      const target = changeTargets.find(([key, label]) => answer === `change ${key}` || answer === `change ${label.toLowerCase()}`);
      if (target) return { type: 'change', answer: target[0] };
      const confirmation = parseYesNo(primary);
      if (confirmation === 'yes') return { type: 'confirmReview', answer: 'yes', confirmedAt };
      if (confirmation === 'no') return { type: 'confirmReview', answer: 'no' };
      break;
    }
    case 'submissionFailed':
      if (answer === 'retry') return { type: 'retrySubmission' };
      break;
  }
}

export function promptFor(state: ConversationState, safety: boolean): { key: VoicePromptKey; vars: Record<string, string> } | undefined {
  if (safety) return { key: 'safety', vars: {} };
  switch (state.step) {
    case 'language':
      return;
    case 'confirmAccount':
      return { key: state.step, vars: { digits: state.candidate.id.split('').join(', ') } };
    case 'billCheck': {
      const { currentAmount, averageAmount, kind, protestEstimate } = state.diagnosis;
      return { key: state.step, vars: {
        current: String(currentAmount), average: String(averageAmount),
        reason: diagnosisReasons[kind], deposit: String(protestEstimate.amount),
        estimateNote: protestEstimate.unconfirmed ? 'The deposit estimate is unconfirmed. Ask the billing office to confirm it.' : '',
      } };
    }
    case 'review':
      return { key: state.step, vars: {
        summary: state.preview.summaryEnglish, statement: state.preview.userStatement,
      } };
    case 'done':
      return { key: state.step, vars: { reference: state.reference } };
    default:
      return { key: state.step, vars: {} };
  }
}

export const voiceErrors: Record<string, string> = {
  'not-allowed': 'Microphone access was denied.',
  'service-not-allowed': 'The browser blocked microphone access.',
  'audio-capture': 'The browser could not access a microphone.',
  'language-not-supported': 'Voice input in English is unavailable in this browser.',
  unavailable: 'Voice input is unavailable in this browser.',
  network: 'The browser’s speech service could not connect.',
  'no-speech': 'I didn’t hear anything.',
  unclear: 'I didn’t understand that answer.',
};
