import { lazy, Suspense, useState } from 'react';
import LegalModals, { type LegalDocType } from './components/LegalModals';
import { reloadIntoPortal, shouldOpenPortal } from './lib/chatgptAds';

// O App tem o portal, o CRM e as demais páginas: só é baixado quando alguém precisa dele.
const App = lazy(() => import('./App'));
const NovaHome = lazy(() => import('./home/NovaHome'));

// O anúncio do Google aponta para /criacao-de-site/diagnostico: abre a página nova, com WhatsApp direto e conversão medida.
const ENTRADAS_DA_HOME = ['', '/criacao-de-site', '/criacao-de-site/diagnostico'];
const naHome = ENTRADAS_DA_HOME.includes(window.location.pathname.replace(/\/$/, ''));

export default function Entrada() {
  const [abrirApp, setAbrirApp] = useState(() => !naHome || shouldOpenPortal());
  const [entrouPelaHome, setEntrouPelaHome] = useState(false);
  const [documentoLegal, setDocumentoLegal] = useState<LegalDocType>(null);
  const carregando = <div className="min-h-screen bg-[#0e0e0c]" />;

  if (abrirApp) return <Suspense fallback={carregando}><App iniciarNoPortal={entrouPelaHome} /></Suspense>;

  return (
    <>
      <Suspense fallback={carregando}>
        <NovaHome
          onEntrar={() => {
            if (reloadIntoPortal()) return;
            setEntrouPelaHome(true);
            setAbrirApp(true);
          }}
          onDocLegal={setDocumentoLegal}
        />
      </Suspense>
      <LegalModals activeDoc={documentoLegal} onClose={() => setDocumentoLegal(null)} />
    </>
  );
}
