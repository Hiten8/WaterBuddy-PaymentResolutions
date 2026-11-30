import { createRoot } from 'react-dom/client';
import { MockGateway } from './gateway/mockGateway';
import { App } from './ui/App';
import './ui/styles.css';

const params = new URLSearchParams(window.location.search);
const gateway = new MockGateway({ failFirst: params.get('demo') === '1' && params.get('fail') === '1' });

const scripted = params.get('demo') === '1' && params.get('scripted') === '1';

createRoot(document.getElementById('root')!).render(<App gateway={gateway} scripted={scripted} />);
