import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App.jsx';
import './styles/global.css';

// Vercel Web Analytics: page views and visitors, collected by Vercel's edge.
// It renders no DOM — it appends a script tag and reports on mount — so it sits
// beside <App /> rather than inside the tree.
//
// `/react`, not `/next`: the dashboard's snippet assumes Next.js. This is Vite.
//
// `mode` is passed explicitly because the package's auto-detection reads
// `process.env.NODE_ENV`, and `process` does not exist in a Vite browser
// bundle. The read is wrapped in a try/catch upstream, so it does not throw —
// it just falls through to "production", which in local dev means requesting
// the production script from a path Vercel only serves when deployed, and
// getting a 404 in the console. import.meta.env.PROD is Vite's own build-time
// flag and is correct in both places.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    <Analytics mode={import.meta.env.PROD ? 'production' : 'development'} />
  </StrictMode>
);
