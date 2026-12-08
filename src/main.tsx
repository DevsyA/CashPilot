import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Шрифты лежат в сборке, а не на Google Fonts: приложение выглядит так же без интернета.
import '@fontsource/onest/cyrillic-400.css';
import '@fontsource/onest/latin-400.css';
import '@fontsource/onest/cyrillic-500.css';
import '@fontsource/onest/latin-500.css';
import '@fontsource/onest/cyrillic-600.css';
import '@fontsource/onest/latin-600.css';
import '@fontsource/onest/cyrillic-700.css';
import '@fontsource/onest/latin-700.css';
import '@fontsource/unbounded/cyrillic-500.css';
import '@fontsource/unbounded/latin-500.css';
import '@fontsource/unbounded/cyrillic-600.css';
import '@fontsource/unbounded/latin-600.css';
import '@fontsource/unbounded/cyrillic-700.css';
import '@fontsource/unbounded/latin-700.css';
import './index.css';
// Ловим beforeinstallprompt до монтирования React: Chrome может прислать его сразу.
import './install';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// В APK (Capacitor) файлы и так лежат внутри приложения, а service worker в WebView мог бы отдавать старую версию после обновления.
const native = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() === true;
if (!native && 'serviceWorker' in navigator) registerSW({ immediate: true });
