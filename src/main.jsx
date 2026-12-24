import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './estilo.css';
import App from './App.jsx';
import { aplicar } from './ajustes.js';

aplicar();

createRoot(document.getElementById('app')).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`./sw.js?v=${__VERSAO__}`);
