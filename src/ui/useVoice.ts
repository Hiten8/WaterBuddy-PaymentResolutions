import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { ConversationState, Lang } from '../conversation/reducer';
import { expectations, interpretVoice, promptFor, voiceErrors, type VoiceAction } from '../conversation/voiceTurn';
import { defaultLang, locales, type VoicePromptKey } from '../locales';
import { ScriptedInput, WebSpeechInput } from '../voice/input';
import { BrowserSpeechOutput } from '../voice/output';

type Phase = 'listening' | 'processing' | 'speaking' | 'idle';
type Prompt = NonNullable<ReturnType<typeof promptFor>>;
type Turn = { phase: Phase; caption: string; message: string; failures: number };
const emptyTurn: Turn = { phase: 'idle', caption: '', message: '', failures: 0 };
const permanentErrors = ['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'unavailable'];

export function useVoice(
  state: ConversationState,
  safety: boolean,
  scripted: boolean,
  onAction: (action: VoiceAction) => void,
  sampleAccount?: string,
  denyMicrophone = false,
) {
  const [webInput] = useState(() => new WebSpeechInput());
  const [scriptedInput] = useState(() => new ScriptedInput());
  const output = useMemo(() => new BrowserSpeechOutput(!scripted), [scripted]);
  const [muted, setMuted] = useState(false);
  const [missingOutput, setMissingOutput] = useState<Lang>();
  const [unsupported, setUnsupported] = useState<Lang[]>([]);
  const [turn, setTurn] = useState(emptyTurn);
  const operation = useRef(0);
  const input = scripted ? scriptedInput : webInput;
  const enabled = state.answers.voiceConsent === true;
  const screen = safety ? 'safety' : state.step;
  const expect = safety ? undefined : expectations[state.step];
  const lang = state.answers.language ?? defaultLang;
  const { feedback } = locales[lang];
  const unavailable = unsupported.includes(lang);
  const canListen = enabled && !unavailable && Boolean(expect) && turn.failures < 2;
  const prompt = screen === 'consent' && scripted ? { key: 'scriptedConsent' as const, vars: {} } : promptFor(state, safety);

  function stop() {
    operation.current++;
    input.stop();
    output.cancel();
    setTurn((current) => current.phase === 'idle' ? current : { ...current, phase: 'idle' });
  }

  function speak({ key, vars }: Prompt, language = lang) {
    if (muted) return;
    stop();
    const id = operation.current;
    setTurn((current) => ({ ...current, phase: 'speaking' }));
    const finished = (played: boolean) => {
      if (id !== operation.current) return;
      setTurn((current) => ({ ...current, phase: 'idle' }));
      setMissingOutput(played ? undefined : language);
    };
    void output.say(key, vars, language).then(finished, () => finished(false));
  }

  function announce(key: VoicePromptKey, message: string, failures = turn.failures) {
    setTurn((current) => ({ ...current, message, failures }));
    speak({ key, vars: { message } });
  }

  function fail(error: string) {
    const failures = permanentErrors.includes(error) ? 2 : turn.failures + 1;
    if (error === 'language-not-supported') setUnsupported((current) => [...current, lang]);
    const next = failures >= 2 ? feedback.tap : feedback.tryAgain;
    announce('retryVoice', `${feedback[voiceErrors[error] ?? 'failed']} ${next}`, failures);
  }

  function toggleMic() {
    if (!canListen || !expect) return;
    const active = turn.phase === 'listening' || turn.phase === 'processing';
    stop();
    if (active) return;

    const id = operation.current;
    setTurn((current) => ({ ...current, phase: 'listening', caption: '', message: '' }));
    const options: Parameters<ScriptedInput['listen']>[0] = {
      lang, expect,
      onCaption: (caption) => {
        if (id === operation.current) setTurn((current) => ({ ...current, caption }));
      },
      onProcessing: () => {
        if (id === operation.current) setTurn((current) => ({ ...current, phase: 'processing' }));
      },
    };
    const response = denyMicrophone ? Promise.resolve({ error: 'not-allowed' }) :
      scripted ? scriptedInput.listen(options, sampleAccount) : webInput.listen(options);
    void response.then((heard) => {
      if (id !== operation.current) return;
      setTurn((current) => ({ ...current, phase: 'idle' }));
      if ('error' in heard) {
        if (heard.error !== 'aborted') fail(heard.error);
        return;
      }
      const action = interpretVoice(state, heard.alternatives, new Date().toISOString());
      if (!action) {
        fail('unclear');
      } else if ('command' in action && action.command === 'repeat') {
        if (prompt) speak(prompt);
      } else if ('command' in action && action.command === 'help') {
        announce('help', feedback.help);
      } else if ('command' in action && action.command === 'stop') {
        stop();
      } else if ('type' in action && action.type === 'confirmReview' && action.answer === 'no') {
        announce('help', feedback.cancelled);
      } else {
        onAction(action);
      }
    }, () => {
      if (id === operation.current) fail('unavailable');
    });
  }

  const enterScreen = useEffectEvent(() => {
    if (screen === 'consent') return;
    stop();
    setTurn(emptyTurn);
    if (enabled && prompt) speak(prompt);
  });
  useEffect(() => { enterScreen(); }, [screen, enabled, lang]);

  useEffect(() => () => {
    operation.current++;
    input.stop();
    output.cancel();
  }, [input, output]);

  const onKeyboard = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape') stop();
    if (event.code !== 'Space' || event.repeat || event.defaultPrevented || !canListen) return;
    if (event.target instanceof HTMLElement &&
        event.target.closest('button, input, select, textarea, a, summary, [contenteditable], [role="button"]')) return;
    event.preventDefault();
    toggleMic();
  });
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => onKeyboard(event);
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);

  return {
    turn, enabled, canListen, muted, noOutput: missingOutput === lang, prompt, unavailable,
    available: scripted || (webInput.available && !unavailable),
    stop, toggleMic,
    announceConsent: (language: Lang = lang, name = false) => {
      setTurn(emptyTurn);
      speak({
        key: scripted ? 'scriptedConsent' : 'consent',
        vars: name ? { languageName: locales[language].name } : {},
      }, language);
    },
    repeat: () => { if (prompt) speak(prompt); },
    toggleMute: () => {
      if (!muted) stop();
      setMuted(!muted);
    },
  };
}
