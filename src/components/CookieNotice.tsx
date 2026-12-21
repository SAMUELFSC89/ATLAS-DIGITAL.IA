import { useEffect, useState } from 'react';
import { getAdConsent, loadChatGptPixel, setAdConsent } from '../lib/chatgptAds';

const OPEN_EVENT = 'atlas:preferencias-cookies';

/** Reabre o aviso para o visitante mudar a escolha. */
export function openCookiePreferences() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const buttonClass = 'min-h-11 flex-1 rounded-full border border-white/30 px-4 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

export default function CookieNotice() {
  const [open, setOpen] = useState(() => getAdConsent() === null);

  useEffect(() => {
    loadChatGptPixel();
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  if (!open) return null;

  const choose = (accepted: boolean) => {
    setAdConsent(accepted);
    setOpen(false);
  };

  return (
    <section
      aria-label="Aviso de cookies"
      className="fixed bottom-5 left-4 right-22 z-40 max-w-sm rounded-2xl border border-white/15 bg-[#161616] p-4 text-white shadow-2xl shadow-black/50 md:bottom-8 md:left-8"
    >
      <p className="text-sm leading-relaxed text-white/80">
        Usamos cookies do Google, da OpenAI e da Meta para saber quais anúncios trazem contatos. Se aceitar, os dados do formulário podem ser enviados à OpenAI de forma codificada.
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => choose(false)} className={buttonClass}>Recusar</button>
        <button type="button" onClick={() => choose(true)} className={buttonClass}>Aceitar</button>
      </div>
    </section>
  );
}
