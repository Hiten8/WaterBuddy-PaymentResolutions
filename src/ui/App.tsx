import { useEffect, useReducer, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  conversationReducer,
  initialState,
  type Category,
  type ComplaintDraft,
  type ConversationEvent,
  type ConversationState,
  type EditableAnswer,
  type Lang,
} from '../conversation/reducer';
import { sampleAccounts } from '../data/sampleAccounts';
import type { VoiceAction } from '../conversation/voiceTurn';
import type { DiagnosisResult } from '../diagnosis/diagnose';
import type { ComplaintGateway } from '../gateway/mockGateway';
import { complaintSummary, defaultLang, formatText, isHazard, locales, type Locale } from '../locales';
import { normalizeNumerals } from '../nlu/localized';
import { DemoPanel } from './DemoPanel';
import { NumberPad } from './NumberPad';
import { useVoice } from './useVoice';

const stepIndex: Record<ConversationState['step'], number> = {
  language: 0, consent: 1, account: 2, confirmAccount: 2, problem: 3, reading: 4,
  billCheck: 5, statement: 6, review: 7, submitting: 7, submissionFailed: 7, done: 8,
};
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
const editableAnswers = Object.keys(locales[defaultLang].editableLabels) as EditableAnswer[];

const icons = {
  bolt: 'M14 2 4 14h7l-1 8 10-12h-7z',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M11 11h1v6m-1 0h2M12 7v.2',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  sound: 'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  muted: 'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  repeat: 'M3 4v6h6M3 10a9 9 0 1 1 1 7',
  progress: 'M4 17v-4m7 4V8m7 9V3',
};

function Icon({ name }: { name: keyof typeof icons }) {
  return <svg aria-hidden="true" className={`icon icon-${name}`} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]} />
  </svg>;
}

function Helpline({ message, label }: { message: string; label: string }) {
  const [before, after] = message.split('{link}');
  return <>{before}<a href="tel:1912">{label}</a>{after}</>;
}

function BillCheck({ diagnosis, locale }: { diagnosis: DiagnosisResult; locale: Locale }) {
  const { ui, diagnosisReasons } = locale;
  const maximum = Math.max(diagnosis.currentAmount, diagnosis.averageAmount);
  return (
    <>
      <div className="comparison">
        {([
          [ui.currentBill, diagnosis.currentAmount],
          [ui.averageBill, diagnosis.averageAmount],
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
        <p><strong>{formatText(ui.deposit, { amount: money.format(diagnosis.protestEstimate.amount) })}</strong></p>
        {diagnosis.protestEstimate.unconfirmed && (
          <p>{ui.estimateNote}</p>
        )}
        <p>{ui.depositAdvice}</p>
      </div>
    </>
  );
}

function DraftCard({ draft, ui }: { draft: Omit<ComplaintDraft, 'confirmedAt'>; ui: Locale['ui'] }) {
  return (
    <div className="draft">
      <p>{complaintSummary(draft)}</p>
      <p><strong>{ui.yourStatement}</strong></p>
      <p className="statement">{draft.userStatement}</p>
    </div>
  );
}

function Progress({ state, locale }: { state: ConversationState; locale: Locale }) {
  const { ui, steps, categories, editableLabels } = locale;
  const current = stepIndex[state.step];
  const { account, category, reportedReading, statement } = state.answers;
  return (
    <aside className="progress">
      <h2><Icon name="progress" />{ui.progress}</h2>
      <ol aria-label={ui.progressSteps}>
        {steps.map((label, index) => (
          <li key={label} aria-current={index === current ? 'step' : undefined} data-complete={index < current}>
            <span aria-hidden="true">{index < current ? '✓' : index + 1}</span>{label}
          </li>
        ))}
      </ol>
      {account && (
        <div className="progress-answers">
          <h2>{statement ? ui.draft : ui.answers}</h2>
          <dl>
            <div><dt>{editableLabels.account}</dt><dd>{account.id}</dd></div>
            {category && <div><dt>{editableLabels.problem}</dt><dd>{categories[category].label}</dd></div>}
            {reportedReading !== undefined && <div><dt>{editableLabels.reading}</dt><dd>{reportedReading}</dd></div>}
            {statement && <div><dt>{editableLabels.statement}</dt><dd className="statement">{statement}</dd></div>}
          </dl>
        </div>
      )}
    </aside>
  );
}

interface DemoOptions {
  scripted: boolean;
  failSubmission: boolean;
  setSubmissionFailure: (fail: boolean) => void;
}

export function App({ gateway, demo }: { gateway: ComplaintGateway; demo?: DemoOptions }) {
  const [state, dispatchState] = useReducer(
    (current: ConversationState, event: ConversationEvent | { type: 'restart' }) =>
      event.type === 'restart' ? initialState : conversationReducer(current, event),
    initialState,
  );
  const [changing, setChanging] = useState(false);
  const [safety, setSafety] = useState(false);
  const [scripted, setScripted] = useState(demo?.scripted ?? false);
  const [demoAccount, setDemoAccount] = useState(sampleAccounts[0].id);
  const [denyMicrophone, setDenyMicrophone] = useState(false);
  const [failSubmission, setFailSubmission] = useState(demo?.failSubmission ?? false);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const step = safety ? 'safety' : state.step;
  const lang = state.answers.language ?? defaultLang;
  const locale = locales[lang];
  const { categories, editableLabels, name, steps, title, ui, voiceConsent, voiceHints } = locale;
  const voice = useVoice(state, safety, scripted, handleVoice, demoAccount, denyMicrophone);
  const micActive = voice.turn.phase === 'listening' || voice.turn.phase === 'processing';
  const muteButton = <button type="button" onClick={voice.toggleMute} aria-pressed={voice.muted}>
    <Icon name={voice.muted ? 'muted' : 'sound'} />{ui.mute}
  </button>;

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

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
    setFailSubmission(false);
    gateway.submit(state.draft).then(
      ({ reference }) => { if (active) dispatchState({ type: 'submissionSucceeded', reference }); },
      () => { if (active) dispatchState({ type: 'submissionFailed' }); },
    );
    return () => { active = false; };
  }, [gateway, state]);

  function dispatch(event: ConversationEvent | { type: 'restart' }) {
    voice.stop();
    dispatchState(event);
    if (event.type === 'chooseLanguage' && !state.editing) {
      voice.announceConsent(event.language, true);
    } else if ((event.type === 'change' && event.answer === 'consent') ||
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
    if (isHazard(statement, lang)) {
      voice.stop();
      setSafety(true);
      return;
    }
    dispatch({ type: 'enterStatement', statement });
  }

  function submitReading(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const reading = normalizeNumerals(String(new FormData(event.currentTarget).get('reading') ?? ''));
    dispatch({ type: 'enterReading', reading: /^\d+$/.test(reading) ? Number(reading) : NaN });
  }

  let content: ReactNode;
  switch (state.step) {
    case 'language':
      content = (
        <>
          <p>{ui.introduction}</p>
          <div className="choices languages">
            <button type="button" className="primary" onClick={() => dispatch({ type: 'chooseLanguage', language: 'en-IN' })}>
              <span aria-hidden="true">A</span>Start in English<Icon name="arrow" />
            </button>
            {(Object.keys(locales) as Lang[]).filter((language) => language !== defaultLang).map((language) => (
              <button key={language} type="button" lang={language} onClick={() => dispatch({ type: 'chooseLanguage', language })}>
                <span aria-hidden="true">{language === 'hi-IN' ? 'अ' : 'ಅ'}</span>
                {locales[language].name}<Icon name="arrow" />
              </button>
            ))}
          </div>
          {muteButton}
        </>
      );
      break;
    case 'consent':
      content = (
        <>
          <p>{scripted ? ui.scriptedConsent : voiceConsent}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => dispatch({ type: 'chooseConsent', allowVoice: false })}>{ui.tapConsent}</button>
            {voice.available && (
              <button type="button" onClick={() => dispatch({ type: 'chooseConsent', allowVoice: true })}>
                {scripted ? ui.useScripted : ui.allowVoice}
              </button>
            )}
          </div>
          {!voice.available && <p>{ui.noInput}</p>}
        </>
      );
      break;
    case 'account':
      content = (
        <>
          <p>{ui.accountList}</p>
          {state.error === 'unknownAccount' && <p role="alert">{ui.unknownAccount}</p>}
          <div className="account-grid">
            {sampleAccounts.map(({ id }) => (
              <button key={id} type="button" onClick={() => dispatch({ type: 'enterAccount', id })}>{id}</button>
            ))}
          </div>
          {voice.enabled && <NumberPad ui={ui} label={ui.accountPad} length={10} onAnswer={(id) => dispatch({ type: 'enterAccount', id })} />}
        </>
      );
      break;
    case 'confirmAccount':
      content = (
        <>
          <p className="number">{state.candidate.id}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => dispatch({ type: 'confirmAccount', answer: 'yes' })}>{ui.yesAccount}</button>
            <button type="button" onClick={() => dispatch({ type: 'confirmAccount', answer: 'no' })}>{ui.noAccount}</button>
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
          <form onSubmit={submitReading} noValidate>
            <label htmlFor="reading">{ui.readingLabel}</label>
            <input id="reading" name="reading" inputMode="numeric" defaultValue={state.answers.reportedReading}
              aria-invalid={state.error === 'invalidReading' || undefined}
              aria-describedby={state.error === 'invalidReading' ? 'reading-error' : undefined} />
            {state.error === 'invalidReading' && <p id="reading-error" role="alert">{ui.invalidReading}</p>}
            <div className="actions">
              <button type="submit" className="primary">{ui.useReading}</button>
              <button type="button" onClick={() => dispatch({ type: 'enterReading', reading: 'skip' })}>{ui.skipReading}</button>
            </div>
          </form>
          {voice.enabled && <NumberPad ui={ui} label={ui.readingPad} onAnswer={(reading) => dispatch({ type: 'enterReading', reading: Number(reading) })} />}
        </>
      );
      break;
    case 'billCheck':
      content = (
        <>
          <BillCheck diagnosis={state.diagnosis} locale={locale} />
          <button type="button" className="primary" onClick={() => dispatch({ type: 'continueBillCheck' })}>{ui.continue}</button>
        </>
      );
      break;
    case 'statement': {
      const preset = categories[state.answers.category ?? 'other'].statement;
      content = (
        <form noValidate onSubmit={(event) => {
          event.preventDefault();
          enterStatement(String(new FormData(event.currentTarget).get('statement') ?? ''));
        }}>
          <p>{ui.statementInstructions}</p>
          <div className="draft"><p>{preset}</p></div>
          <button type="button" onClick={() => enterStatement(preset)}>{ui.useSample}</button>
          <label htmlFor="statement">{ui.ownWords}</label>
          <textarea id="statement" name="statement" rows={3} defaultValue={state.answers.statement}
            aria-invalid={state.error === 'emptyStatement' || undefined}
            aria-describedby={state.error === 'emptyStatement' ? 'statement-error' : undefined} />
          {state.error === 'emptyStatement' && <p id="statement-error" role="alert">{ui.emptyStatement}</p>}
          <button type="submit" className="primary">{ui.useStatement}</button>
        </form>
      );
      break;
    }
    case 'review':
      content = (
        <>
          <DraftCard draft={state.preview} ui={ui} />
          <p>{ui.submitQuestion}</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => {
              setChanging(false);
              dispatch({ type: 'confirmReview', answer: 'yes', confirmedAt: new Date().toISOString() });
            }}>{ui.submit}</button>
            <button type="button" aria-expanded={changing} aria-controls="edit-answers" onClick={() => setChanging(!changing)}>{ui.change}</button>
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
      content = <p role="status">{ui.wait}</p>;
      break;
    case 'submissionFailed':
      content = (
        <>
          <p role="alert">{ui.retryNotice}</p>
          <DraftCard draft={state.draft} ui={ui} />
          <button type="button" className="primary" onClick={() => dispatch({ type: 'retrySubmission' })}>{ui.retry}</button>
        </>
      );
      break;
    case 'done':
      content = (
        <>
          <p className="number reference">{state.reference}</p>
          <p><Helpline message={ui.nextSteps} label={ui.helpline} /></p>
          <button type="button" className="primary" onClick={restart}>{ui.startOver}</button>
        </>
      );
      break;
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <span className="brand"><Icon name="bolt" />{ui.brand}</span>
          <span className="mode"><Icon name="globe" />{name} · {voice.enabled && !voice.unavailable ? (scripted ? ui.scriptedMode : ui.voiceMode) : ui.tapMode}</span>
        </div>
      </header>
      <div className={voice.canListen ? 'page page-with-mic' : 'page'}>
        <div className="demo-notice"><Icon name="info" />{ui.demo}</div>
        {demo && (
          <DemoPanel step={step} account={demoAccount} onAccountChange={setDemoAccount}
            onUseAccount={step === 'account' ? () => dispatch({ type: 'enterAccount', id: demoAccount }) : undefined}
            scripted={scripted} onScriptedChange={setScripted} canChangeMode={step === 'language' && !state.editing}
            denyMicrophone={denyMicrophone} onDenyMicrophoneChange={setDenyMicrophone}
            failSubmission={failSubmission} onFailSubmissionChange={(fail) => {
              demo.setSubmissionFailure(fail);
              setFailSubmission(fail);
            }} />
        )}
        <div className="layout">
          <main className="card" data-step={step} aria-labelledby="question">
            {step !== 'safety' && <p className="step">{formatText(ui.step, { current: stepIndex[state.step] + 1, total: steps.length })}
              <span aria-hidden="true">{steps.map((label, index) =>
                <i key={label} data-filled={index <= stepIndex[state.step]} />)}</span>
            </p>}
            <h1 id="question" ref={heading} tabIndex={-1}>{title[step]}</h1>
            {safety ? (
              <>
                <p role="alert"><Helpline message={ui.safety} label="1912" /></p>
                <button type="button" onClick={restart}>{ui.startOver}</button>
              </>
            ) : content}
            {(step === 'consent' || step === 'done' || (voice.enabled && voice.prompt)) && (
              <section className="voice-controls" aria-label={ui.voiceControls}>
                {voice.canListen && voiceHints[state.step] && <p id="voice-hint">{voiceHints[state.step]}</p>}
                <div className="voice-feedback">
                  <p role="status">{voice.turn.phase === 'idle' ? '' : ui[voice.turn.phase]}</p>
                  <p role="status">{voice.turn.caption && formatText(ui.heard, { caption: voice.turn.caption })}</p>
                  <p role="status">{voice.turn.message}</p>
                  {voice.noOutput && !voice.muted && <p>{ui.noOutput}</p>}
                </div>
                <div className="actions">
                  {voice.canListen && (
                    <button
                      type="button" className="primary voice-mic"
                      data-active={micActive}
                      aria-describedby={voiceHints[state.step] ? 'voice-hint' : undefined}
                      onClick={voice.toggleMic}
                    >
                      <span aria-hidden="true">{micActive ? '■' : '●'}</span> {micActive ? ui.stopMic : ui.startMic}
                    </button>
                  )}
                  <button type="button" onClick={voice.repeat} disabled={voice.muted}><Icon name="repeat" />{step === 'done' ? ui.replay : ui.repeat}</button>
                  {muteButton}
                </div>
              </section>
            )}
            {step !== 'safety' && stepIndex[state.step] > 0 && state.step !== 'done' &&
              state.step !== 'submitting' && state.step !== 'submissionFailed' && (
              <button type="button" className="back" onClick={() => {
                setChanging(false);
                dispatch({ type: 'goBack' });
              }}><Icon name="arrow" />{ui.back}</button>
            )}
          </main>
          {!safety && <Progress state={state} locale={locale} />}
        </div>
      </div>
    </>
  );
}
