import { HISTORY_BILL_DAYS, type SampleAccount } from '../data/sampleAccounts';

export type DiagnosisKind =
  | 'reading_mismatch'
  | 'longer_period'
  | 'estimate_catch_up'
  | 'within_usual'
  | 'unexplained_spike';

export interface DiagnosisResult {
  kind: DiagnosisKind;
  currentAmount: number;
  averageAmount: number;
  protestEstimate: { amount: number; unconfirmed: boolean };
}

// Invented tariff for the sample accounts.
function sampleBillAmount(units: number): number {
  return 100 + 6 * units;
}

function classify(account: SampleAccount, reportedReading?: number): DiagnosisKind {
  const { current, history, previousReading } = account;
  const billedReading = previousReading + current.units;
  if (reportedReading !== undefined && reportedReading < billedReading) {
    return 'reading_mismatch';
  }

  const actualBills = history.filter((bill) => !bill.estimated);
  const actualUnits = actualBills.reduce((total, bill) => total + bill.units, 0);
  const usualDailyUse = actualUnits / (actualBills.length * HISTORY_BILL_DAYS);
  const high = current.units / current.days > 1.2 * usualDailyUse;
  if (current.days > 33 && !high) return 'longer_period';

  const latest = history.at(-1);
  if (high && latest?.estimated) {
    const combinedDailyUse = (latest.units + current.units) / (HISTORY_BILL_DAYS + current.days);
    if (combinedDailyUse >= 0.85 * usualDailyUse && combinedDailyUse <= 1.15 * usualDailyUse) {
      return 'estimate_catch_up';
    }
  }
  return high ? 'unexplained_spike' : 'within_usual';
}

export function diagnose(account: SampleAccount, reportedReading?: number): DiagnosisResult {
  const recentBills = account.history.slice(-6);
  const currentAmount = sampleBillAmount(account.current.units);
  const totalPaid = recentBills.reduce((total, bill) => total + sampleBillAmount(bill.units), 0);
  const averageAmount = totalPaid / recentBills.length;

  return {
    kind: classify(account, reportedReading),
    currentAmount,
    averageAmount,
    protestEstimate: {
      amount: Math.min(currentAmount, averageAmount),
      unconfirmed: recentBills.length < 6,
    },
  };
}
