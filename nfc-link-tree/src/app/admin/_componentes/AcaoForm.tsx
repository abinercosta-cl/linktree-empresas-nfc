"use client";

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { EstadoAcao } from "@/lib/validacao";
import Folha, { BotoesConfirmar } from "./Folha";
import { caixaErro } from "./estilos";

type Props = {
  action: (estado: EstadoAcao, formData: FormData) => Promise<EstadoAcao>;
  children: ReactNode;
  className?: string;
  id?: string;
  // Limpa os campos após salvar com sucesso (formulários de "adicionar").
  limparAoSalvar?: boolean;
  // Pede confirmação antes de enviar (ações destrutivas), numa folha da própria
  // página em vez do confirm() do navegador.
  confirmar?: string;
  rotuloConfirmar?: string;
  // Botão de confirmar em vermelho: para ações que tiram algo do ar ou apagam.
  confirmarPerigo?: boolean;
  mensagemSucesso?: string;
  // Barra de ações ao fim do formulário. Quando existe, as mensagens de erro e de
  // sucesso aparecem dentro dela, junto do botão que o usuário acabou de tocar.
  rodape?: ReactNode;
  classeRodape?: string;
};

// Formulário ligado a uma Server Action via useActionState.
// Envia por onSubmit (e não pela prop action) para que o React não resete os
// campos quando a validação falha: o usuário corrige sem redigitar tudo.
export default function AcaoForm({
  action,
  children,
  className,
  id,
  limparAoSalvar,
  confirmar,
  rotuloConfirmar = "Confirmar",
  confirmarPerigo = true,
  mensagemSucesso,
  rodape,
  classeRodape,
}: Props) {
  const [estado, formAction, pendente] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  // Dados guardados no envio, à espera da confirmação na folha.
  const [aConfirmar, setAConfirmar] = useState<FormData | null>(null);

  useEffect(() => {
    if (limparAoSalvar && estado.ok) formRef.current?.reset();
  }, [estado, limparAoSalvar]);

  function enviar(formData: FormData) {
    startTransition(() => formAction(formData));
  }

  const mensagens = (
    <>
      {estado.erro && (
        <p role="alert" className={`${caixaErro} basis-full w-full`}>
          {estado.erro}
        </p>
      )}
      {estado.ok && mensagemSucesso && (
        <p role="status" className="basis-full w-full text-xs text-emerald-300">
          {mensagemSucesso}
        </p>
      )}
    </>
  );

  return (
    <form
      ref={formRef}
      id={id}
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        if (confirmar) setAConfirmar(formData);
        else enviar(formData);
      }}
    >
      <fieldset disabled={pendente} className="contents">
        {children}
      </fieldset>

      {rodape ? (
        <fieldset disabled={pendente} className={`min-w-0 ${classeRodape ?? ""}`}>
          {mensagens}
          {rodape}
        </fieldset>
      ) : (
        mensagens
      )}

      {confirmar && (
        <Folha aberta={aConfirmar !== null} aoFechar={() => setAConfirmar(null)} titulo={confirmar}>
          <BotoesConfirmar
            rotulo={rotuloConfirmar}
            perigo={confirmarPerigo}
            aoCancelar={() => setAConfirmar(null)}
            aoConfirmar={() => {
              if (aConfirmar) enviar(aConfirmar);
              setAConfirmar(null);
            }}
          />
        </Folha>
      )}
    </form>
  );
}
