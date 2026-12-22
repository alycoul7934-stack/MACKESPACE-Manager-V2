import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import Storefront from './Storefront.jsx';
import './styles.css';

const Root = window.location.pathname.startsWith('/boutique') ? Storefront : App;
createRoot(document.getElementById('root')).render(
  <React.StrictMode><Root /></React.StrictMode>
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
