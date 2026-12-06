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
  consent: ['{languageName}', voiceConsent],
  scriptedConsent: ['{languageName}', 'Scripted mode uses sample speech.', 'It does not use your microphone.'],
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

const voiceHints: Partial<Record<ConversationState['step'], string>> = {
  account: 'Say the ten digits of a sample account.',
  confirmAccount: 'Say yes or no.',
  problem: 'Say high bill, wrong meter reading, or something else.',
  reading: 'Say the meter reading or say skip.',
  billCheck: 'Say continue when you’re ready.',
  statement: 'Describe what happened in your own words.',
  review: 'Say yes, no, or change.',
  submissionFailed: 'Say retry or use the retry button.',
};

export const en = {
  name: 'English',
  categories, editableLabels, title, diagnosisReasons, voiceConsent, voicePrompts, voiceHints,
  steps: ['Start', 'Consent', 'Account', 'Issue', 'Meter', 'Bill check', 'Statement', 'Review', 'Reference'],
  ui: {
    brand: 'Electricity Bill Help',
    demo: 'Demo. Not affiliated with BESCOM. Nothing is submitted.',
    scriptedMode: 'Scripted mode', voiceMode: 'Voice mode', tapMode: 'Tap mode',
    introduction: 'Check a sample bill and practise making a complaint.',
    scriptedConsent: 'Scripted mode uses sample speech. It does not use your microphone.',
    tapConsent: 'Continue without voice', allowVoice: 'Allow voice', useScripted: 'Use scripted voice',
    noInput: 'Voice input is unavailable in this browser. Use the buttons or keyboard.',
    accountList: 'Use a sample account from this list.', unknownAccount: 'Choose one of the sample accounts.',
    accountPad: 'Enter a sample account number with the number pad', readingPad: 'Enter a meter reading with the number pad',
    noDigits: 'No digits entered', deleteDigit: 'Delete', useNumber: 'Use number',
    yesAccount: 'Yes, use this account', noAccount: 'No, choose again',
    readingLabel: 'Sample meter reading (optional)', invalidReading: 'Enter a valid whole number.',
    useReading: 'Use reading', skipReading: 'Skip reading',
    currentBill: 'Current bill', averageBill: 'Recent average',
    deposit: 'Sample deposit under protest: {amount}',
    estimateNote: 'Unconfirmed. There are fewer than six sample bills. Ask the billing office to confirm the amount.',
    depositAdvice: 'Filing alone may not prevent disconnection. Ask your billing office about paying in full or depositing under protest before the due date.',
    continue: 'Continue',
    statementInstructions: 'Use the sample statement or describe what happened in your own words. Use sample details only.',
    useSample: 'Use sample statement', ownWords: 'Your own words',
    emptyStatement: 'Enter a statement or use the sample statement.', useStatement: 'Use my statement',
    yourStatement: 'Your statement', submitQuestion: 'Submit this demo complaint?',
    submit: 'Confirm demo submission', change: 'Change', wait: 'Please wait a moment.',
    retryNotice: 'Your confirmed draft is ready to retry.', retry: 'Retry demo submission',
    nextSteps: 'For a real billing complaint, call the {link}.', helpline: 'BESCOM helpline at 1912',
    startOver: 'Start over', back: 'Back', step: 'Step {current} of {total}',
    safety: 'Keep away from the electrical hazard. Call {link} to report it.',
    progress: 'Your progress', progressSteps: 'Complaint steps',
    draft: 'Complaint draft', answers: 'Answers so far',
    voiceControls: 'Voice controls', listening: 'Listening…', processing: 'Processing…', speaking: 'Speaking…',
    heard: 'Heard: {caption}', noOutput: 'Spoken prompts are unavailable. Follow the text on screen.',
    startMic: 'Start microphone', stopMic: 'Stop microphone', repeat: 'Repeat', replay: 'Replay demo reference', mute: 'Mute speech',
  },
  feedback: {
    denied: 'Microphone access was denied.',
    blocked: 'The browser blocked microphone access.',
    noMic: 'The browser could not access a microphone.',
    unsupported: 'Voice input in English is unavailable in this browser.',
    unavailable: 'Voice input is unavailable in this browser.',
    network: 'The browser’s speech service could not connect.',
    noSpeech: 'I didn’t hear anything.',
    unclear: 'I didn’t understand that answer.',
    failed: 'Voice input failed.',
    tap: 'Use the buttons or keyboard for this question.',
    tryAgain: 'Try the microphone again or use the buttons.',
    help: 'Answer the question aloud or use the buttons. Say repeat, go back, start over, or stop.',
    cancelled: 'Submission cancelled. Choose Change to edit, or confirm when you’re ready.',
    estimate: 'The deposit estimate is unconfirmed. Ask the billing office to confirm it.',
  },
};

export type Locale = typeof en;
