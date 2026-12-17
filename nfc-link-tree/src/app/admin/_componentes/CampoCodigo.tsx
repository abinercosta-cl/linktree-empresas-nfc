"use client";

import { campo } from "./estilos";

// Leva o texto para o formato do código enquanto se digita: minúsculas, sem
// acento, espaço vira hífen e o resto fora de a-z, 0-9 e hífen some. O servidor
// valida de novo (lerCodigo); isto só evita o teclado do celular atrapalhar.
function normalizarCodigo(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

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
