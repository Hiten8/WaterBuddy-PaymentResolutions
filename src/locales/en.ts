import type { Category, EditableAnswer, ConversationState } from '../conversation/reducer';
import type { DiagnosisKind } from '../diagnosis/diagnose';

export const categories: Record<Category, { label: string; statement: string }> = {
  high_bill: {
    label: 'My bill is too high',
    statement: 'My electricity bill is higher than usual. Please check the amount.',
  },
  wrong_reading: {
    label: 'The meter reading is wrong',
    statement: 'The meter reading on my bill seems wrong. Please check the reading.',
  },
  other: {
    label: 'Something else',
    statement: 'I have a question about my electricity bill. Please review it.',
  },
};

export const editableLabels: Record<EditableAnswer, string> = {
  language: 'Language',
  consent: 'Voice consent',
  account: 'Sample account',
  problem: 'Billing issue',
  reading: 'Meter reading',
  statement: 'Statement',
};

export const title: Record<ConversationState['step'] | 'safety', string> = {
  language: 'Get help with an electricity bill',
  consent: 'How would you like to continue?',
  account: 'Choose a sample account',
  confirmAccount: 'Is this the right account?',
  problem: 'What is wrong with the bill?',
  reading: 'What does the meter show?',
  billCheck: 'Let’s check the bill',
  statement: 'What happened?',
  review: 'Review your complaint',
  submitting: 'Creating your demo reference',
  submissionFailed: 'The demo submission failed',
  done: 'Your demo reference is ready',
  safety: 'Keep away and call 1912',
};

export const diagnosisReasons: Record<DiagnosisKind, string> = {
  reading_mismatch: 'The reading you entered is lower than the reading on the bill.',
  longer_period: 'This bill covers more days than usual, while daily use is within the usual range.',
  estimate_catch_up: 'The latest estimated bill and this bill together are close to your usual daily use.',
  within_usual: 'Daily use on this bill is within the usual range.',
  unexplained_spike: 'Daily use on this bill is higher than usual and the sample bills do not explain the increase.',
};
