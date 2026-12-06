import type { ComplaintDraft } from '../conversation/reducer';

export interface ComplaintGateway {
  submit(draft: ComplaintDraft): Promise<{ reference: string; simulated: boolean }>;
  status(reference: string): Promise<'received' | 'simulated'>;
}

export class MockGateway implements ComplaintGateway {
  private nextReference = 1;
  private failNext: boolean;

  constructor({ failFirst = false } = {}) {
    this.failNext = failFirst;
  }

  setSubmissionFailure(fail: boolean) {
    this.failNext = fail;
  }

  async submit(draft: ComplaintDraft) {
    if (!draft.confirmedAt) throw new Error('A confirmed draft is required.');

    const shouldFail = this.failNext;
    this.failNext = false;
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    if (shouldFail) throw new Error('Simulated submission failure.');

    const sequence = String(this.nextReference++).padStart(4, '0');
    return { reference: `DEMO-2026-${sequence}`, simulated: true };
  }

  async status(_reference: string): Promise<'simulated'> {
    return 'simulated';
  }
}
