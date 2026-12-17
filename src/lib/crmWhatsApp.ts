import type { Lead } from '../types';

/** wa.me link with a first message that fits how the lead reached the Atlas. */
export function getLeadWhatsAppUrl(lead: Lead): string {
  const rawNumber = lead.whatsapp?.trim() || lead.phone?.trim() || '';
  const digits = rawNumber.replace(/\D/g, '');
  const phone = digits.length === 10 || digits.length === 11 ? '55' + digits : digits;
  if (!/^55\d{10,11}$/.test(phone)) return '';

  const company = lead.companyName?.trim() || 'sua empresa';
  const segment = lead.segment?.trim();
  const businessContext = segment ? `, do segmento de ${segment}` : '';
  const firstName = (lead.siteForm?.name || lead.responsible || '').trim().split(/\s+/)[0];
  const greeting = firstName && firstName !== 'Não' ? `Olá, ${firstName}, tudo bem?` : 'Olá, tudo bem?';
  const message = lead.source === 'site-form'
    ? `${greeting} Aqui é da Atlas Digital!

Recebemos seu cadastro pelo nosso site solicitando uma análise gratuita para o site da ${company}${businessContext}.

Quero entender um pouco melhor o seu negócio e mostrar como um site profissional pode apresentar seus serviços e facilitar o contato de novos clientes.

Podemos conversar por aqui?`
    : `${greeting} Aqui é da Atlas Digital!

Estou entrando em contato para conversar sobre a presença digital da ${company}${businessContext}.

Quero entender o que você precisa e apresentar como um site profissional pode ajudar sua empresa a mostrar seus serviços e receber contatos de novos clientes. Podemos conversar por aqui?`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

/** Shows +55 (51) 99999-9999 for Brazilian numbers, otherwise the number as saved. */
export function formatLeadPhone(value: string): string {
  const digits = value.replace(/\D/g, '');
  const national = digits.startsWith('55') && (digits.length === 12 || digits.length === 13) ? digits.slice(2) : '';
  if (!national) return value.trim();
  const area = national.slice(0, 2);
  const rest = national.slice(2);
  return `+55 (${area}) ${rest.slice(0, rest.length - 4)}-${rest.slice(-4)}`;
}
