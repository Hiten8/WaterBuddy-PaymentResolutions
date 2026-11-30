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

export const voiceConsent = 'This is a demo. Your browser may send your voice to its speech service. Shall we continue?';

export const voicePrompts = {
  consent: [voiceConsent],
  scriptedConsent: ['Scripted mode uses sample speech.', 'It does not use your microphone.'],
  account: ['Please say your ten digit sample account number.'],
  confirmAccount: ['I heard {digits}.', 'Is that right? Say yes or no.'],
  problem: ['Is the bill too high, is the meter reading wrong, or is it something else?'],
  reading: ['If you can see your meter, say the number.', 'Or say skip.'],
  billCheck: [
    'This bill is {current} rupees.', 'Your recent average is {average} rupees.', '{reason}',
    'Filing alone may not stop disconnection.',
    'Before the due date, ask your billing office about paying in full or depositing about {deposit} rupees under protest.',
    '{estimateNote}', 'Say continue when you’re ready.',
  ],
  statement: ['Tell me what happened, in your own words.', 'Use sample details only.'],
  review: ['Here is your complaint.', '{summary}', 'Your statement was: {statement}', 'Shall I submit this demo complaint? Say yes or no.'],
  submitting: ['Creating your demo reference.'],
  submissionFailed: ['The demo submission failed.', 'Your confirmed draft is ready to retry.', 'Say retry or use the retry button.'],
  done: ['Demo reference {reference}.', 'Nothing was sent to BESCOM.', 'For a real complaint, call 1 9 1 2.'],
  safety: ['Keep away from the electrical hazard.', 'Call 1 9 1 2 to report it.'],
  help: ['{message}'],
  retryVoice: ['{message}'],
} satisfies Record<string, string[]>;

export type VoicePromptKey = keyof typeof voicePrompts;
