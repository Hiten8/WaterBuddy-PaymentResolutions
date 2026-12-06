import { createRoot } from 'react-dom/client';
import { MockGateway } from './gateway/mockGateway';
import { App } from './ui/App';
import './ui/styles.css';

const params = new URLSearchParams(window.location.search);
const demo = params.get('demo') === '1';
const failSubmission = demo && params.get('fail') === '1';
const gateway = new MockGateway({ failFirst: failSubmission });

createRoot(document.getElementById('root')!).render(
  <App gateway={gateway} demo={demo ? {
    scripted: params.get('scripted') === '1',
    failSubmission,
    setSubmissionFailure: (fail) => gateway.setSubmissionFailure(fail),
  } : undefined} />,
);
