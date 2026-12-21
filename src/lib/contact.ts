import { trackChatGptLead } from './chatgptAds.js';

export const ATLAS_WHATSAPP = '5551994578544';
export const CONTACT_WHATSAPP_URL = `https://wa.me/${ATLAS_WHATSAPP}?text=${encodeURIComponent(
  'Olá! Enviei o formulário no site da Atlas Digital e gostaria de conversar sobre um site para minha empresa.',
)}`;

export const DIRECT_WHATSAPP_URL = `https://wa.me/${ATLAS_WHATSAPP}?text=${encodeURIComponent(
  'Olá! Gostaria de um orçamento para o site da minha empresa.\nEmpresa e cidade: \nO que preciso no site: ',
)}`;

// Botões principais da página inicial: abrem a conversa direto, sem formulário.
export const HOME_WHATSAPP_URL = `https://wa.me/${ATLAS_WHATSAPP}?text=${encodeURIComponent(
  'Olá! Vim pelo site da Atlas Digital e quero um site para minha empresa.',
)}`;

/** Conta o clique no WhatsApp para o Google Ads e o ChatGPT Ads (o gtag só existe nas páginas que carregam a tag). */
export function trackWhatsAppClick(origin: string) {
  const tracking = window as Window & {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  };
  (tracking.dataLayer ??= []).push({ event: 'whatsapp_click', origin });
  tracking.gtag?.('event', 'conversion', { send_to: 'AW-18520752630/6fr4CPC4xLgdEPaDsf9E' });
  trackChatGptLead();
}

export const CONTACT_CAMPAIGN_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;
export type ContactCampaign = Partial<Record<typeof CONTACT_CAMPAIGN_KEYS[number], string>>;

export interface SiteContact {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  createdAt: string;
  campaign: ContactCampaign;
  companyName?: string;
  segment?: string;
  website?: string;
  source?: 'homepage_modal' | 'contact_page';
  whatsappClickedAt?: string;
  emailNotificationStatus?: 'sent' | 'failed' | 'not_configured';
  emailNotificationSentAt?: string;
}

export function normalizeBrazilianWhatsApp(value: string): string {
  if (!/^\+?[\d\s().-]+$/.test(value)) return '';
  const digits = value.replace(/\D/g, '');
  const national = digits.startsWith('55') && [12, 13].includes(digits.length) ? digits.slice(2) : digits;
  if (value.startsWith('+') && national === digits) return '';
  return /^[1-9][1-9](?:9\d{8}|[2-5]\d{7})$/.test(national) ? `55${national}` : '';
}
