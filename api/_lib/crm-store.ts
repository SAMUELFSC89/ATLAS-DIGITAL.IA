import { createHash } from 'node:crypto';
import { getFirestoreAdmin } from './db-helper.js';
import type { Lead, LeadSiteForm } from '../../src/types.js';
import { CRM_NEXT_ACTION, nextCrmStage, type CrmInteraction } from '../../src/lib/crmPipeline.js';

export const crmHash = (value: string) => createHash('sha256').update(value).digest('hex');

export function crmAccount(email: string) {
  return getFirestoreAdmin().collection('crmAccounts').doc(crmHash(email.trim().toLowerCase()));
}

export function crmPhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  const digits = value.replace(/\D/g, '');
  if (/^0/.test(digits)) return '';
  const local = !value.trim().startsWith('+') && (digits.length === 10 || digits.length === 11);
  return local ? '55' + digits : /^\d{8,15}$/.test(digits) ? digits : '';
}

export function leadContactKeys(lead: Pick<Lead, 'whatsapp' | 'phone'>): string[] {
  return [...new Set([crmPhone(lead.whatsapp), crmPhone(lead.phone)].filter(Boolean))];
}

export function leadContactQuery(account: ReturnType<typeof crmAccount>, keys: string[]) {
  return account.collection('leads').where('contactKeys', 'array-contains-any', keys).limit(2);
}

const formText = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0, max) : '';

/** The fields the visitor filled in, as shown in the CRM lead details. */
export function siteFormSnapshot(contact: Record<string, unknown>, phone: string): LeadSiteForm {
  const campaign: LeadSiteForm['campaign'] = {};
  const rawCampaign = contact.campaign && typeof contact.campaign === 'object' ? contact.campaign as Record<string, unknown> : {};
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const) {
    const value = formText(rawCampaign[key], 200);
    if (value) campaign[key] = value;
  }
  const form: LeadSiteForm = {
    name: formText(contact.name, 160),
    companyName: formText(contact.companyName, 160),
    segment: formText(contact.segment, 120),
    website: formText(contact.website, 300),
    email: formText(contact.email, 254),
    whatsapp: '+' + phone,
    source: contact.source === 'homepage_modal' ? 'homepage_modal' : 'contact_page',
    campaign,
    createdAt: formText(contact.createdAt, 40),
  };
  const clickedAt = formText(contact.whatsappClickedAt, 40);
  if (clickedAt) form.whatsappClickedAt = clickedAt;
  return form;
}

// Firestore returns map keys in its own order, so compare with sorted keys.
const stable = (value: unknown): string => value && typeof value === 'object' && !Array.isArray(value)
  ? '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stable((value as Record<string, unknown>)[key])).join(',') + '}'
  : JSON.stringify(value ?? null);
const sameForm = (a: unknown, b: LeadSiteForm) => stable(a) === stable(b);

function refreshSiteForm(
  tx: FirebaseFirestore.Transaction,
  ref: FirebaseFirestore.DocumentReference,
  lead: FirebaseFirestore.DocumentData | undefined,
  siteForm: LeadSiteForm,
  personName: string,
) {
  const patch: Record<string, unknown> = {};
  if (!sameForm(lead?.siteForm, siteForm)) patch.siteForm = siteForm;
  if (!lead?.responsible && personName) patch.responsible = personName;
  if (Object.keys(patch).length) tx.update(ref, patch);
}

/**
 * Makes every public site contact visible in the owner's normal CRM pipeline.
 * Matching by normalized phone prevents creating a second card for an existing prospect.
 */
export async function upsertSiteContactToCrm(
  email: string,
  contactId: string,
  contact: Record<string, unknown>,
): Promise<string | null> {
  const phone = crmPhone('+' + String(contact.whatsapp || ''));
  if (!phone || !contactId) return null;

  const db = getFirestoreAdmin();
  const account = crmAccount(email);
  const leads = account.collection('leads');
  const contactRef = db.collection('siteContacts').doc(contactId);
  const targetRef = leads.doc('site-' + contactId);
  const companyName = typeof contact.companyName === 'string' && contact.companyName.trim()
    ? contact.companyName.trim().slice(0, 160)
    : typeof contact.name === 'string' ? contact.name.trim().slice(0, 160) : '+' + phone;
  const segment = typeof contact.segment === 'string' ? contact.segment.trim().slice(0, 120) : '';
  const website = typeof contact.website === 'string' ? contact.website.trim().slice(0, 300) : '';
  const emailAddress = typeof contact.email === 'string' ? contact.email.trim().slice(0, 254) : '';
  const createdAt = typeof contact.createdAt === 'string' ? contact.createdAt : new Date().toISOString();
  const siteForm = siteFormSnapshot(contact, phone);
  const personName = siteForm.name && siteForm.name !== siteForm.companyName ? siteForm.name : '';
  const sourceNote = [
    'Lead captado pelo formulário do site da Atlas.',
    segment ? 'Ramo: ' + segment + '.' : '',
    website ? 'Site atual: ' + website + '.' : 'Não informou site atual.',
  ].filter(Boolean).join(' ');

  return db.runTransaction(async tx => {
    const [contactSnapshot, targetSnapshot] = await Promise.all([
      tx.get(contactRef),
      tx.get(targetRef),
    ]);
    const savedLeadId = contactSnapshot.data()?.crmLeadId;
    if (typeof savedLeadId === 'string') {
      const savedRef = leads.doc(savedLeadId);
      const savedSnapshot = savedLeadId === targetRef.id ? targetSnapshot : await tx.get(savedRef);
      if (savedSnapshot.exists) {
        // Fills the form copy on cards created before it existed and keeps the WhatsApp click current.
        refreshSiteForm(tx, savedRef, savedSnapshot.data(), siteForm, personName);
        return savedLeadId;
      }
    }
    if (targetSnapshot.exists) {
      refreshSiteForm(tx, targetRef, targetSnapshot.data(), siteForm, personName);
      tx.set(contactRef, { crmLeadId: targetRef.id, crmSyncedAt: new Date().toISOString() }, { merge: true });
      return targetRef.id;
    }

    const matches = await tx.get(leadContactQuery(account, [phone]));
    const existingMatch = matches.docs[0];
    if (existingMatch) {
      const existing = existingMatch.data();
      const patch: Record<string, unknown> = {
        email: existing.email || emailAddress,
        website: existing.website || website,
        segment: existing.segment || segment,
        notes: [String(existing.notes || '').trim(), sourceNote].filter(Boolean).join('\n').slice(0, 2000),
        siteForm,
      };
      if (!existing.responsible && personName) patch.responsible = personName;
      if (!existing.companyName || existing.companyName === '+' + phone) patch.companyName = companyName;
      if (!existing.phone) patch.phone = '+' + phone;
      if (!existing.whatsapp) patch.whatsapp = '+' + phone;
      tx.update(existingMatch.ref, patch);
      tx.set(contactRef, { crmLeadId: existingMatch.id, crmSyncedAt: new Date().toISOString() }, { merge: true });
      return existingMatch.id;
    }

    const data = {
      id: targetRef.id,
      companyName,
      responsible: personName,
      phone: '+' + phone,
      whatsapp: '+' + phone,
      email: emailAddress,
      city: '',
      state: '',
      country: 'Brasil',
      countryCode: 'BR',
      website,
      instagram: '',
      facebook: '',
      linkedin: '',
      googleProfile: '',
      atlasScore: null,
      status: 'Novo',
      lastContact: 'Não efetuado',
      nextAction: 'Retornar pelo WhatsApp',
      closeProbability: 0,
      notes: sourceNote,
      segment,
      createdAt,
      contactKeys: [phone],
      source: 'site-form',
      siteForm,
    };
    tx.create(targetRef, data);
    tx.set(contactRef, { crmLeadId: targetRef.id, crmSyncedAt: new Date().toISOString() }, { merge: true });
    return targetRef.id;
  });
}

/** One-time/periodic backfill so contacts captured before the CRM integration also become cards. */
export async function syncRecentSiteContactsToCrm(email: string): Promise<void> {
  const db = getFirestoreAdmin();
  const stateRef = db.collection('crmSyncState').doc('site-contacts-' + crmHash(email.trim().toLowerCase()));
  const now = Date.now();
  const claimed = await db.runTransaction(async tx => {
    const state = (await tx.get(stateRef)).data();
    if (typeof state?.leaseUntil === 'number' && state.leaseUntil > now) return false;
    tx.set(stateRef, { leaseUntil: now + 60000, startedAt: now }, { merge: true });
    return true;
  });
  if (!claimed) return;

  try {
    const snapshot = await db.collection('siteContacts').orderBy('createdAt', 'desc').limit(200).get();
    for (const doc of snapshot.docs) {
      await upsertSiteContactToCrm(email, doc.id, doc.data());
    }
    await stateRef.set({ leaseUntil: 0, lastSyncedAt: Date.now() }, { merge: true });
  } catch (error) {
    await stateRef.set({ leaseUntil: 0, lastFailedAt: Date.now() }, { merge: true }).catch(() => undefined);
    throw error;
  }
}

export async function recordCrmInteraction(email: string, event: CrmInteraction & {
  id: string; phone: string; name?: string; timestamp?: string; company?: string;
}): Promise<boolean> {
  const phone = crmPhone('+' + event.phone);
  if (!phone || !event.id) return false;
  const account = crmAccount(email);
  const eventRef = account.collection('events').doc(crmHash(event.id));
  const timestamp = Number(event.timestamp) * 1000;
  const at = new Date(timestamp > 0 && timestamp <= Date.now() + 60000 ? timestamp : Date.now()).toISOString();

  return getFirestoreAdmin().runTransaction(async (tx) => {
    if ((await tx.get(eventRef)).exists) return false;
    const matches = await tx.get(leadContactQuery(account, [phone]));
    // A shared phone is ambiguous. Keep the interaction from moving an unrelated lead.
    if (matches.size > 1) return false;
    const match = matches.docs[0];
    const leads = account.collection('leads');
    const phoneRef = leads.doc(crmHash(phone));
    const ref = match?.ref ?? ((await tx.get(phoneRef)).exists ? leads.doc() : phoneRef);
    const existing = match?.data() as (Lead & { lastCrmInteractionAt?: string }) | undefined;
    tx.create(eventRef, { at });
    if (existing?.lastCrmInteractionAt && at < existing.lastCrmInteractionAt) return false;
    const status = nextCrmStage(existing?.status ?? 'Novo', event);
    const stagePatch = !existing || status !== existing.status ? {
      status, statusSource: 'whatsapp', statusUpdatedAt: at, nextAction: CRM_NEXT_ACTION[status],
    } : {};
    const activity = {
      lastContact: at, lastCrmInteractionAt: at, ...stagePatch,
      lastInboundMessageId: event.direction === 'inbound' ? event.id : null, aiDraft: null,
    };
    if (existing) {
      tx.update(ref, activity);
    } else {
      const name = event.name?.trim().slice(0, 160) || '';
      tx.create(ref, {
        id: ref.id, companyName: event.company?.trim().slice(0, 160) || name || '+' + phone,
        responsible: name, phone: '+' + phone, whatsapp: '+' + phone, contactKeys: [phone],
        email: '', city: '', state: '', website: '', instagram: '', facebook: '', linkedin: '', googleProfile: '',
        atlasScore: null, closeProbability: 0, notes: '', segment: '', createdAt: at, ...activity,
      });
    }
    return true;
  });
}
