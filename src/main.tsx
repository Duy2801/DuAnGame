import { createRoot } from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './ui/ErrorBoundary';
import './styles.css';
import './game.css';
import './fishing.css';
import './inventory.css';
import './realty.css';
import './online.css';
import './settings.css';
import './chest.css';
import './theme.css';

// Bắt mọi lỗi ngoại lệ / Promise bị từ chối chưa bắt để không làm treo hoặc sập tab âm thầm
if (typeof window !== 'undefined') {
  window.addEventListener('error', (ev) => {
    if (import.meta.env.DEV) console.error('[GlobalError]', ev.error ?? ev.message);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    if (import.meta.env.DEV) console.warn('[UnhandledRejection]', ev.reason);
    ev.preventDefault();
  });
}

// Không bọc StrictMode cho Phaser WebGL + Supabase Realtime vì double-mount tạo 2 WebGL context & race channel
createRoot(document.getElementById('root')!).render(
  <ErrorBoundary fullScreen label="Hồ Thanh Bình">
    <App />
  </ErrorBoundary>,
);
