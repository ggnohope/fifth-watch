import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// These files split each weight by script (latin, latin-ext, vietnamese), so a page loads only what it shows.
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/protest-revolution/400.css';
import './styles.css';
import App from './app/App';
import { connect } from './shared/net';

connect();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
