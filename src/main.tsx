import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@/styles/tokens.css';
import '@/styles/app.css';
import App from '@/App';
import { QuickApp } from '@/features/quick/QuickApp';

const isQuick = new URLSearchParams(window.location.search).get('window') === 'quick';

createRoot(document.getElementById('root')!).render(isQuick ? <QuickApp /> : <App />);
