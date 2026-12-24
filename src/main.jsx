import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './estilo.css';
import App from './App.jsx';

createRoot(document.getElementById('app')).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');
