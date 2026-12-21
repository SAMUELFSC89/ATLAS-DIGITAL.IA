import { useEffect, useRef, useState } from 'react';
import { getAdConsent, loadChatGptPixel, setAdConsent } from '../lib/chatgptAds';

const OPEN_EVENT = 'atlas:preferencias-cookies';

/** Reabre o aviso para o visitante mudar a escolha. */
export function openCookiePreferences() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

// Os dois botões têm o mesmo destaque: recusar precisa ser tão fácil quanto aceitar (LGPD).
const buttonClass = 'min-h-12 flex-1 rounded-full border border-white/30 px-4 text-base font-semibold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

export default function CookieNotice() {
  const [open, setOpen] = useState(() => getAdConsent() === null);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadChatGptPixel();
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  useEffect(() => {
    if (open) card.current?.focus();
  }, [open]);

  if (!open) return null;

  const choose = (accepted: boolean) => {
    setAdConsent(accepted);
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div
        ref={card}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="aviso-cookies-titulo"
        className="w-full max-w-md rounded-2xl border border-white/15 bg-[#161616] p-6 text-white shadow-2xl shadow-black/60 outline-none"
      >
        <h2 id="aviso-cookies-titulo" className="text-lg font-semibold">Cookies</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/80">
          Usamos cookies do Google, da OpenAI e da Meta para saber quais anúncios trazem contatos. Se aceitar, os dados do formulário podem ser enviados à OpenAI de forma codificada.
        </p>
        <div className="mt-5 flex gap-3">
          <button type="button" onClick={() => choose(false)} className={buttonClass}>Recusar</button>
          <button type="button" onClick={() => choose(true)} className={buttonClass}>Aceitar</button>
        </div>
      </div>
    </div>
  );
}
