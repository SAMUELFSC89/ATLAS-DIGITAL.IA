"use client";

// Baseado em "hero-3" de Ravi Katiyar (@ravikatiyar162) (21st.dev), licença MIT: https://21st.dev/@ravikatiyar162/components/hero-3
// Textos traduzidos para português e adaptado pelo Integra Sites. O aviso de licença está em THIRD_PARTY_NOTICES.md.
import React, { useEffect, useRef } from "react";
import { deslizar } from "../ritmo";
import { motion } from "motion/react";
const cn = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ")

// Propriedades do componente
interface HeroCarrosselDeImagensProps {
  tagline: string;
  title: React.ReactNode;
  description: string;
  ctaText: string;
  images: string[];
  className?: string;
}

// Botão de ação reutilizável
const ActionButton = ({ children }: { children: React.ReactNode }) => (
  <motion.button
    whileHover={{ scale: 1.05 }}
    whileTap={{ scale: 0.95 }}
    className="mt-8 px-8 py-3 rounded-full bg-red-500 text-white font-semibold shadow-lg transition-colors hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-opacity-75"
  >
    {children}
  </motion.button>
);

// O hero principal
export const HeroCarrosselDeImagens: React.FC<HeroCarrosselDeImagensProps> = ({
  tagline,
  title,
  description,
  ctaText,
  images,
  className,
}) => {
  // Variações de animação do texto
  const FADE_IN_ANIMATION_VARIANTS = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 100, damping: 20 } },
  };

  // Quatro cópias: a faixa anda uma cópia e recomeça, sem salto nem espaço vazio em telas largas
  const duplicatedImages = [...images, ...images, ...images, ...images];

  const faixa = useRef<HTMLDivElement>(null);
  useEffect(() => deslizar(faixa.current!, 4, () => (window.innerWidth < 768 ? 60 : 36), 1), []);

  return (
    <section
      className={cn(
        "relative w-full h-screen overflow-hidden bg-background flex flex-col items-center justify-center text-center px-4",
        className
      )}
    >
      <div className="z-10 flex flex-col items-center">
        {/* Selo */}
        <motion.div
          initial="hidden"
          animate="show"
          variants={FADE_IN_ANIMATION_VARIANTS}
          className="mb-4 inline-block rounded-full border border-border bg-card/85 px-4 py-1.5 text-sm font-medium text-muted-foreground"
        >
          {tagline}
        </motion.div>

        {/* Título */}
        <motion.h1
          initial="hidden"
          animate="show"
          variants={{
            hidden: {},
            show: {
              transition: {
                staggerChildren: 0.1,
              },
            },
          }}
          className="text-5xl md:text-7xl font-bold tracking-tighter text-foreground"
        >
          {typeof title === 'string' ? (
            title.split(" ").map((word, i) => (
              <motion.span
                key={i}
                variants={FADE_IN_ANIMATION_VARIANTS}
                className="inline-block"
              >
                {word}&nbsp;
              </motion.span>
            ))
          ) : (
            title
          )}
        </motion.h1>

        {/* Descrição */}
        <motion.p
          initial="hidden"
          animate="show"
          variants={FADE_IN_ANIMATION_VARIANTS}
          transition={{ delay: 0.5 }}
          className="mt-6 max-w-xl text-lg text-muted-foreground"
        >
          {description}
        </motion.p>

        {/* Botão de ação */}
        <motion.div
          initial="hidden"
          animate="show"
          variants={FADE_IN_ANIMATION_VARIANTS}
          transition={{ delay: 0.6 }}
        >
          <ActionButton>{ctaText}</ActionButton>
        </motion.div>
      </div>

      {/* Faixa de imagens em movimento */}
      <div className="absolute bottom-0 left-0 w-full h-1/3 md:h-2/5 [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_80%,transparent)]">
        <div ref={faixa} className="animate-carrossel flex w-max will-change-transform">
          {duplicatedImages.map((src, index) => (
            <div
              key={index}
              className="relative mr-4 aspect-[3/4] h-48 md:h-64 flex-shrink-0"
              style={{
                rotate: `${(index % 2 === 0 ? -2 : 5)}deg`,
              }}
            >
              <img
                src={src}
                alt={index < images.length ? `Imagem de exemplo ${index + 1}` : ''}
                decoding="async"
                className="w-full h-full object-cover rounded-2xl shadow-md"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HeroCarrosselDeImagens;
