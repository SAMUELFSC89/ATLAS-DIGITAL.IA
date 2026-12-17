import { getFirestoreAdmin } from './_lib/db-helper.js';
import { upsertSiteContactToCrm } from './_lib/crm-store.js';
import { CONTACT_CAMPAIGN_KEYS, normalizeBrazilianWhatsApp, type ContactCampaign } from '../src/lib/contact.js';
import type { Request, Response } from 'express';

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

function isContactId(value: string) {
  return /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value);
}

async function sendLeadNotification(contact: {
  id: string;
  name: string;
  companyName: string;
  segment: string;
  email: string;
  whatsapp: string;
  website: string;
  source: string;
  campaign: ContactCampaign;
  createdAt: string;
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.ATLAS_EXPRESS_FROM_EMAIL?.trim();
  const to = (process.env.ATLAS_CONTACT_OWNER_EMAIL || 'samuelfsc89@gmail.com').trim().toLowerCase();
  if (!apiKey || !from || !to) return false;

  const rows = ([
    ['Empresa', contact.companyName || contact.name],
    ['Ramo', contact.segment],
    ['WhatsApp', '+' + contact.whatsapp],
    ['Site atual', contact.website || 'Não informado'],
    ['E-mail do lead', contact.email || 'Não informado'],
    ['Origem', contact.source === 'homepage_modal' ? 'Formulário da página inicial' : 'Página de contato'],
    ['Data', contact.createdAt],
    ['UTM source', contact.campaign.utm_source || ''],
    ['UTM campaign', contact.campaign.utm_campaign || ''],
    ['UTM medium', contact.campaign.utm_medium || ''],
  ] as Array<[string, string]>).filter(([, value]) => Boolean(value));

  const html = `<div style="font-family:Arial,sans-serif;color:#172033;max-width:640px">
    <h2>Novo lead recebido — Atlas Digital</h2>
    <p>Um visitante preencheu o formulário do site. Entre em contato mesmo que ele não inicie uma conversa no WhatsApp.</p>
    <table cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%">
      ${rows.map(([label, value]) => `<tr><th align="left" style="border-bottom:1px solid #ddd">${escapeHtml(label)}</th><td style="border-bottom:1px solid #ddd">${escapeHtml(value)}</td></tr>`).join('')}
    </table>
    <p><a href="https://wa.me/${encodeURIComponent(contact.whatsapp)}">Abrir conversa no WhatsApp</a></p>
    <p style="color:#667085;font-size:12px">Atlas Digital · Lead salvo no CRM</p>
  </div>`;
  const plainText = [
    'Novo lead recebido — Atlas Digital',
    '',
    ...rows.map(([label, value]) => `${label}: ${value}`),
    '',
    `WhatsApp: https://wa.me/${contact.whatsapp}`,
  ].join('\n');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
      'Idempotency-Key': `atlas-site-contact/${contact.id}`,
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `Novo lead: ${contact.companyName || contact.name}`,
      html,
      text: plainText,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Resend request failed');
  return true;
}

export default async function handler(req: Request, res: Response) {
  // Compatibility only: normal traffic uses dedicated Vercel functions.
  if (req.query?.expressEndpoint === 'site') {
    const {default:siteExpress}=await import('./_lib/site-express.js');
    return siteExpress(req,res);
  }
  if (req.query?.expressEndpoint === 'webhook') {
    const {default:expressWebhook}=await import('./_lib/site-express-webhook.js');
    return expressWebhook(req,res);
  }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não suportado.' });
  }
  const contentType = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    return res.status(415).json({ error: 'Formato de envio inválido.' });
  }

  const body = req.body;
  const action = text(body?.action);
  const id = text(body?.id);
  // The browser sends this lightweight event when the visitor clicks the WhatsApp link.
  if (action === 'whatsapp-click') {
    if (!isContactId(id)) return res.status(400).json({ error: 'Contato inválido.' });
    try {
      const collection = getFirestoreAdmin().collection('siteContacts');
      const ref = collection.doc(id);
      const snapshot = await ref.get();
      if (!snapshot.exists) return res.status(404).json({ error: 'Contato não encontrado.' });
      if (!snapshot.data()?.whatsappClickedAt) {
        await ref.update({ whatsappClickedAt: new Date().toISOString() });
      }
      return res.status(200).json({ ok: true });
    } catch {
      return res.status(503).json({ error: 'Não foi possível atualizar o contato.' });
    }
  }

  const source = text(body?.source) === 'homepage_modal' ? 'homepage_modal' : 'contact_page';
  const companyName = text(body?.companyName).slice(0, 100);
  const segment = text(body?.segment).slice(0, 100);
  const website = text(body?.website).slice(0, 300);
  const name = text(body?.name).slice(0, 100) || companyName;
  const email = text(body?.email);
  const rawWhatsApp = text(body?.whatsapp);
  const whatsapp = rawWhatsApp.length <= 24 ? normalizeBrazilianWhatsApp(rawWhatsApp) : '';
  if (!isContactId(id)) {
    return res.status(400).json({ error: 'Envio inválido. Recarregue a página e tente novamente.' });
  }
  const validEmail = email.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email);
  if (name.length < 2 || /[\u0000-\u001f\u007f]/.test(name) ||
      (source === 'contact_page' && !validEmail) ||
      (source === 'homepage_modal' && email && !validEmail) ||
      !whatsapp) {
    return res.status(400).json({ error: 'Confira o nome, e-mail (quando solicitado) e número de WhatsApp com DDD.' });
  }
  // On /contato this hidden field is a honeypot. The homepage modal uses it as a real optional field.
  if (source === 'contact_page' && website) {
    return res.status(400).json({ error: 'Não foi possível enviar seu contato. Recarregue a página e tente novamente.' });
  }

  const campaign: ContactCampaign = {};
  for (const key of CONTACT_CAMPAIGN_KEYS) {
    const value = text(body?.campaign?.[key]);
    if (value) campaign[key] = value.slice(0, 200);
  }

  const createdAt = new Date().toISOString();
  const record = {
    name,
    email,
    whatsapp,
    companyName,
    segment,
    website,
    source,
    campaign,
    createdAt,
  };

  try {
    const collection = getFirestoreAdmin().collection('siteContacts');
    const contact = collection.doc(id);
    let shouldNotify = true;
    try {
      await contact.create(record);
    } catch (error) {
      if ((error as { code?: number })?.code !== 6) throw error;
      // A retry after a lost response may have already committed this request.
      const saved = (await contact.get()).data();
      if (saved?.name !== name || saved.email !== email || saved.whatsapp !== whatsapp) {
        return res.status(409).json({ error: 'Tente enviar seu contato novamente.' });
      }
      shouldNotify = !saved?.emailNotificationSentAt;
    }

    // Mirror the saved public form into the owner's normal CRM Kanban.
    try {
      const ownerEmail = (process.env.ATLAS_CONTACT_OWNER_EMAIL || 'samuelfsc89@gmail.com').trim().toLowerCase();
      await upsertSiteContactToCrm(ownerEmail, id, record);
    } catch (error) {
      console.error('[Contato] Lead salvo, mas a sincronização com o CRM falhou.', error instanceof Error ? error.name : 'unknown');
    }

    let emailSent = false;
    if (shouldNotify) {
      try {
        emailSent = await sendLeadNotification({ id, ...record });
        await contact.set({
          emailNotificationStatus: emailSent ? 'sent' : 'not_configured',
          ...(emailSent ? { emailNotificationSentAt: new Date().toISOString() } : {}),
        }, { merge: true });
      } catch {
        await contact.set({ emailNotificationStatus: 'failed', emailNotificationFailedAt: new Date().toISOString() }, { merge: true }).catch(() => undefined);
      }
    }
    return res.status(200).json({ ok: true, emailSent });
  } catch {
    console.error('[Contato] Falha ao gravar ou notificar novo lead.');
    return res.status(503).json({ error: 'Não conseguimos salvar seu contato agora. Tente novamente em instantes.' });
  }
}
