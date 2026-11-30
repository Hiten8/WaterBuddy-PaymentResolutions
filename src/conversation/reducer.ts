import { findSampleAccount, type SampleAccount } from '../data/sampleAccounts';
import { diagnose, type DiagnosisResult } from '../diagnosis/diagnose';

export type Lang = 'en-IN' | 'hi-IN' | 'kn-IN';
export type Category = 'high_bill' | 'wrong_reading' | 'other';
export type EditableAnswer = 'language' | 'consent' | 'account' | 'problem' | 'reading' | 'statement';

export interface ComplaintDraft {
  accountId: string;
  billMonth: string;
  language: Lang;
  category: Category;
  reportedReading?: number;
  userStatement: string;
  summaryEnglish: string;
  diagnosis: DiagnosisResult;
  confirmedAt: string;
}

interface Answers {
  language?: Lang;
  voiceConsent?: boolean;
  account?: SampleAccount;
  category?: Category;
  reportedReading?: number;
  statement?: string;
}

type ReviewDraft = Omit<ComplaintDraft, 'confirmedAt'>;
type Step =
  | { step: EditableAnswer }
  | { step: 'confirmAccount'; candidate: SampleAccount }
  | { step: 'billCheck'; diagnosis: DiagnosisResult }
  | { step: 'review'; preview: ReviewDraft }
  | { step: 'submitting' | 'submissionFailed'; draft: ComplaintDraft }
  | { step: 'done'; reference: string };

export type PromptKey = Exclude<Step['step'], 'submitting' | 'submissionFailed'>;
export type ConversationState = Step & {
  answers: Answers;
  editing?: EditableAnswer;
  error?: 'unknownAccount' | 'invalidReading' | 'emptyStatement';
};

export type ConversationEvent =
  | { type: 'goBack' }
  | { type: 'chooseLanguage'; language: Lang }
  | { type: 'chooseConsent'; allowVoice: boolean }
  | { type: 'enterAccount'; id: string }
  | { type: 'confirmAccount'; answer: 'yes' | 'no' | 'unclear' }
  | { type: 'chooseProblem'; category: Category }
  | { type: 'enterReading'; reading: number | 'skip' }
  | { type: 'continueBillCheck' }
  | { type: 'enterStatement'; statement: string }
  | { type: 'change'; answer: EditableAnswer }
  | { type: 'confirmReview'; answer: 'yes'; confirmedAt: string }
  | { type: 'confirmReview'; answer: 'no' | 'unclear' }
  | { type: 'submissionSucceeded'; reference: string }
  | { type: 'submissionFailed' }
  | { type: 'retrySubmission' };

export const initialState: ConversationState = { step: 'language', answers: {} };

const previousStep: Partial<Record<Step['step'], EditableAnswer | 'billCheck'>> = {
  consent: 'language',
  account: 'consent',
  confirmAccount: 'account',
  problem: 'account',
  reading: 'problem',
  billCheck: 'reading',
  statement: 'billCheck',
  review: 'statement',
};

const categoryEnglish: Record<Category, string> = {
  high_bill: 'High bill',
  wrong_reading: 'Incorrect meter reading',
  other: 'Other billing issue',
};

function toReview(answers: Answers): ConversationState {
  const { account, language, category, reportedReading, statement } = answers;
  if (!language) return { step: 'language', answers };
  if (!account) return { step: 'account', answers };
  if (!category) return { step: 'problem', answers };
  if (!statement) return { step: 'statement', answers };

  const summary = `${categoryEnglish[category]} for sample account ${account.id} (${account.billMonth}).`;
  const readingSummary = reportedReading === undefined ? '' : ` Reported meter reading: ${reportedReading}.`;
  return {
    step: 'review',
    answers,
    preview: {
      accountId: account.id,
      billMonth: account.billMonth,
      language,
      category,
      ...(reportedReading === undefined ? {} : { reportedReading }),
      userStatement: statement,
      summaryEnglish: summary + readingSummary,
      diagnosis: diagnose(account, reportedReading),
    },
  };
}

function toBillCheck(answers: Answers, editing?: EditableAnswer): ConversationState {
  if (!answers.account) return { step: 'account', answers, editing };
  return {
    step: 'billCheck',
    answers,
    editing,
    diagnosis: diagnose(answers.account, answers.reportedReading),
  };
}

export function conversationReducer(
  state: ConversationState,
  event: ConversationEvent,
): ConversationState {
  const { answers, editing, step } = state;

  switch (event.type) {
    case 'goBack': {
      const previous = previousStep[step];
      if (!previous) return state;
      if (step === 'confirmAccount') return { step: 'account', answers, editing };
      if (editing) return toReview(answers);
      if (previous === 'billCheck') return toBillCheck(answers);
      return { step: previous, answers };
    }
    case 'chooseLanguage': {
      if (step !== 'language') return state;
      const updated = { ...answers, language: event.language };
      return editing ? toReview(updated) : { step: 'consent', answers: updated };
    }
    case 'chooseConsent': {
      if (step !== 'consent') return state;
      const updated = { ...answers, voiceConsent: event.allowVoice };
      return editing ? toReview(updated) : { step: 'account', answers: updated };
    }
    case 'enterAccount': {
      if (step !== 'account') return state;
      const candidate = findSampleAccount(event.id);
      if (!candidate) return { ...state, error: 'unknownAccount' };
      return { step: 'confirmAccount', candidate, answers, editing };
    }
    case 'confirmAccount': {
      if (step !== 'confirmAccount') return state;
      if (event.answer !== 'yes') return { step: 'account', answers, editing };
      const updated = { ...answers, account: state.candidate };
      if (state.candidate.id !== answers.account?.id) delete updated.reportedReading;
      return editing ? toBillCheck(updated, editing) : { step: 'problem', answers: updated };
    }
    case 'chooseProblem': {
      if (step !== 'problem') return state;
      const updated = { ...answers, category: event.category };
      return editing ? toReview(updated) : { step: 'reading', answers: updated };
    }
    case 'enterReading': {
      if (step !== 'reading') return state;
      const updated = { ...answers };
      if (event.reading === 'skip') {
        delete updated.reportedReading;
      } else {
        if (!Number.isSafeInteger(event.reading) || event.reading < 0) {
          return { ...state, error: 'invalidReading' };
        }
        updated.reportedReading = event.reading;
      }
      return toBillCheck(updated, editing);
    }
    case 'continueBillCheck':
      if (step !== 'billCheck') return state;
      return editing ? toReview(answers) : { step: 'statement', answers };
    case 'enterStatement': {
      if (step !== 'statement') return state;
      if (!event.statement.trim()) return { ...state, error: 'emptyStatement' };
      return toReview({ ...answers, statement: event.statement });
    }
    case 'change':
      if (step !== 'review') return state;
      return { step: event.answer, answers, editing: event.answer };
    case 'confirmReview':
      if (step !== 'review' || event.answer !== 'yes') return state;
      return {
        step: 'submitting',
        answers,
        draft: { ...state.preview, confirmedAt: event.confirmedAt },
      };
    case 'submissionSucceeded':
      if (step !== 'submitting') return state;
      return { step: 'done', answers, reference: event.reference };
    case 'submissionFailed':
      if (step !== 'submitting') return state;
      return { step: 'submissionFailed', answers, draft: state.draft };
    case 'retrySubmission':
      if (step !== 'submissionFailed') return state;
      return { step: 'submitting', answers, draft: state.draft };
  }
}
