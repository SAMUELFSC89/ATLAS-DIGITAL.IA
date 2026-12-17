export interface PortfolioItem {
  id: string;
  segment: 'Marmoraria' | 'Energia Solar' | 'Vidraçaria' | 'Esquadrias' | 'Coberturas' | 'Serralheria' | 'Móveis Planejados';
  title: string;
  subtitle: string;
  image: string;
  description: string;
  features: string[];
  livePreviewUrl?: string;
  whatsappMessage: string;
}

export interface ProblemItem {
  id: string;
  title: string;
  description: string;
  iconName: string;
}

export interface SolutionItem {
  id: string;
  title: string;
  description: string;
  iconName: string;
}

export interface StepItem {
  number: string;
  title: string;
  description: string;
  iconName: string;
}

export interface DifferentialItem {
  id: string;
  title: string;
  description: string;
  iconName: string;
}

export interface TestimonialItem {
  id: string;
  name: string;
  company: string;
  avatar: string;
  rating: number;
  text: string;
}

export interface LocalSearchPosition {
  query: string;
  position: number | null;
  resultsChecked: number | null;
  score: number | null;
  checkedAt: string;
}

export type AtlasCheckStatus = 'ok' | 'partial' | 'fail' | 'unmeasured';

/** Um item medido do Atlas Score, com o dado que justifica os pontos. */
export interface AtlasCheck {
  id: string;
  label: string;
  status: AtlasCheckStatus;
  points: number;
  maxPoints: number;
  /** O dado observado, por exemplo "Nota 4,6 com 97 avaliações". */
  evidence: string;
  /** O que fazer para ganhar os pontos que faltam. Vazio quando não há o que melhorar. */
  action: string;
}

export interface AtlasPillar {
  id: 'visibility' | 'reputation' | 'profile' | 'site';
  label: string;
  /** Pontos obtidos e possíveis considerando só os itens medidos. */
  points: number;
  measuredMaxPoints: number;
  maxPoints: number;
  checks: AtlasCheck[];
}

export interface AtlasAudit {
  /** 0 a 100, calculado apenas sobre os itens que foram medidos. Null quando nada foi medido. */
  overallScore: number | null;
  /** Percentual do índice que pôde ser medido nesta consulta. */
  coverage: number;
  pillars: AtlasPillar[];
  /** Itens com pontos a ganhar, do maior ganho para o menor. */
  recommendations: AtlasCheck[];
  competitors: {
    compared: number;
    medianRating: number | null;
    medianReviews: number | null;
  };
}

export interface AtlasScoreReport {
  companyName: string;
  city: string;
  profileUrl: string;
  website: string;
  phone: string;
  rating: number | null;
  reviewsCount: number;
  localSearch: LocalSearchPosition;
  audit?: AtlasAudit;
}

export type LeadStatus = 'Novo' | 'Contato' | 'Resposta' | 'Reunião' | 'Proposta' | 'Negociação' | 'Fechado' | 'Pós-venda';

/** Copy of what the visitor typed in the Atlas site form, kept on the CRM card. */
export interface LeadSiteForm {
  name: string;
  companyName: string;
  segment: string;
  website: string;
  email: string;
  whatsapp: string;
  source: 'homepage_modal' | 'contact_page';
  campaign: Partial<Record<'utm_source' | 'utm_medium' | 'utm_campaign' | 'utm_content' | 'utm_term', string>>;
  createdAt: string;
  whatsappClickedAt?: string;
}

export interface Lead {
  id: string;
  companyName: string;
  responsible: string;
  phone: string;
  whatsapp: string;
  email: string;
  city: string;
  state: string;
  country?: string;
  countryCode?: string;
  website: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  googleProfile: string;
  atlasScore: number | null;
  localPosition?: number | null;
  positionQuery?: string;
  positionCheckedAt?: string;
  status: LeadStatus;
  lastContact: string;
  nextAction: string;
  closeProbability: number; // percentage (0-100)
  notes: string;
  segment: string;
  createdAt: string;
  source?: string;
  siteForm?: LeadSiteForm;
  aiMemory?: string;
  aiPaused?: boolean;
  aiDraft?: { reply: string; memory: string; updatedAt: string } | null;
  statusSource?: 'manual' | 'whatsapp';
  statusUpdatedAt?: string;
}

export interface BlogArticle {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  category: 'SEO' | 'Google' | 'Marketing' | 'IA' | 'Vendas' | 'CRM' | 'Automação' | 'WhatsApp' | 'Captação de Clientes';
  readTime: string;
  date: string;
  image: string;
  slug: string;
  tags: string[];
}

export interface IntegrationConfig {
  id: string;
  name: string;
  status: 'connected' | 'disconnected' | 'configuring';
  category: 'Google' | 'Messaging' | 'Database' | 'Payment' | 'SEO/AI';
  icon: string;
  description: string;
  requiresOAuth: boolean;
}

export interface EmailMessage {
  id: string;
  from: string;
  fromEmail: string;
  subject: string;
  date: string;
  body: string;
  read: boolean;
  replied: boolean;
}

export interface WhatsAppChat {
  id: string;
  contactName: string;
  phone: string;
  lastMessage: string;
  lastMessageTime: string;
  messages: {
    id: string;
    sender: 'user' | 'client' | 'copilot-suggestion';
    text: string;
    timestamp: string;
    approved?: boolean;
  }[];
}



export type WhatsAppConfidence = 'confirmado' | 'provavel' | 'incerto' | '';

/** Empresa real encontrada pelo Radar de Mercado (Google Places + leitura do site). */
export interface RadarLead {
  id: string;
  companyName: string;
  segment: string;
  address: string;
  city: string;
  state: string;
  country?: string;
  countryCode?: string;
  phone: string;
  /** Somente dígitos em E.164 quando o número WhatsApp for conhecido. */
  whatsapp: string;
  whatsappConfidence: WhatsAppConfidence;
  whatsappLink: string;
  email: string;
  website: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  googleProfile: string;
  rating: number | null;
  reviewsCount: number;
  distanceKm: number | null;
  atlasScore: number;
  localPosition: number;
  positionQuery: string;
  positionCheckedAt: string;
  closeProbability: number;
  notes: string;
}
