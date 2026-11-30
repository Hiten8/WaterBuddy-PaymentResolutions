import { describe, expect, it } from 'vitest';
import { parseCategory, parseDigits, parseYesNo } from '../src/nlu/english';

describe('English voice answers', () => {
  it.each([
    ['1000000001', '1000000001'],
    ['1,00,00,00,001', '1000000001'],
    ['one oh 00 triple zero double oh one', '1000000001'],
    ['one billion and one', '1000000001'],
    ['one hundred crore one', '1000000001'],
    ['five thousand one hundred and fifty', '5150'],
    ['zero zero seven', '007'],
    ['-10', undefined],
    ['1.5', undefined],
    ['10/20', undefined],
    ['one million thousand', undefined],
    ['...', undefined],
  ])('parses %s as %s', (spoken, digits) => {
    expect(parseDigits(spoken)).toBe(digits);
  });

  it('accepts narrow issue and confirmation phrases', () => {
    expect(parseCategory('My bill is too high.')).toBe('high_bill');
    expect(parseCategory('The meter reading is wrong.')).toBe('wrong_reading');
    expect(parseCategory('Something else')).toBe('other');
    expect(parseYesNo('Yes, please.')).toBe('yes');
    expect(parseYesNo('No, thank you.')).toBe('no');
    expect(parseYesNo('Yes, no')).toBe('unclear');
    expect(parseYesNo('Maybe yes')).toBe('unclear');
  });
});
