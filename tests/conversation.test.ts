import { describe, expect, it } from 'vitest';
import {
  conversationReducer,
  initialState,
  type ConversationEvent,
} from '../src/conversation/reducer';

const accountQuestion: ConversationEvent[] = [
  { type: 'chooseLanguage', language: 'kn-IN' },
  { type: 'chooseConsent', allowVoice: false },
];
const accountConfirmation: ConversationEvent[] = [
  ...accountQuestion,
  { type: 'enterAccount', id: '1000000002' },
];
const statement = '  ಮೀಟರ್ ಓದು ತಪ್ಪಾಗಿದೆ.  ';
const toReview: ConversationEvent[] = [
  ...accountConfirmation,
  { type: 'confirmAccount', answer: 'yes' },
  { type: 'chooseProblem', category: 'wrong_reading' },
  { type: 'enterReading', reading: 5150 },
  { type: 'continueBillCheck' },
  { type: 'enterStatement', statement },
];
const confirm: ConversationEvent = {
  type: 'confirmReview',
  answer: 'yes',
  confirmedAt: '2026-11-30T10:00:00.000Z',
};

function run(...events: ConversationEvent[]) {
  return events.reduce(conversationReducer, initialState);
}

describe('complaint conversation', () => {
  it('requires the consent choice and allows the flow with voice declined', () => {
    const languageChosen = run({ type: 'chooseLanguage', language: 'en-IN' });
    expect(conversationReducer(languageChosen, { type: 'enterAccount', id: '1000000002' }))
      .toBe(languageChosen);
    expect(run(...toReview)).toMatchObject({ step: 'review', answers: { voiceConsent: false } });
  });

  it('rejects unknown accounts', () => {
    expect(run(...accountQuestion, { type: 'enterAccount', id: '1000000000' }))
      .toMatchObject({ step: 'account', error: 'unknownAccount' });
  });

  it.each(['no', 'unclear'] as const)('asks for the account again after %s', (answer) => {
    const result = run(...accountConfirmation, { type: 'confirmAccount', answer });
    expect(result.step).toBe('account');
    expect(result.answers.account).toBeUndefined();
  });

  it.each(['no', 'unclear'] as const)('returns to the review question after %s', (answer) => {
    const review = run(...toReview);
    expect(conversationReducer(review, { type: 'confirmReview', answer })).toBe(review);
    expect(conversationReducer(review, { type: 'submissionSucceeded', reference: 'demo' })).toBe(review);
    expect(conversationReducer(initialState, confirm)).toBe(initialState);
  });

  it('hands off only the confirmed draft and preserves the original statement', () => {
    expect(run(...toReview, confirm)).toMatchObject({
      step: 'submitting',
      draft: {
        accountId: '1000000002',
        billMonth: '2026-11',
        language: 'kn-IN',
        category: 'wrong_reading',
        reportedReading: 5150,
        userStatement: statement,
        summaryEnglish: 'Incorrect meter reading for sample account 1000000002 (2026-11). Reported meter reading: 5150.',
        confirmedAt: confirm.confirmedAt,
        diagnosis: { kind: 'reading_mismatch' },
      },
    });
  });

  it('reruns the bill check and clears the old reading when changing accounts', () => {
    const edits: ConversationEvent[] = [
      { type: 'change', answer: 'account' },
      { type: 'enterAccount', id: '1000000004' },
      { type: 'confirmAccount', answer: 'yes' },
    ];
    expect(run(...toReview, ...edits)).toMatchObject({ step: 'billCheck', diagnosis: { kind: 'longer_period' } });
    expect(run(...toReview, ...edits, { type: 'continueBillCheck' })).toMatchObject({
      step: 'review',
      preview: { accountId: '1000000004', userStatement: statement, diagnosis: { kind: 'longer_period' } },
    });
  });

  it('reruns the bill check when a reading is skipped during editing', () => {
    expect(run(
      ...toReview,
      { type: 'change', answer: 'reading' },
      { type: 'enterReading', reading: 'skip' },
      { type: 'continueBillCheck' },
    )).toMatchObject({ step: 'review', preview: { diagnosis: { kind: 'unexplained_spike' } } });
  });

  it('returns to review after editing another answer and asks for confirmation again', () => {
    expect(run(...toReview, { type: 'change', answer: 'problem' }, { type: 'chooseProblem', category: 'other' }))
      .toMatchObject({ step: 'review', preview: { category: 'other', userStatement: statement } });
  });

  it('keeps the confirmed draft on failure and permits retry', () => {
    const submitting = run(...toReview, confirm);
    const failed = conversationReducer(submitting, { type: 'submissionFailed' });
    expect(failed).toMatchObject({ step: 'submissionFailed' });
    const retry = conversationReducer(failed, { type: 'retrySubmission' });
    expect(retry).toEqual(submitting);
    expect(conversationReducer(retry, { type: 'submissionSucceeded', reference: 'DEMO-2026-0001' }))
      .toMatchObject({ step: 'done', reference: 'DEMO-2026-0001' });
  });
});
