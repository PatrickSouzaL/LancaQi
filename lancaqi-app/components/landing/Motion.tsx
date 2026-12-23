"use client";

import { useEffect, useRef, useState } from "react";
import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import * as m from "motion/react-m";

/**
 * Contexto de animação da landing. `reducedMotion="user"` troca deslocamento por nada
 * quando a pessoa pede menos movimento no sistema; `strict` impede importar o pacote
 * completo por engano. As seções continuam Server Components: entram como `children`.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

/**
 * `true` enquanto o elemento está abaixo da tela. Começa em `false`: o HTML do servidor
 * sai visível, então quem não executa JavaScript lê a página inteira, e nada que já
 * apareceu na tela some para reaparecer.
 */
function useAbaixoDaTela<T extends Element>() {
  const ref = useRef<T>(null);
  const [abaixo, setAbaixo] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observador = new IntersectionObserver(
      ([entrada]) => {
        const esconder =
          !entrada.isIntersecting && entrada.boundingClientRect.top > 0;
        setAbaixo(esconder);
        if (!esconder) observador.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  return [ref, abaixo] as const;
}

/** Revela o bloco quando ele entra na tela, uma vez. Anima só opacidade e posição. */
export function Reveal({
  children,
  atraso = 0,
  className,
}: {
  children: React.ReactNode;
  /** Em segundos, para escalonar itens vizinhos. */
  atraso?: number;
  className?: string;
}) {
  const [ref, abaixo] = useAbaixoDaTela<HTMLDivElement>();
  return (
    <m.div
      ref={ref}
      initial={false}
      animate={abaixo ? { opacity: 0, y: 20 } : { opacity: 1, y: 0 }}
      transition={
        abaixo ? { duration: 0 } : { duration: 0.5, delay: atraso, ease: [0.22, 1, 0.36, 1] }
      }
      className={className}
    >
      {children}
    </m.div>
  );
}

/** Linha tracejada que se desenha da esquerda para a direita ao entrar na tela. */
export function LinhaDeRota({ className }: { className?: string }) {
  const [ref, abaixo] = useAbaixoDaTela<HTMLDivElement>();
  return (
    <div ref={ref} aria-hidden className={className}>
      <div className="relative overflow-hidden">
        <div className="border-t-2 border-dashed border-primary/45" />
        {/* Cobre a linha e desliza para fora: só transform, sem distorcer o tracejado. */}
        <m.div
          initial={false}
          animate={{ x: abaixo ? "0%" : "101%" }}
          transition={abaixo ? { duration: 0 } : { duration: 1.1, delay: 0.15, ease: "easeInOut" }}
          className="absolute inset-0 bg-card"
        />
      </div>
    </div>
  );
}
