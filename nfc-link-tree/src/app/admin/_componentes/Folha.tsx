"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { botaoPerigo, botaoPrimario, botaoSecundario } from "./estilos";

type Props = {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  descricao?: string;
  children: ReactNode;
};

// Painel modal: folha presa à borda inferior no celular e caixa centralizada a
// partir de md. Usa <dialog> nativo com showModal(), que já prende o foco,
// fecha com Esc e deixa o resto da página inerte.
export default function Folha({ aberta, aoFechar, titulo, descricao, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const idDescricao = useId();

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (aberta && !dialogo.open) dialogo.showModal();
    if (!aberta && dialogo.open) dialogo.close();
  }, [aberta]);

  return (
    <dialog
      ref={ref}
      onClose={aoFechar}
      // O conteúdo ocupa a caixa inteira: um clique no próprio <dialog> só pode
      // ter vindo do fundo escurecido, e fecha a folha.
      onClick={(event) => {
        if (event.target === event.currentTarget) ref.current?.close();
      }}
      aria-labelledby={idTitulo}
      aria-describedby={descricao ? idDescricao : undefined}
      className="entrar m-0 mt-auto w-full max-w-none rounded-t-3xl border border-white/10 bg-[#0C111D] p-0 text-white backdrop:bg-black/60 md:m-auto md:max-w-md md:rounded-3xl"
    >
      <div className="flex flex-col gap-4 px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-5">
        <div className="flex flex-col gap-1">
          <h2 id={idTitulo} className="text-base font-semibold tracking-tight">
            {titulo}
          </h2>
          {descricao && (
            <p id={idDescricao} className="text-sm text-slate-400">
              {descricao}
            </p>
          )}
        </div>
        {children}
      </div>
    </dialog>
  );
}

// Fileira Cancelar/Confirmar de uma confirmação: no celular o botão de confirmar
// fica em cima, perto do polegar; no desktop, à direita.
export function BotoesConfirmar({
  rotulo,
  perigo = false,
  aoCancelar,
  aoConfirmar,
}: {
  rotulo: string;
  perigo?: boolean;
  aoCancelar: () => void;
  aoConfirmar: () => void;
}) {
  return (
    <div className="flex flex-col-reverse gap-2 md:flex-row md:justify-end">
      <button type="button" onClick={aoCancelar} className={botaoSecundario}>
        Cancelar
      </button>
      <button type="button" onClick={aoConfirmar} className={perigo ? botaoPerigo : botaoPrimario}>
        {rotulo}
      </button>
    </div>
  );
}
