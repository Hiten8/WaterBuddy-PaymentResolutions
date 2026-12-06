/// <reference types="vite/client" />

import type { Lang } from '../conversation/reducer';
import { formatText, locales, type VoicePromptKey } from '../locales';

export interface SpeechOutput {
  say(key: VoicePromptKey, vars: Record<string, string>, lang: Lang): Promise<boolean>;
  cancel(): void;
}

export class BrowserSpeechOutput implements SpeechOutput {
  private controller?: AbortController;

  constructor(private readonly useRecordings = true) {}

  async say(key: VoicePromptKey, vars: Record<string, string>, lang: Lang) {
    this.cancel();
    const controller = new AbortController();
    this.controller = controller;
    const { signal } = controller;
    const locale = locales[lang];
    const lines = locale.voicePrompts[key];
    const dynamic = lines.some((line) => line.includes('{'));

    if (this.useRecordings && !dynamic && await this.playRecording(key, lang, signal)) return true;
    if (signal.aborted || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;

    const voice = await this.findVoice(lang, signal);
    if (!voice || signal.aborted) return false;
    for (const line of lines) {
      const text = formatText(line, vars);
      const sentences = text.split(/(?<=[.!?।])\s+/);
      for (const sentence of sentences) {
        if (sentence && !(await this.speak(sentence, voice, signal))) return false;
      }
    }
    return true;
  }

  cancel() {
    this.controller?.abort();
    this.controller = undefined;
  }

  private playRecording(key: VoicePromptKey, lang: Lang, signal: AbortSignal) {
    return new Promise<boolean>((resolve) => {
      const audio = new Audio(`${import.meta.env.BASE_URL}audio/${lang}/${key}.mp3`);
      let settled = false;
      const cancel = () => finish(false);
      const finish = (played: boolean) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
        audio.onended = audio.onerror = null;
        audio.pause();
        if (!played) {
          audio.removeAttribute('src');
          audio.load();
        }
        resolve(played);
      };
      const timeout = window.setTimeout(cancel, 20000);
      signal.addEventListener('abort', cancel, { once: true });
      audio.onended = () => finish(true);
      audio.onerror = cancel;
      audio.play().catch(cancel);
    });
  }

  private findVoice(lang: Lang, signal: AbortSignal) {
    const synthesis = window.speechSynthesis;
    const find = () => {
      const voices = synthesis.getVoices().filter((voice) => voice.localService);
      const language = lang.split('-')[0];
      return voices.find((voice) => voice.lang.toLowerCase() === lang.toLowerCase()) ??
        voices.find((voice) => voice.lang.split(/[-_]/)[0].toLowerCase() === language);
    };
    if (synthesis.getVoices().length) return Promise.resolve(find());

    return new Promise<SpeechSynthesisVoice | undefined>((resolve) => {
      const cancel = () => finish();
      const changed = () => finish(find());
      const finish = (voice?: SpeechSynthesisVoice) => {
        window.clearTimeout(timeout);
        synthesis.removeEventListener('voiceschanged', changed);
        signal.removeEventListener('abort', cancel);
        resolve(voice);
      };
      const timeout = window.setTimeout(changed, 1500);
      synthesis.addEventListener('voiceschanged', changed);
      signal.addEventListener('abort', cancel, { once: true });
    });
  }

  private speak(text: string, voice: SpeechSynthesisVoice, signal: AbortSignal) {
    return new Promise<boolean>((resolve) => {
      if (signal.aborted) {
        resolve(false);
        return;
      }
      const utterance = new window.SpeechSynthesisUtterance(text);
      const synthesis = window.speechSynthesis;
      const finish = (spoken: boolean) => {
        window.clearTimeout(timeout);
        signal.removeEventListener('abort', cancel);
        utterance.onend = utterance.onerror = null;
        resolve(spoken);
      };
      const cancel = () => {
        finish(false);
        synthesis.cancel();
      };
      const timeout = window.setTimeout(cancel, Math.max(10000, text.length * 120));
      signal.addEventListener('abort', cancel, { once: true });
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.onend = () => finish(true);
      utterance.onerror = () => finish(false);
      synthesis.speak(utterance);
    });
  }
}
