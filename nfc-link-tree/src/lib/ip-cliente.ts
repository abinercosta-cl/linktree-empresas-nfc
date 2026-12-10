// IP do visitante para o rate limit. O primeiro valor do X-Forwarded-For vem do
// próprio cliente e pode ser forjado; o último foi anexado pelo proxy da
// hospedagem (na Vercel o cabeçalho é reescrito e tem um valor só).
export function ipDoCliente(headers: Headers): string {
  const encaminhado = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return encaminhado || headers.get("x-real-ip")?.trim() || "desconhecido";
}
