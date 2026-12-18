// Pixel da Meta (Facebook/Instagram Ads). Grava cookies de anúncio, então só carrega depois do aceite,
// o mesmo aceite do aviso de cookies usado pelo pixel do ChatGPT Ads.
const PIXEL_ID = '1806405057104865';
const SDK_URL = 'https://connect.facebook.net/en_US/fbevents.js';

type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: Fbq;
  loaded: boolean;
  version: string;
};
type MetaWindow = Window & { fbq?: Fbq; _fbq?: Fbq };

export function isMetaPixelLoaded(): boolean {
  return Boolean((window as MetaWindow).fbq);
}

/** Carrega o pixel e conta a visita. Quem chama já conferiu o aceite. */
export function loadMetaPixel() {
  const w = window as MetaWindow;
  if (w.fbq) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  fbq.queue = [];
  w.fbq = fbq;
  if (!w._fbq) w._fbq = fbq;
  const script = document.createElement('script');
  script.async = true;
  script.src = SDK_URL;
  document.head.appendChild(script);
  // Sem leitura automática de formulários e botões: só os eventos que o site envia.
  fbq('set', 'autoConfig', false, PIXEL_ID);
  fbq('consent', 'grant');
  fbq('init', PIXEL_ID);
  fbq('track', 'PageView');
}

export function revokeMetaPixel() {
  (window as MetaWindow).fbq?.('consent', 'revoke');
}

export function grantMetaPixel() {
  const w = window as MetaWindow;
  if (w.fbq) w.fbq('consent', 'grant');
  else loadMetaPixel();
}

/** Lead: formulário enviado ou clique no WhatsApp. */
export function trackMetaLead() {
  loadMetaPixel();
  (window as MetaWindow).fbq?.('track', 'Lead');
}
