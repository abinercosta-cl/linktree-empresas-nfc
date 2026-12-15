"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "@/components/Icons";
import { botaoSecundario } from "@/app/admin/_componentes/estilos";

// Copia um texto (ex: URL para gravar na tag NFC) e confirma por 2 segundos.
export default function BotaoCopiar({ texto }: { texto: string }) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch (error) {
      console.error("Falha ao copiar", error);
    }
  }

  return (
    <button type="button" onClick={copiar} className={`${botaoSecundario} !py-1.5 !px-3 text-xs shrink-0`}>
      {copiado ? <CheckIcon className="w-3.5 h-3.5" /> : <CopyIcon className="w-3.5 h-3.5" />}
      {copiado ? "Copiado" : "Copiar"}
    </button>
  );
}
