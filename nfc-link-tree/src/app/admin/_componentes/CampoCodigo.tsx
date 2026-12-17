"use client";

import { normalizarCodigo } from "@/lib/codigo-formato";
import { campo } from "./estilos";

// Normaliza enquanto se digita (minúsculas, sem acento, espaço vira hífen); o
// servidor valida de novo (lerCodigo). Só evita o teclado do celular atrapalhar.
export default function CampoCodigo({ maxLength, pattern }: { maxLength: number; pattern: string }) {
  return (
    <input
      name="codigo"
      required
      maxLength={maxLength}
      pattern={pattern}
      placeholder="ex: auto-car"
      autoCapitalize="none"
      autoCorrect="off"
      autoComplete="off"
      spellCheck={false}
      inputMode="text"
      onChange={(event) => {
        const input = event.currentTarget;
        const normalizado = normalizarCodigo(input.value);
        if (normalizado !== input.value) input.value = normalizado;
      }}
      className={`${campo} font-mono`}
    />
  );
}
