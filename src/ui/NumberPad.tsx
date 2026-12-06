import { useState } from 'react';
import type { Locale } from '../locales';
import { TapInput } from '../voice/input';

const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export function NumberPad({ label, length, onAnswer, ui }: {
  label: string; length?: number; onAnswer: (value: string) => void;
  ui: Pick<Locale['ui'], 'noDigits' | 'deleteDigit' | 'useNumber'>;
}) {
  const [value, setValue] = useState('');
  const [input] = useState(() => new TapInput());
  const maximum = length ?? 16;

  return (
    <details className="number-pad">
      <summary>{label}</summary>
      <output aria-live="polite">{value || ui.noDigits}</output>
      <div className="number-pad-grid">
        {digits.map((digit) => (
          <button key={digit} type="button" disabled={value.length === maximum} onClick={() => setValue(value + digit)}>{digit}</button>
        ))}
        <button type="button" disabled={!value} onClick={() => setValue(value.slice(0, -1))}>{ui.deleteDigit}</button>
        <button type="button" className="primary" disabled={!value || (length !== undefined && value.length !== length)} onClick={() => {
          const heard = input.listen();
          input.choose(value);
          void heard.then((result) => { if ('alternatives' in result) onAnswer(result.alternatives[0]); });
        }}>{ui.useNumber}</button>
      </div>
    </details>
  );
}
