const Icone = ({ children, ...p }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
);
export const IconePonto = () => <Icone><path d="M6 21V3M6 4h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6M3 21h6M10 8.500h4" /></Icone>;
export const IconeMapa = () => <Icone><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" /></Icone>;
export const IconeBusca = () => <Icone><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></Icone>;
export const IconeVoltar = () => <Icone><path d="m15 5-7 7 7 7" /></Icone>;
export const IconeTrocar = () => <Icone><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" /></Icone>;
export const IconeEstrela = ({ cheia }) => <Icone fill={cheia ? 'currentColor' : 'none'}><path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.200L12 17l-5.6 3 1.2-6.200L3 9.500l6.3-.8z" /></Icone>;
export const IconeMira = () => <Icone><circle cx="12" cy="12" r="6" /><path d="M12 2v4M12 18v4M2 12h4M18 12h4" /></Icone>;
export const IconePegar = () => <Icone><path d="M5 9h14M5 15h14" /></Icone>;
export const IconeCima = () => <Icone><path d="m6 14 6-6 6 6" /></Icone>;
export const IconeBaixo = () => <Icone><path d="m6 10 6 6 6-6" /></Icone>;
export const IconeLixo = () => <Icone><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Icone>;
export const IconeAPe = () => <Icone><circle cx="13" cy="4" r="1.5" /><path d="m9 21 3-7-2-3 2-4 3 4 3 1M10 11l-3 2M12 14l3 3v4" /></Icone>;
export const IconeCadeira = () => <Icone><circle cx="10" cy="4" r="1.5" /><path d="M10 8v6h6l2 5M10 10h5M7.5 11.500a5 5 0 1 0 6.5 6.5" /></Icone>;
export const IconeOnibus = () => <Icone><rect x="5" y="3" width="14" height="15" rx="2.5" /><path d="M5 12h14M8 18v3M16 18v3M8.5 15h.01M15.5 15h.01M9 6h6" /></Icone>;
export const IconeMais = () => <Icone><path d="M4 7h16M4 12h16M4 17h16" /></Icone>;
export const IconeIr = () => <Icone><path d="M12 21c5-5 7-8 7-11a7 7 0 1 0-14 0c0 3 2 6 7 11z" /><circle cx="12" cy="10" r="2.5" /></Icone>;
export const IconeSol = () => <Icone><circle cx="12" cy="12" r="4" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" /></Icone>;
export const IconeCamadas = () => <Icone><path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5" /></Icone>;
export const IconeFechar = () => <Icone><path d="M6 6l12 12M18 6 6 18" /></Icone>;
