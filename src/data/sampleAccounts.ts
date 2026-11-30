import fixtures from './accounts.json';

export interface SampleAccount {
  readonly id: string;
  readonly billMonth: string;
  readonly previousReading: number;
  readonly current: { readonly units: number; readonly days: number };
  readonly history: readonly { readonly units: number; readonly estimated?: boolean }[];
}

export const HISTORY_BILL_DAYS = 30;
export const sampleAccounts: readonly SampleAccount[] = fixtures;

export function findSampleAccount(id: string): SampleAccount | undefined {
  return sampleAccounts.find((account) => account.id === id);
}
