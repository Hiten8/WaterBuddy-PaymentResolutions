import { useEffect, useState } from 'react';
import type { ConversationState } from '../conversation/reducer';
import { sampleAccounts } from '../data/sampleAccounts';

type Step = ConversationState['step'] | 'safety';

interface DemoPanelProps {
  step: Step;
  account: string;
  onAccountChange: (id: string) => void;
  onUseAccount?: () => void;
  scripted: boolean;
  onScriptedChange: (scripted: boolean) => void;
  canChangeMode: boolean;
  denyMicrophone: boolean;
  onDenyMicrophoneChange: (deny: boolean) => void;
  failSubmission: boolean;
  onFailSubmissionChange: (fail: boolean) => void;
}

export function DemoPanel({
  step, account, onAccountChange, onUseAccount, scripted, onScriptedChange, canChangeMode,
  denyMicrophone, onDenyMicrophoneChange, failSubmission, onFailSubmissionChange,
}: DemoPanelProps) {
  const [log, setLog] = useState<Step[]>([step]);
  useEffect(() => {
    setLog((entries) => entries.at(-1) === step ? entries : [...entries.slice(-29), step]);
  }, [step]);

  return (
    <details className="demo-panel" lang="en">
      <summary>Demo panel</summary>
      <div className="demo-panel-body">
        <label htmlFor="demo-account">Demo sample account</label>
        <select id="demo-account" value={account} onChange={(event) => onAccountChange(event.target.value)}>
          {sampleAccounts.map(({ id }) => <option key={id}>{id}</option>)}
        </select>
        {onUseAccount && <button type="button" onClick={onUseAccount}>Use selected account</button>}
        <label className="demo-toggle">
          <input type="checkbox" checked={scripted} disabled={!canChangeMode} aria-describedby="demo-mode-note"
            onChange={(event) => onScriptedChange(event.target.checked)} />
          Scripted voice
        </label>
        <p id="demo-mode-note">Set this on the start screen before choosing a language.</p>
        <label className="demo-toggle">
          <input type="checkbox" checked={denyMicrophone} onChange={(event) => onDenyMicrophoneChange(event.target.checked)} />
          Simulate microphone denial
        </label>
        <label className="demo-toggle">
          <input type="checkbox" checked={failSubmission} disabled={step === 'submitting'}
            onChange={(event) => onFailSubmissionChange(event.target.checked)} />
          Fail the next demo submission
        </label>
        <h2 id="demo-log">State log</h2>
        <ol aria-labelledby="demo-log">{log.map((entry, index) => <li key={index}>{entry}</li>)}</ol>
      </div>
    </details>
  );
}
