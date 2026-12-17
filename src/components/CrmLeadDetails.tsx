import { useEffect, useRef, type ReactNode } from 'react';
import { Award, Bot, Edit2, ExternalLink, Mail, MessageCircle, X } from 'lucide-react';
import type { Lead } from '../types';
import { formatLeadPhone, getLeadWhatsAppUrl } from '../lib/crmWhatsApp';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });

function formatDate(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateFormat.format(date);
}

function siteHref(value: string) {
  const url = /^https?:\/\//i.test(value) ? value : 'https://' + value;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
  } catch {
    return '';
  }
}

function Field({ label, value, children }: { label: string; value?: string; children?: ReactNode }) {
  if (!children && !value?.trim()) return null;
  return (
    <div className="space-y-0.5 min-w-0">
      <dt className="text-[9px] uppercase font-mono font-bold text-gray-500">{label}</dt>
      <dd className="text-xs text-white break-words">{children ?? value}</dd>
    </div>
  );
}

function WebsiteValue({ value }: { value: string }) {
  const href = siteHref(value);
  // Links from Instagram carry long tracking parameters; show only the address itself.
  const label = href ? (() => { const url = new URL(href); return (url.host + url.pathname).replace(/\/$/, ''); })() : value;
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" title={value} className="inline-flex items-center gap-1 text-[#E2B755] hover:underline break-all">{label}<ExternalLink className="w-3 h-3 shrink-0" /></a>
    : <>{value}</>;
}

interface Props {
  lead: Lead;
  onClose: () => void;
  onEdit: () => void;
  onCopilot: () => void;
  onAudit: () => void;
}

export default function CrmLeadDetails({ lead, onClose, onEdit, onCopilot, onAudit }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const whatsappUrl = getLeadWhatsAppUrl(lead);
  const form = lead.siteForm;
  const campaign = form ? Object.entries(form.campaign || {}).filter(([, value]) => value) : [];
  const location = [lead.city, lead.state].filter(Boolean).join(' / ');

  const closeHandler = useRef(onClose);
  closeHandler.current = onClose;

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeHandler.current(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lead.id]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="crm-lead-details-title"
        onClick={event => event.stopPropagation()}
        className="bg-gray-950 border border-gray-900 rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-6 max-h-[90vh] overflow-y-auto relative text-left shadow-2xl"
      >
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Fechar detalhes do lead"
          className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors">
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1 pr-8">
          <span className="text-emerald-400 font-mono text-[9px] font-bold uppercase tracking-wider block">
            {lead.status} · {lead.source === 'site-form' ? 'Veio do site da Atlas' : 'Lead do CRM'}
          </span>
          <h3 id="crm-lead-details-title" className="text-white text-lg font-bold font-display break-words">{lead.companyName}</h3>
          {(lead.segment || location) && (
            <p className="text-xs text-gray-400">{[lead.segment, location].filter(Boolean).join(' · ')}</p>
          )}
        </div>

        {whatsappUrl ? (
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"
            className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-black transition-colors hover:bg-emerald-400">
            <span className="inline-flex items-center gap-2"><MessageCircle className="h-4 w-4" />Chamar no WhatsApp</span>
            <span className="whitespace-nowrap font-medium text-black/70">{formatLeadPhone(lead.whatsapp || lead.phone)}</span>
          </a>
        ) : (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            Este lead não tem um WhatsApp válido. Clique em Editar para corrigir o número.
          </p>
        )}

        {form && (
          <section className="space-y-3 rounded-xl border border-gray-800 p-4" aria-labelledby="crm-lead-form-title">
            <div className="flex items-center justify-between gap-2">
              <h4 id="crm-lead-form-title" className="text-sm font-semibold text-white">O que ele preencheu no site</h4>
              <span className="text-[10px] text-gray-500">{formatDate(form.createdAt)}</span>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Nome" value={form.name} />
              <Field label="Empresa" value={form.companyName} />
              <Field label="Ramo" value={form.segment} />
              <Field label="WhatsApp" value={formatLeadPhone(form.whatsapp)} />
              <Field label="E-mail">{form.email
                ? <a href={`mailto:${form.email}`} className="inline-flex items-center gap-1 text-[#E2B755] hover:underline break-all"><Mail className="w-3 h-3 shrink-0" />{form.email}</a>
                : <span className="text-gray-500">Não informou</span>}</Field>
              <Field label="Site atual">{form.website ? <WebsiteValue value={form.website} /> : <span className="text-gray-500">Não tem / não informou</span>}</Field>
              <Field label="Onde preencheu" value={form.source === 'homepage_modal' ? 'Formulário da página inicial' : 'Página de contato'} />
              <Field label="Abriu o WhatsApp da Atlas?">
                {form.whatsappClickedAt
                  ? <span className="text-emerald-400">Sim, em {formatDate(form.whatsappClickedAt)}</span>
                  : <span className="text-amber-300">Não — vale chamar você</span>}
              </Field>
            </dl>
            {campaign.length > 0 && (
              <p className="text-[10px] text-gray-500 break-words">
                Campanha: {campaign.map(([key, value]) => `${key.replace('utm_', '')}: ${value}`).join(' · ')}
              </p>
            )}
          </section>
        )}

        <section className="space-y-3" aria-labelledby="crm-lead-data-title">
          <h4 id="crm-lead-data-title" className="text-sm font-semibold text-white">{form ? 'Dados no CRM' : 'Dados do lead'}</h4>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Responsável" value={lead.responsible === 'Não informado' ? '' : lead.responsible} />
            <Field label="Telefone" value={lead.phone && lead.phone !== lead.whatsapp ? formatLeadPhone(lead.phone) : ''} />
            {!form && <Field label="WhatsApp" value={lead.whatsapp ? formatLeadPhone(lead.whatsapp) : ''} />}
            {(!form || lead.email !== form.email) && <Field label="E-mail" value={lead.email} />}
            {lead.website && (!form || lead.website !== form.website) && <Field label="Site"><WebsiteValue value={lead.website} /></Field>}
            <Field label="Instagram" value={lead.instagram} />
            <Field label="Google" >{lead.googleProfile ? <WebsiteValue value={lead.googleProfile} /> : undefined}</Field>
            <Field label="Próxima ação" value={lead.nextAction} />
            <Field label="Último contato" value={formatDate(lead.lastContact) || lead.lastContact} />
            <Field label="Chance de fechar" value={`${lead.closeProbability}%`} />
            <Field label="Atlas Score" value={lead.atlasScore === null ? '' : `${lead.atlasScore}/100`} />
            <Field label="Entrou no CRM" value={formatDate(lead.createdAt)} />
          </dl>
          {lead.notes && (
            <div className="space-y-0.5">
              <p className="text-[9px] uppercase font-mono font-bold text-gray-500">Observações</p>
              <p className="text-xs text-gray-300 whitespace-pre-wrap break-words">{lead.notes}</p>
            </div>
          )}
          {lead.aiMemory && (
            <div className="space-y-0.5">
              <p className="text-[9px] uppercase font-mono font-bold text-gray-500">Memória da IA</p>
              <p className="text-xs text-gray-300 whitespace-pre-wrap break-words">{lead.aiMemory}</p>
            </div>
          )}
        </section>

        <div className="pt-4 border-t border-gray-900 flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={onCopilot} className="px-3 py-2 bg-gray-900 hover:bg-[#E2B755] hover:text-black text-gray-300 rounded-lg text-xs flex items-center gap-1.5 transition-colors">
            <Bot className="w-3.5 h-3.5" /> Copilot
          </button>
          <button type="button" onClick={onAudit} className="px-3 py-2 bg-gray-900 hover:bg-emerald-500 hover:text-black text-gray-300 rounded-lg text-xs flex items-center gap-1.5 transition-colors">
            <Award className="w-3.5 h-3.5" /> Auditar Score
          </button>
          <button type="button" onClick={onEdit} className="px-4 py-2 bg-white text-black font-semibold text-xs rounded-lg hover:bg-gray-200 flex items-center gap-1.5">
            <Edit2 className="w-3.5 h-3.5" /> Editar
          </button>
        </div>
      </div>
    </div>
  );
}
