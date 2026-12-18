/*
  Um só relógio para as animações contínuas da página (notas, carrossel e letreiro).
  Assim a tela é montada no máximo ~60x por segundo, com tudo no mesmo quadro. Em telas de
  120/144 Hz, animações soltas obrigavam a placa de vídeo a montar a tela inteira em dobro.
*/
type Passo = (dt: number, agora: number) => void;

const passos = new Set<Passo>();
let pedido = 0;
let ultimoDesenho = 0;
let ultimoQuadro = 0;
let intervalo = 1000 / 60;
let aoFicarLento: (() => boolean) | null = null;
let soma = 0;
let quadros = 0;

function medir(quadro: number) {
  // pausas longas são aba escondida, janela coberta ou carregamento, não lentidão
  if (quadro > 100) return;
  soma += quadro;
  if (++quadros < 60) return;
  const lento = soma / quadros > 22;
  soma = 0;
  quadros = 0;
  // primeiro baixa a nitidez das notas; só depois reduz o ritmo
  if (lento && !aoFicarLento?.()) intervalo = 1000 / 30;
}

function quadro(agora: number) {
  pedido = requestAnimationFrame(quadro);
  medir(agora - ultimoQuadro);
  ultimoQuadro = agora;
  if (agora - ultimoDesenho < intervalo - 3) return;
  const dt = Math.min(0.05, (agora - ultimoDesenho) / 1000);
  ultimoDesenho = agora;
  passos.forEach((passo) => passo(dt, agora));
}

export function animar(passo: Passo) {
  passos.add(passo);
  if (!pedido) {
    ultimoDesenho = ultimoQuadro = performance.now();
    pedido = requestAnimationFrame(quadro);
  }
  return () => {
    passos.delete(passo);
    if (!passos.size) {
      cancelAnimationFrame(pedido);
      pedido = 0;
    }
  };
}

/** Chamado quando a página não acompanha; devolve false quando não há mais o que aliviar. */
export function definirAlivio(alivio: (() => boolean) | null) {
  aoFicarLento = alivio;
}

/** Desliza uma faixa feita de cópias iguais, sem fim, só enquanto ela está na tela. */
export function deslizar(faixa: HTMLElement, copias: number, segundos: () => number, sentido: 1 | -1) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const passoPct = 100 / copias;
  let progresso = 0;
  let parar: (() => void) | null = null;
  const passo: Passo = (dt) => {
    progresso = (progresso + dt / segundos()) % 1;
    const x = sentido > 0 ? (progresso - 1) * passoPct : -progresso * passoPct;
    faixa.style.transform = `translate3d(${x}%, 0, 0)`;
  };
  passo(0, 0);
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) parar ||= animar(passo);
    else {
      parar?.();
      parar = null;
    }
  });
  io.observe(faixa.parentElement!);
  return () => {
    io.disconnect();
    parar?.();
  };
}
