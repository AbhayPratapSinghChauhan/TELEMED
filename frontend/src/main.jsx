import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import App from './App.jsx';
import './index.css';

// Intercept global fetch to rewrite hardcoded backend URLs in production
const originalFetch = window.fetch;
window.fetch = async function (url, options) {
  if (typeof url === 'string' && url.startsWith('http://localhost:4000')) {
    const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:4000';
    url = url.replace('http://localhost:4000', apiBase);
  }
  return originalFetch(url, options);
};

const rootElement = document.getElementById('root');
const root = createRoot(rootElement);
root.render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);


