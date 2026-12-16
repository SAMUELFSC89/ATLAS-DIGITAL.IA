import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Check, ArrowRight, MessageCircle, AlertCircle, Building2, CheckCircle2, Star } from 'lucide-react';
import { CONTACT_CAMPAIGN_KEYS, normalizeBrazilianWhatsApp } from '../lib/contact';

interface InteractiveContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  prefilledSubject?: string;
}

const segmentExamples = [
  'Comércio e varejo', 'Restaurante', 'Clínica', 'Educação', 'Serviços profissionais',
  'Tecnologia', 'Indústria', 'Marmoraria', 'Vidraçaria', 'Energia Solar', 'Móveis Planejados',
];

export default function InteractiveContactModal({ isOpen, onClose, prefilledSubject }: InteractiveContactModalProps) {
  const [step, setStep] = useState<number>(1);
  const [segment, setSegment] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [website, setWebsite] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [success, setSuccess] = useState<boolean>(false);
  const [savedLeadId, setSavedLeadId] = useState<string | null>(null);

  // Reset state when modal is opened/closed
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setError('');
      setSuccess(false);
      setSavedLeadId(null);
      setSegment(segmentExamples.find(example => example === prefilledSubject) ?? '');
    }
  }, [isOpen, prefilledSubject]);

  const handleNextStep = () => {
    if (step === 1 && !segment.trim()) {
      setError('Informe o ramo da sua empresa.');
      return;
    }
    if (step === 2 && !companyName.trim()) {
      setError('Por favor, preencha o nome da sua empresa.');
      return;
    }
    setError('');
    setStep(prev => prev + 1);
  };

  const handlePrevStep = () => {
    setError('');
    setStep(prev => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim() || !normalizeBrazilianWhatsApp(phone)) {
      setError('Informe um WhatsApp válido com DDD.');
      return;
    }
    if (!segment.trim() || !companyName.trim()) {
      setError('Preencha o ramo e o nome da empresa.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const id = crypto.randomUUID();
      const search = new URLSearchParams(window.location.search);
      const campaign = Object.fromEntries(CONTACT_CAMPAIGN_KEYS.flatMap(key => {
        const value = search.get(key);
        return value ? [[key, value.slice(0, 200)]] : [];
      }));
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          source: 'homepage_modal',
          name: companyName.trim(),
          companyName: companyName.trim(),
          segment: segment.trim(),
          whatsapp: phone.trim(),
          website: website.trim(),
          campaign,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await response.json();
      if (!response.ok || result?.ok !== true) {
        throw new Error(result?.error || 'Não foi possível salvar seu contato. Tente novamente.');
      }
      setSavedLeadId(id);
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar seu contato. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  // WhatsApp redirection url
  const getWhatsAppURL = () => {
    const message = [
      'Olá, Atlas Digital! Gostaria de solicitar uma análise gratuita para o site da minha empresa.',
      '',
      `Empresa: ${companyName.trim()}`,
      `Ramo: ${segment.trim()}`,
      `WhatsApp: ${phone.trim()}`,
      `Site atual: ${website.trim() || 'Não possui'}`,
      prefilledSubject && prefilledSubject !== segment.trim() ? `Assunto: ${prefilledSubject}` : '',
    ].join('\n');

    return `https://wa.me/5551994578544?text=${encodeURIComponent(message)}`;
  };

  const markWhatsAppClick = () => {
    if (!savedLeadId) return;
    void fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'whatsapp-click', id: savedLeadId }),
      keepalive: true,
    }).catch(() => undefined);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          
          {/* Backdrop Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#090d16]/80 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', duration: 0.5 }}
            className="relative w-full max-w-lg bg-[#121214] border border-zinc-800 rounded-2xl shadow-2xl p-6 md:p-8 overflow-hidden z-10"
          >
            {/* Background Accent Gradients */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-[#E2B755] opacity-[0.03] rounded-full blur-3xl pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-600 opacity-[0.03] rounded-full blur-3xl pointer-events-none" />

            {/* Header */}
            <div className="flex justify-between items-center mb-6">
              <div>
                <span className="text-[9px] text-[#E2B755] uppercase tracking-widest font-mono font-bold">Diagnóstico Exclusivo</span>
                <h3 className="text-lg font-bold text-white font-display">Solicitar Análise Gratuita</h3>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg bg-gray-900 border border-zinc-800 text-gray-400 hover:text-white transition-colors"
                id="close-modal-btn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Success State */}
            {success ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-6 space-y-4"
              >
                <div className="w-16 h-16 bg-green-950 text-green-400 rounded-full flex items-center justify-center mx-auto border border-green-800 shadow-lg">
                  <CheckCircle2 className="w-10 h-10 animate-bounce" />
                </div>
                
                <div className="space-y-1">
                  <h4 className="text-xl font-bold text-white font-display">Análise Solicitada!</h4>
                  <p className="text-xs text-gray-400 max-w-sm mx-auto leading-relaxed">
                    Excelente escolha. Para acelerar o agendamento da sua conversa e receber seu protótipo inicial com prioridade, clique no botão do WhatsApp abaixo.
                  </p>
                </div>

                <div className="bg-[#0B0B0E] border border-zinc-800 rounded-xl p-3 text-left max-w-sm mx-auto">
                  <div className="flex items-center gap-1.5 text-[#E2B755] font-bold text-[10px] uppercase font-mono mb-1">
                    <Star className="w-3 h-3 text-[#E2B755] fill-[#E2B755]" />
                    Próximo Passo
                  </div>
                  <p className="text-[10px] text-gray-400 leading-tight">
                    Nossa equipe de especialistas da <strong>Atlas Digital</strong> irá analisar as palavras-chave do seu setor e criar um wireframe prévio. Clique para falar com o arquiteto de software.
                  </p>
                </div>

                <div className="flex flex-col gap-2 pt-2 max-w-sm mx-auto">
                  <a
                    href={getWhatsAppURL()}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={markWhatsAppClick}
                    className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-6 rounded-xl flex items-center justify-center gap-2 transition-all hover:scale-105 shadow-lg shadow-green-950/30"
                  >
                    <MessageCircle className="w-4 h-4 fill-white" />
                    Iniciar Conversa no WhatsApp
                  </a>
                  <button
                    onClick={onClose}
                    className="text-[11px] text-gray-500 hover:text-gray-400 transition-colors py-1"
                  >
                    Fechar Janela
                  </button>
                </div>
              </motion.div>
            ) : (
              // Form Steps
              <div>
                {/* Progress Indicators */}
                <div className="w-full h-1 bg-gray-950 rounded-full mb-6 overflow-hidden flex">
                  <div 
                    className="bg-[#E2B755] transition-all duration-300 h-full"
                    style={{ width: `${(step / 3) * 100}%` }}
                  />
                </div>

                {/* Step contents */}
                <div className="min-h-[160px]">
                  {error && (
                    <div className="mb-4 p-3 bg-red-950/40 border border-red-900/50 rounded-xl text-red-400 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <AnimatePresence mode="wait">
                    
                    {/* STEP 1: Segment */}
                    {step === 1 && (
                      <motion.div
                        key="modal-step-1"
                        initial={{ opacity: 0, x: 15 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -15 }}
                        className="space-y-3"
                      >
                        <label htmlFor="analysis-business-segment" className="block text-xs font-semibold text-gray-300">
                          Qual é o ramo da sua empresa?
                        </label>
                        <input
                          id="analysis-business-segment"
                          list="analysis-business-segment-examples"
                          type="text"
                          maxLength={100}
                          value={segment}
                          onChange={event => { setSegment(event.target.value); setError(''); }}
                          placeholder="Ex.: pet shop, contabilidade ou loja de roupas"
                          aria-describedby="analysis-business-segment-help"
                          className="w-full rounded-xl border border-zinc-800 bg-[#0B0B0E] px-4 py-2.5 text-sm text-white focus:border-[#E2B755] focus:outline-none"
                        />
                        <datalist id="analysis-business-segment-examples">
                          {segmentExamples.map(example => <option key={example} value={example} />)}
                        </datalist>
                        <p id="analysis-business-segment-help" className="text-xs text-gray-400">
                          Digite seu ramo ou escolha uma sugestão.
                        </p>
                      </motion.div>
                    )}

                    {/* STEP 2: Company details */}
                    {step === 2 && (
                      <motion.div
                        key="modal-step-2"
                        initial={{ opacity: 0, x: 15 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -15 }}
                        className="space-y-4"
                      >
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-gray-300">
                            Nome da sua empresa:
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: Imperial Mármores e Granitos"
                            value={companyName}
                            onChange={(e) => {
                              setCompanyName(e.target.value);
                              setError('');
                            }}
                            className="w-full bg-[#0B0B0E] border border-zinc-800 rounded-xl py-2.5 px-4 text-xs text-white focus:outline-none focus:border-[#E2B755] transition-colors"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-gray-300">
                            Site atual (Se possuir - opcional):
                          </label>
                          <input
                            type="url"
                            placeholder="Ex.: www.suaempresa.com.br"
                            value={website}
                            onChange={(e) => setWebsite(e.target.value)}
                            className="w-full bg-[#0B0B0E] border border-zinc-800 rounded-xl py-2.5 px-4 text-xs text-white focus:outline-none focus:border-[#E2B755] transition-colors"
                          />
                        </div>
                      </motion.div>
                    )}

                    {/* STEP 3: Phone & Submit */}
                    {step === 3 && (
                      <motion.div
                        key="modal-step-3"
                        initial={{ opacity: 0, x: 15 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -15 }}
                        className="space-y-4"
                      >
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-gray-300 flex items-center gap-1">
                            Seu WhatsApp de contato (com DDD):
                          </label>
                          <input
                            type="tel"
                            required
                            placeholder="Ex: (11) 99999-9999"
                            value={phone}
                            onChange={(e) => {
                              setPhone(e.target.value);
                              setError('');
                            }}
                            className="w-full bg-[#0B0B0E] border border-zinc-800 rounded-xl py-2.5 px-4 text-xs text-white focus:outline-none focus:border-[#E2B755] transition-colors"
                          />
                        </div>

                        <div className="bg-gray-900/60 p-3 rounded-xl border border-zinc-800 text-[10px] text-gray-400 leading-relaxed flex items-start gap-2">
                          <Building2 className="w-4 h-4 text-[#E2B755] shrink-0" />
                          <span>
                            Sua privacidade está garantida. Seus dados serão usados exclusivamente por consultores da <strong>Atlas Digital</strong> para formular o seu diagnóstico técnico.
                          </span>
                        </div>
                      </motion.div>
                    )}

                  </AnimatePresence>
                </div>

                {/* Footer buttons */}
                <div className="flex justify-between items-center mt-8 pt-4 border-t border-zinc-800">
                  <div>
                    {step > 1 && (
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        className="text-xs text-gray-400 hover:text-white transition-colors py-2"
                      >
                        Voltar
                      </button>
                    )}
                  </div>
                  <div>
                    {step < 3 ? (
                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="bg-gray-900 hover:bg-gray-800 border border-zinc-800 text-white text-xs font-semibold py-2.5 px-5 rounded-xl flex items-center gap-1 hover:scale-105 transition-all"
                      >
                        Avançar
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="bg-[#E2B755] text-[#0B0B0E] text-xs font-black py-2.5 px-6 rounded-xl flex items-center gap-1 hover:scale-105 disabled:opacity-50 disabled:scale-100 transition-all shadow-lg shadow-[#e2b7551e]"
                      >
                        {submitting ? 'Processando...' : 'Finalizar Solicitação'}
                        {!submitting && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
