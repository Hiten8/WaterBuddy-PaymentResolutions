import type { Lang } from '../conversation/reducer';
import { defaultLang, locales, speechFor } from '../locales';

export type AnswerType = 'account' | 'yesNo' | 'category' | 'reading' | 'statement' | 'command' | 'continue' | 'retry';
export type Heard = { alternatives: string[] } | { error: string };

interface ListenOptions {
  lang: Lang;
  expect: AnswerType;
  onCaption?: (text: string) => void;
  onProcessing?: () => void;
}

export interface SpeechInput {
  listen(options: ListenOptions): Promise<Heard>;
  stop(): void;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onspeechend: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

function recognitionConstructor() {
  const browser = window as Window & {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

export class WebSpeechInput implements SpeechInput {
  private cancel?: () => void;

  get available() {
    return Boolean(recognitionConstructor());
  }

  listen({ lang, onCaption, onProcessing }: ListenOptions): Promise<Heard> {
    this.stop();
    const Recognizer = recognitionConstructor();
    if (!Recognizer) return Promise.resolve({ error: 'unavailable' });

    return new Promise((resolve) => {
      const recognition = new Recognizer();
      let result: Heard = { error: 'no-speech' };
      const finish = (heard: Heard) => {
        window.clearTimeout(timeout);
        recognition.onresult = recognition.onerror = recognition.onspeechend = recognition.onend = null;
        this.cancel = undefined;
        resolve(heard);
      };
      const timeout = window.setTimeout(() => {
        finish(result);
        recognition.abort();
      }, 15000);

      this.cancel = () => {
        finish({ error: 'aborted' });
        recognition.abort();
      };
      recognition.lang = lang;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;
      recognition.onspeechend = () => onProcessing?.();
      recognition.onresult = ({ results }) => {
        const utterance = results[0];
        if (!utterance?.length) return;
        const alternatives = Array.from(utterance, ({ transcript }) => transcript);
        onCaption?.(alternatives[0]);
        if (utterance.isFinal) result = { alternatives };
      };
      recognition.onerror = ({ error }) => { result = { error }; };
      recognition.onend = () => finish(result);
      try {
        recognition.start();
      } catch (error) {
        finish({ error: error instanceof DOMException && error.name === 'NotAllowedError' ? 'not-allowed' : 'unavailable' });
      }
    });
  }

  stop() {
    this.cancel?.();
  }
}

const englishScript: Record<Exclude<AnswerType, 'account'>, string> = {
  yesNo: 'yes',
  category: 'the bill is too high',
  reading: 'skip',
  continue: 'continue',
  statement: 'My electricity bill is higher than usual. Please check the amount.',
  retry: 'retry',
  command: 'help',
};

const englishDigits = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

function scriptedTranscript(lang: Lang, expect: AnswerType, account: string) {
  const grammar = speechFor(lang);
  if (expect === 'account') {
    const digits = 'digits' in grammar ? grammar.digits : englishDigits;
    return [...account].map((digit) => digits[Number(digit)]).join(' ');
  }
  if (lang === defaultLang || !('digits' in grammar)) return englishScript[expect];
  const locale = locales[lang];
  const script: Record<Exclude<AnswerType, 'account'>, string> = {
    yesNo: grammar.yes[0],
    category: grammar.categories.high_bill[0],
    reading: grammar.commands.skip[0],
    continue: grammar.commands.continue[0],
    statement: locale.categories.high_bill.statement,
    retry: grammar.commands.retry[0],
    command: grammar.commands.help[0],
  };
  return script[expect];
}

export class ScriptedInput implements SpeechInput {
  private cancel?: () => void;

  listen({ lang, expect, onCaption, onProcessing }: ListenOptions, account = '1000000001'): Promise<Heard> {
    this.stop();
    const transcript = scriptedTranscript(lang, expect, account);
    return new Promise((resolve) => {
      const captionTimer = window.setTimeout(() => onCaption?.(transcript.split(' ').slice(0, 2).join(' ')), 120);
      const processingTimer = window.setTimeout(() => onProcessing?.(), 240);
      const finalTimer = window.setTimeout(() => {
        this.cancel = undefined;
        onCaption?.(transcript);
        resolve({ alternatives: [transcript] });
      }, 360);
      this.cancel = () => {
        window.clearTimeout(captionTimer);
        window.clearTimeout(processingTimer);
        window.clearTimeout(finalTimer);
        this.cancel = undefined;
        resolve({ error: 'aborted' });
      };
    });
  }

  stop() {
    this.cancel?.();
  }
}

export class TapInput implements SpeechInput {
  private resolve?: (heard: Heard) => void;

  listen(): Promise<Heard> {
    this.stop();
    return new Promise((resolve) => { this.resolve = resolve; });
  }

  choose(answer: string) {
    const resolve = this.resolve;
    this.resolve = undefined;
    resolve?.({ alternatives: [answer] });
  }

  stop() {
    const resolve = this.resolve;
    this.resolve = undefined;
    resolve?.({ error: 'aborted' });
  }
}
