import { describe, expect, it } from 'vitest';
import { findSampleAccount, sampleAccounts } from '../src/data/sampleAccounts';
import { diagnose } from '../src/diagnosis/diagnose';

describe('sample billing diagnosis', () => {
  const cases = [
    { id: '1000000001', reading: undefined, kind: 'unexplained_spike', average: 1020, current: 2620 },
    { id: '1000000002', reading: 5150, kind: 'reading_mismatch', average: 1000, current: 3700 },
    { id: '1000000003', reading: undefined, kind: 'estimate_catch_up', average: 1200, current: 1900 },
    { id: '1000000004', reading: undefined, kind: 'longer_period', average: 1000, current: 1450 },
    { id: '1000000005', reading: undefined, kind: 'within_usual', average: 1000, current: 1030 },
    { id: '1000000006', reading: undefined, kind: 'unexplained_spike', average: 1030, current: 2500 },
  ];

  it.each(cases)('diagnoses sample account $id', ({ id, reading, kind, average, current }) => {
    expect(diagnose(findSampleAccount(id)!, reading)).toEqual({
      kind,
      currentAmount: current,
      averageAmount: average,
      protestEstimate: { amount: average, unconfirmed: id === '1000000006' },
    });
  });

  it('still flags high use when the reported reading matches the billed reading', () => {
    expect(diagnose(findSampleAccount('1000000002')!, 5600).kind).toBe('unexplained_spike');
  });

  it('caps the estimate at the current amount', () => {
    const account = { ...sampleAccounts[0], current: { units: 100, days: 30 } };
    expect(diagnose(account).protestEstimate).toEqual({ amount: 700, unconfirmed: false });
  });
});
