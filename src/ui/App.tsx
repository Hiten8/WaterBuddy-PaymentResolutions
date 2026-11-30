import { useEffect, useReducer, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  conversationReducer,
  initialState,
  type Category,
  type ComplaintDraft,
  type ConversationEvent,
  type ConversationState,
  type EditableAnswer,
} from '../conversation/reducer';
import { sampleAccounts } from '../data/sampleAccounts';
import { hazard, type VoiceAction } from '../conversation/voiceTurn';
import type { DiagnosisResult } from '../diagnosis/diagnose';
import type { ComplaintGateway } from '../gateway/mockGateway';
import { categories, diagnosisReasons, editableLabels, title, voiceConsent } from '../locales/en';
import { NumberPad } from './NumberPad';
import { useVoice } from './useVoice';

const steps = ['Start', 'Consent', 'Account', 'Issue', 'Meter', 'Bill check', 'Statement', 'Review', 'Reference'];
const stepIndex: Record<ConversationState['step'], number> = {
  language: 0, consent: 1, account: 2, confirmAccount: 2, problem: 3, reading: 4,
  billCheck: 5, statement: 6, review: 7, submitting: 7, submissionFailed: 7, done: 8,
};
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const editableAnswers = Object.keys(editableLabels) as EditableAnswer[];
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

function BillCheck({ diagnosis }: { diagnosis: DiagnosisResult }) {
  const maximum = Math.max(diagnosis.currentAmount, diagnosis.averageAmount);
  return (
    <>
      <div className="comparison">
        {([
          ['Current bill', diagnosis.currentAmount],
          ['Recent average', diagnosis.averageAmount],
        ] as const).map(([label, amount]) => (
          <div key={label}>
            <div className="bill-label"><span>{label}</span><strong>{money.format(amount)}</strong></div>
            <div className="bar-track" aria-hidden="true">
              <div className="bar" style={{ width: `${amount / maximum * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p>{diagnosisReasons[diagnosis.kind]}</p>
      <div className="notice">
        <p><strong>Sample deposit under protest: {money.format(diagnosis.protestEstimate.amount)}</strong></p>
        {diagnosis.protestEstimate.unconfirmed && (
          <p>Unconfirmed. There are fewer than six sample bills. Ask the billing office to confirm the amount.</p>
        )}
        <p>Filing alone may not prevent disconnection. Ask your billing office about paying in full or depositing under protest before the due date.</p>
      </div>
    </>
  );
}

function DraftCard({ draft }: { draft: Omit<ComplaintDraft, 'confirmedAt'> }) {
  return (
    <div className="draft">
      <p>{draft.summaryEnglish}</p>
      <p><strong>Your statement</strong></p>
      <p className="statement">{draft.userStatement}</p>
    </div>
  );
}

function Progress({ state }: { state: ConversationState }) {
  const current = stepIndex[state.step];
  const { account, category, reportedReading, statement } = state.answers;
  return (
    <aside className="progress">
      <h2>Your progress</h2>
      <ol aria-label="Complaint steps">
        {steps.map((label, index) => (
          <li key={label} aria-current={index === current ? 'step' : undefined} data-complete={index < current}>
            <span aria-hidden="true">{index < current ? '✓' : index + 1}</span>{label}
          </li>
        ))}
      </ol>
      {account && (
        <div className="progress-answers">
          <h2>{statement ? 'Complaint draft' : 'Answers so far'}</h2>
          <dl>
            <div><dt>Sample account</dt><dd>{account.id}</dd></div>
            {category && <div><dt>Billing issue</dt><dd>{categories[category].label}</dd></div>}
            {reportedReading !== undefined && <div><dt>Meter reading</dt><dd>{reportedReading}</dd></div>}
            {statement && <div><dt>Statement</dt><dd className="statement">{statement}</dd></div>}
          </dl>
        </div>
      )}
    </aside>
  );
}

export function App({ gateway, scripted = false }: { gateway: ComplaintGateway; scripted?: boolean }) {
  const [state, dispatchState] = useReducer(
    (current: ConversationState, event: ConversationEvent | { type: 'restart' }) =>
      event.type === 'restart' ? initialState : conversationReducer(current, event),
    initialState,
  );
  const [changing, setChanging] = useState(false);
  const [safety, setSafety] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const step = safety ? 'safety' : state.step;
  const voice = useVoice(state, safety, scripted, handleVoice);
  const micActive = voice.turn.phase === 'listening' || voice.turn.phase === 'processing';

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  useEffect(() => {
    if (state.step !== 'submitting') return;
    let active = true;
    gateway.submit(state.draft).then(
      ({ reference }) => { if (active) dispatchState({ type: 'submissionSucceeded', reference }); },
      () => { if (active) dispatchState({ type: 'submissionFailed' }); },
    );
    return () => { active = false; };
  }, [gateway, state]);

  function dispatch(event: ConversationEvent | { type: 'restart' }) {
    voice.stop();
    dispatchState(event);
    if ((event.type === 'chooseLanguage' && !state.editing) ||
        (event.type === 'change' && event.answer === 'consent') ||
        (event.type === 'goBack' && state.step === 'account' && !state.editing)) {
      voice.announceConsent();
    }
  }

  function handleVoice(action: VoiceAction) {
    if ('type' in action) {
      setChanging(false);
      dispatch(action);
    } else {
      switch (action.command) {
        case 'go back':
          setChanging(false);
          dispatch({ type: 'goBack' });
          break;
        case 'start over':
          restart();
          break;
        case 'change':
          setChanging(true);
          break;
        case 'hazard':
          setSafety(true);
          break;
      }
    }
  }

  function restart() {
    setChanging(false);
    setSafety(false);
    dispatch({ type: 'restart' });
  }

  function enterStatement(statement: string) {
    if (hazard.test(statement)) {
      voice.stop();
      setSafety(true);
      return;
    }
    dispatch({ type: 'enterStatement', statement });
  }

  function submitReading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reading = new FormData(event.currentTarget).get('reading');
    dispatch({ type: 'enterReading', reading: Number(reading) });
  }

  let content: ReactNode;
  switch (state.step) {
    case 'language':
      content = (
        <>
          <p>Check a sample bill and practise making a complaint.</p>
          <div className="choices">
            <button type="button" className="primary" onClick={() => dispatch({ type: 'chooseLanguage', language: 'en-IN' })}>Start in English</button>
            <div className="languages">
              <button type="button" lang="kn" disabled>ಕನ್ನಡ</button>
              <button type="button" lang="hi" disabled>हिन्दी</button>
            </div>
          </div>
        </>
      );
      break;
    case 'consent':
      content = (
        <>
          <p>{scripted ? 'Scripted mode uses sample speech. It does not use your microphone.' : voiceConsent}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => dispatch({ type: 'chooseConsent', allowVoice: false })}>Continue without voice</button>
            {voice.available && (
              <button type="button" onClick={() => dispatch({ type: 'chooseConsent', allowVoice: true })}>
                {scripted ? 'Use scripted voice' : 'Allow voice'}
              </button>
            )}
          </div>
          {!voice.available && <p>Voice input is unavailable in this browser. Use the buttons or keyboard.</p>}
        </>
      );
      break;
    case 'account':
      content = (
        <>
          <p>Use a sample account from this list.</p>
          {state.error === 'unknownAccount' && <p role="alert">Choose one of the sample accounts.</p>}
          <div className="account-grid">
            {sampleAccounts.map(({ id }) => (
              <button key={id} type="button" onClick={() => dispatch({ type: 'enterAccount', id })}>{id}</button>
            ))}
          </div>
          {voice.enabled && <NumberPad label="Enter a sample account number" length={10} onAnswer={(id) => dispatch({ type: 'enterAccount', id })} />}
        </>
      );
      break;
    case 'confirmAccount':
      content = (
        <>
          <p className="number">{state.candidate.id}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => dispatch({ type: 'confirmAccount', answer: 'yes' })}>Yes, use this account</button>
            <button type="button" onClick={() => dispatch({ type: 'confirmAccount', answer: 'no' })}>No, choose again</button>
          </div>
        </>
      );
      break;
    case 'problem':
      content = (
        <div className="choices">
          {(Object.keys(categories) as Category[]).map((category) => (
            <button key={category} type="button" onClick={() => dispatch({ type: 'chooseProblem', category })}>{categories[category].label}</button>
          ))}
        </div>
      );
      break;
    case 'reading':
      content = (
        <>
          <form onSubmit={submitReading}>
            <label htmlFor="reading">Sample meter reading (optional)</label>
            <input id="reading" name="reading" inputMode="numeric" pattern="[0-9]+" required defaultValue={state.answers.reportedReading} />
            {state.error === 'invalidReading' && <p role="alert">Enter a valid whole number.</p>}
            <div className="actions">
              <button type="submit" className="primary">Use reading</button>
              <button type="button" onClick={() => dispatch({ type: 'enterReading', reading: 'skip' })}>Skip reading</button>
            </div>
          </form>
          {voice.enabled && <NumberPad label="Enter a meter reading" onAnswer={(reading) => dispatch({ type: 'enterReading', reading: Number(reading) })} />}
        </>
      );
      break;
    case 'billCheck':
      content = (
        <>
          <BillCheck diagnosis={state.diagnosis} />
          <button type="button" className="primary" onClick={() => dispatch({ type: 'continueBillCheck' })}>Continue</button>
        </>
      );
      break;
    case 'statement': {
      const preset = categories[state.answers.category ?? 'other'].statement;
      content = (
        <form onSubmit={(event) => {
          event.preventDefault();
          enterStatement(String(new FormData(event.currentTarget).get('statement') ?? ''));
        }}>
          <p>Use the sample statement or describe what happened in your own words. Use sample details only.</p>
          <div className="draft"><p>{preset}</p></div>
          <button type="button" onClick={() => enterStatement(preset)}>Use sample statement</button>
          <label htmlFor="statement">Your own words</label>
          <textarea id="statement" name="statement" rows={3} required defaultValue={state.answers.statement} />
          {state.error === 'emptyStatement' && <p role="alert">Enter a statement or use the sample statement.</p>}
          <button type="submit" className="primary">Use my statement</button>
        </form>
      );
      break;
    }
    case 'review':
      content = (
        <>
          <DraftCard draft={state.preview} />
          <p>Submit this demo complaint?</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => {
              setChanging(false);
              dispatch({ type: 'confirmReview', answer: 'yes', confirmedAt: new Date().toISOString() });
            }}>Confirm demo submission</button>
            <button type="button" aria-expanded={changing} aria-controls="edit-answers" onClick={() => setChanging(!changing)}>Change</button>
          </div>
          <div id="edit-answers" className="choices" hidden={!changing}>
            {editableAnswers.map((answer) => (
              <button key={answer} type="button" onClick={() => {
                setChanging(false);
                dispatch({ type: 'change', answer });
              }}>{editableLabels[answer]}</button>
            ))}
          </div>
        </>
      );
      break;
    case 'submitting':
      content = <p role="status">Please wait a moment.</p>;
      break;
    case 'submissionFailed':
      content = (
        <>
          <p role="alert">Your confirmed draft is ready to retry.</p>
          <DraftCard draft={state.draft} />
          <button type="button" className="primary" onClick={() => dispatch({ type: 'retrySubmission' })}>Retry demo submission</button>
        </>
      );
      break;
    case 'done':
      content = (
        <>
          <p className="number reference">{state.reference}</p>
          <p>For a real billing complaint, call the <a href="tel:1912">BESCOM helpline at 1912</a>.</p>
          <button type="button" className="primary" onClick={restart}>Start over</button>
        </>
      );
      break;
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <span className="brand">Electricity Bill Help</span>
          <span className="mode">English · {voice.enabled ? (scripted ? 'Scripted mode' : 'Voice mode') : 'Tap mode'}</span>
        </div>
      </header>
      <div className={voice.canListen ? 'page page-with-mic' : 'page'}>
        <div className="demo-notice">Demo. Not affiliated with BESCOM. Nothing is submitted.</div>
        <div className="layout">
          <main className="card" aria-labelledby="question">
            {step !== 'safety' && <p className="step">Step {stepIndex[state.step] + 1} of {steps.length}</p>}
            <h1 id="question" ref={heading} tabIndex={-1}>{title[step]}</h1>
            {safety ? (
              <>
                <p role="alert">Keep away from the electrical hazard. Call <a href="tel:1912">1912</a> to report it.</p>
                <button type="button" onClick={restart}>Start over</button>
              </>
            ) : content}
            {(step === 'consent' || (voice.enabled && voice.prompt)) && (
              <section className="voice-controls" aria-label="Voice controls">
                {voice.canListen && voiceHints[state.step] && <p id="voice-hint">{voiceHints[state.step]}</p>}
                <div className="voice-feedback">
                  <p role="status">{voice.turn.phase === 'idle' ? '' : {
                    listening: 'Listening…', processing: 'Processing…', speaking: 'Speaking…',
                  }[voice.turn.phase]}</p>
                  <p aria-live="polite">{voice.turn.caption && <>Heard: {voice.turn.caption}</>}</p>
                  {voice.turn.message && <p role="status">{voice.turn.message}</p>}
                  {voice.noOutput && !voice.muted && <p>Spoken prompts are unavailable. Follow the text on screen.</p>}
                </div>
                <div className="actions">
                  {voice.canListen && (
                    <button
                      type="button" className="primary voice-mic"
                      data-active={micActive} aria-pressed={micActive}
                      aria-describedby={voiceHints[state.step] ? 'voice-hint' : undefined}
                      onClick={voice.toggleMic}
                    >
                      <span aria-hidden="true">{micActive ? '■' : '●'}</span> {micActive ? 'Stop microphone' : 'Start microphone'}
                    </button>
                  )}
                  <button type="button" onClick={voice.repeat} disabled={voice.muted}>Repeat</button>
                  <button type="button" onClick={voice.toggleMute} aria-pressed={voice.muted}>Mute speech</button>
                </div>
              </section>
            )}
            {step !== 'safety' && stepIndex[state.step] > 0 && state.step !== 'done' &&
              state.step !== 'submitting' && state.step !== 'submissionFailed' && (
              <button type="button" className="back" onClick={() => {
                setChanging(false);
                dispatch({ type: 'goBack' });
              }}>Back</button>
            )}
          </main>
          {!safety && <Progress state={state} />}
        </div>
      </div>
    </>
  );
}
