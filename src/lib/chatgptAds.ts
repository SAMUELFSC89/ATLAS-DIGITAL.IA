// Medição do ChatGPT Ads e do pixel da Meta. Os pixels gravam cookies de anúncio, então só carregam depois do aceite do visitante.
import { grantMetaPixel, isMetaPixelLoaded, loadMetaPixel, revokeMetaPixel, trackMetaLead } from './metaPixel.js';

const PIXEL_ID = '6FeZViGAJvicJhdZRoj6sv';
const SDK_URL = 'https://bzrcdn.openai.com/sdk/oaiq.min.js';
const CONSENT_KEY = 'atlas_cookies_anuncio';
const LEAD_KEY = 'atlas_chatgpt_lead';
const PORTAL_KEY = 'atlas_abrir_portal';

type GtagWindow = Window & { gtag?: (...args: unknown[]) => void };

/** O index.html começa com tudo negado; o aceite libera o Google Ads a gravar o clique do anúncio. */
function updateGoogleConsent(granted: boolean) {
  const value = granted ? 'granted' : 'denied';
  (window as GtagWindow).gtag?.('consent', 'update', {
    ad_storage: value,
    ad_user_data: value,
    ad_personalization: value,
    analytics_storage: value,
  });
}

type Oaiq = ((...args: unknown[]) => void) & { q?: unknown[] };
type PixelWindow = Window & { oaiq?: Oaiq };
export type AdConsent = 'aceito' | 'recusado' | null;

let memoryConsent: AdConsent = null;
let leadPending = false;
let leadSent = false;

export function getAdConsent(): AdConsent {
  try {
    const saved = localStorage.getItem(CONSENT_KEY);
    return saved === 'aceito' || saved === 'recusado' ? saved : memoryConsent;
  } catch {
    return memoryConsent;
  }
}

export function loadChatGptPixel() {
  const w = window as PixelWindow;
  if (getAdConsent() !== 'aceito') return;
  updateGoogleConsent(true);
  loadMetaPixel();
  if (w.oaiq) return;
  // O SDK lê a fila no formato oficial, com o objeto `arguments`.
  const queue: Oaiq = function () { queue.q!.push(arguments); };
  queue.q = [];
  w.oaiq = queue;
  const script = document.createElement('script');
  script.async = true;
  script.src = SDK_URL;
  document.head.appendChild(script);
  w.oaiq('init', { pixelId: PIXEL_ID });
}

/**
 * O pixel lê formulários da página, então não pode continuar ativo no CRM.
 * Se ele já carregou, recarrega a página para abrir o portal sem o pixel.
 */
export function reloadIntoPortal(): boolean {
  if (!(window as PixelWindow).oaiq && !isMetaPixelLoaded()) return false;
  try {
    sessionStorage.setItem(PORTAL_KEY, '1');
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

export function shouldOpenPortal(): boolean {
  try {
    return sessionStorage.getItem(PORTAL_KEY) === '1';
  } catch {
    return false;
  }
}

export function clearPortalRequest() {
  try {
    sessionStorage.removeItem(PORTAL_KEY);
  } catch {
    // Nada a limpar.
  }
}

export function setAdConsent(accepted: boolean) {
  memoryConsent = accepted ? 'aceito' : 'recusado';
  try {
    localStorage.setItem(CONSENT_KEY, memoryConsent);
  } catch {
    // Sem localStorage, a escolha vale só para esta visita.
  }
  const w = window as PixelWindow;
  if (accepted) {
    if (w.oaiq) w.oaiq('consent', true);
    else loadChatGptPixel();
    grantMetaPixel();
    updateGoogleConsent(true);
    if (leadPending) trackChatGptLead();
  } else {
    leadPending = false;
    w.oaiq?.('consent', false);
    revokeMetaPixel();
    updateGoogleConsent(false);
  }
}

/** Conta um lead por visita: formulário seguido de WhatsApp é a mesma pessoa. */
export function trackChatGptLead() {
  const consent = getAdConsent();
  if (consent !== 'aceito') {
    // Ainda sem escolha: só envia se o visitante aceitar depois, nesta mesma página.
    leadPending = consent === null;
    return;
  }
  leadPending = false;
  if (leadSent) return;
  try {
    if (sessionStorage.getItem(LEAD_KEY)) return;
    sessionStorage.setItem(LEAD_KEY, '1');
  } catch {
    // Sem sessionStorage, vale o controle em memória.
  }
  leadSent = true;
  loadChatGptPixel();
  (window as PixelWindow).oaiq?.('measure', 'lead_created', { type: 'customer_action' });
  trackMetaLead();
}
