import { describe, expect, it } from 'vitest';
import { sampleAccounts } from '../src/data/sampleAccounts';
import { interpretVoice, promptFor } from '../src/conversation/voiceTurn';
import { conversationReducer, type ConversationState, type Lang } from '../src/conversation/reducer';
import { speechFor } from '../src/locales';

describe('Hindi number words and numerals', () => {
  it.each([
    ['एक शून्य शून्य शून्य शून्य शून्य शून्य शून्य शून्य एक', '1000000001'],
    ['१,००,००,००,००१', '1000000001'],
    ['1 ०००००००० एक', '1000000001'],
    ['एक अरब एक', '1000000001'],
    ['पाँच हज़ार एक सौ और पचास', '5150'],
    ['शून्य ज़ीरो सात', '007'],
    ['इक्यानवे', '91'],
    ['-१२', undefined],
    ['१.५', undefined],
    ['एक हज़ार और', undefined],
    ['एक लाख हज़ार', undefined],
    ['मेरा नंबर पाँच है', undefined],
  ])('reads %s as %s', (transcript, expected) => {
    expect(speechFor('hi-IN').parseDigits(transcript)).toBe(expected);
  });
});

describe('Kannada number words and numerals', () => {
  it.each([
    ['ಒಂದು ಸೊನ್ನೆ ಸೊನ್ನೆ ಸೊನ್ನೆ ಸೊನ್ನೆ ಸೊನ್ನೆ ಸೊನ್ನೆ ಸೊನ್ನೆ ಸೊನ್ನೆ ಒಂದು', '1000000001'],
    ['೧ ೦೦೦೦೦೦೦೦ ೧', '1000000001'],
    ['ನೂರು ಕೋಟಿ ಒಂದು', '1000000001'],
    ['ಐದು ಸಾವಿರದ ಒಂದು ನೂರ ಐವತ್ತು', '5150'],
    ['ಐದು ಸಾವಿರದ ಇನ್ನೂರ ಐವತ್ತು', '5250'],
    ['ಶೂನ್ಯ ಸೊನ್ನೆ ಏಳು', '007'],
    ['ಇಪ್ಪತ್ತೊಂದು', '21'],
    ['ತೊಂಬತ್ತೊಂಬತ್ತು', '99'],
    ['-೧೨', undefined],
    ['೧.೫', undefined],
    ['ಐದು ಸಾವಿರ ಮತ್ತು', undefined],
    ['ಎರಡು ಕೋಟಿ ಲಕ್ಷ', undefined],
    ['ನನ್ನ ಸಂಖ್ಯೆ ಐದು', undefined],
  ])('reads %s as %s', (transcript, expected) => {
    expect(speechFor('kn-IN').parseDigits(transcript)).toBe(expected);
  });
});

describe('localized speech in the conversation', () => {
  it.each([
    {
      language: 'hi-IN', spoken: 'एक ०००००००० एक', yes: 'हाँ', no: 'नहीं',
      highBill: 'बिल बहुत ज़्यादा है', wrongReading: 'मीटर की रीडिंग गलत है', other: 'कुछ और',
      repeat: 'दोहराएँ', back: 'वापस जाएँ', change: 'भाषा बदलें', skip: 'छोड़ें', next: 'आगे बढ़ें',
      hazard: 'मीटर से चिंगारी निकल रही है।',
      readback: 'एक, शून्य, शून्य, शून्य, शून्य, शून्य, शून्य, शून्य, शून्य, एक',
    },
    {
      language: 'kn-IN', spoken: 'ಒಂದು ೦೦೦೦೦೦೦೦ ಒಂದು', yes: 'ಹೌದು', no: 'ಇಲ್ಲ',
      highBill: 'ಬಿಲ್ ತುಂಬಾ ಹೆಚ್ಚಾಗಿದೆ', wrongReading: 'ಮೀಟರ್ ರೀಡಿಂಗ್ ತಪ್ಪಾಗಿದೆ', other: 'ಬೇರೆ ಸಮಸ್ಯೆ',
      repeat: 'ಮತ್ತೊಮ್ಮೆ ಹೇಳಿ', back: 'ಹಿಂದೆ ಹೋಗಿ', change: 'ಭಾಷೆ ಬದಲಿಸಿ', skip: 'ಬಿಟ್ಟುಬಿಡಿ', next: 'ಮುಂದುವರಿಸಿ',
      hazard: 'ಮೀಟರ್‌ನಿಂದ ಕಿಡಿ ಬರುತ್ತಿದೆ.',
      readback: 'ಒಂದು, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಸೊನ್ನೆ, ಒಂದು',
    },
  ] as const)('interprets $language in the active step', (fixture) => {
    const language: Lang = fixture.language;
    const answers = { language };
    const listen = (state: ConversationState, ...alternatives: string[]) => interpretVoice(state, alternatives, 'now');
    expect(listen({ step: 'account', answers }, fixture.spoken)).toEqual({ type: 'enterAccount', id: '1000000001' });
    const confirmation: ConversationState = { step: 'confirmAccount', answers, candidate: sampleAccounts[0] };
    expect(promptFor(confirmation, false)?.vars.digits).toBe(fixture.readback);
    expect(listen(confirmation, fixture.yes)).toEqual({ type: 'confirmAccount', answer: 'yes' });
    expect(listen(confirmation, fixture.no, fixture.yes)).toEqual({ type: 'confirmAccount', answer: 'no' });
    expect(listen(confirmation, `${fixture.yes} ${fixture.no}`, fixture.yes)).toBeUndefined();
    expect(listen(confirmation, fixture.repeat)).toEqual({ command: 'repeat' });
    expect(listen(confirmation, fixture.back)).toEqual({ command: 'go back' });
    expect(listen({ step: 'problem', answers }, fixture.highBill)).toEqual({ type: 'chooseProblem', category: 'high_bill' });
    expect(listen({ step: 'problem', answers }, fixture.wrongReading)).toEqual({ type: 'chooseProblem', category: 'wrong_reading' });
    expect(listen({ step: 'problem', answers }, fixture.other)).toEqual({ type: 'chooseProblem', category: 'other' });
    const skip = listen({ step: 'reading', answers }, fixture.skip);
    expect(skip).toEqual({ type: 'enterReading', reading: 'skip' });
    const billCheck = conversationReducer({ step: 'reading', answers: {
      ...answers, account: sampleAccounts[0], category: 'high_bill', statement: fixture.highBill,
    } }, { type: 'enterReading', reading: 'skip' });
    expect(listen(billCheck, fixture.next)).toEqual({ type: 'continueBillCheck' });
    expect(listen({ step: 'statement', answers }, fixture.hazard)).toEqual({ command: 'hazard' });
    expect(listen({ step: 'statement', answers }, ` ${fixture.highBill}! `)).toEqual({
      type: 'enterStatement', statement: ` ${fixture.highBill}! `,
    });
    const draft = conversationReducer(conversationReducer(billCheck, { type: 'continueBillCheck' }), {
      type: 'enterStatement', statement: fixture.highBill,
    });
    expect(listen(draft, fixture.change)).toEqual({ type: 'change', answer: 'language' });
    expect(listen(draft, fixture.no, fixture.yes)).toEqual({ type: 'confirmReview', answer: 'no' });
  });
});
