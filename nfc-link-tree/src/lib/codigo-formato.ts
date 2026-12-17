// Regras de formato dos códigos físicos e dos seus links, sem Prisma nem APIs
// do servidor: o mesmo arquivo valida no navegador (tela Vender) e no servidor
// (Server Actions e rotas /r), então as duas pontas nunca discordam.

// kebab-case: letras minúsculas, números e hífens (ex: coringa-01). Também é o
// formato do slug de empresa (lib/validacao.ts).
export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Mesmo formato do slug de empresa, sem a lista de slugs reservados: o código
// vive sob /r/ e não colide com rotas do app.
export const CODIGO_MAX = 60;

export function codigoValido(codigo: string): boolean {
  return codigo.length >= 2 && codigo.length <= CODIGO_MAX && SLUG_REGEX.test(codigo);
}

// "Café São João" -> "Cafe Sao Joao". Base da busca, do código e do slug.
export function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

// Leva um texto digitado ao formato do código: minúsculas, sem acento, espaço
// vira hífen e o resto fora de a-z, 0-9 e hífen some.
export function normalizarCodigo(valor: string): string {
  return semAcento(valor)
    .toLowerCase()
    .replace(/[\s_]+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

// Slugs que colidiriam com rotas do próprio app.
const SLUGS_RESERVADOS = new Set(["admin", "api", "_next", "favicon.ico", "p", "r"]);

// Endereço de empresa válido: mesmo formato do código, fora os reservados.
export function slugValido(slug: string): boolean {
  return codigoValido(slug) && !SLUGS_RESERVADOS.has(slug);
}

export function slugReservado(slug: string): boolean {
  return SLUGS_RESERVADOS.has(slug);
}

// Slug sugerido a partir do nome da empresa: "P&C Variedades" -> "p-c-variedades".
export function sugerirSlug(nome: string): string {
  return semAcento(nome)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

// Nome de usuário do Instagram: letras, números, ponto e sublinhado, até 30.
const PERFIL_INSTAGRAM = /^[A-Za-z0-9._]{1,30}$/;

// Aceita "@perfil", "perfil" ou "instagram.com/perfil" e devolve a URL https.
// Qualquer outro texto volta como veio, para checarLink() decidir.
function normalizarInstagram(texto: string): string {
  const perfil = texto.replace(/^@/, "");
  if (PERFIL_INSTAGRAM.test(perfil)) return `https://instagram.com/${perfil}`;
  if (/^(www\.)?instagram\.com\//i.test(texto)) return `https://${texto}`;
  return texto;
}

const semNormalizar = (texto: string) => texto;

// Os dois links de cada código: campo no banco, domínios aceitos e como
// completar o que a pessoa digitou (só o Instagram aceita "@perfil"). Vale o
// domínio exato ou um subdomínio dele (www.google.com passa; google.com.evil.io
// e evilgoogle.com não). Usado pelas rotas /r e pela validação do painel.
export const LINKS_CODIGO = {
  google: {
    campo: "linkGoogleAvaliacao",
    nome: "Link de avaliação no Google",
    // goo.gl cobre goo.gl/maps e maps.app.goo.gl.
    dominios: ["g.page", "google.com", "google.com.br", "maps.app.goo.gl", "goo.gl", "search.google.com"],
    normalizar: semNormalizar,
  },
  instagram: {
    campo: "linkInstagram",
    nome: "Link do Instagram",
    dominios: ["instagram.com"],
    normalizar: normalizarInstagram,
  },
} as const;

export type RegraLink = (typeof LINKS_CODIGO)[keyof typeof LINKS_CODIGO];

// Evita open redirect: os links vão para o celular de quem escaneia a plaquinha.
// Checado ao salvar no painel E de novo ao redirecionar.
export function urlPermitida(url: string | null | undefined, dominios: readonly string[]): boolean {
  if (!url) return false;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const host = u.hostname.toLowerCase().replace(/\.$/, "");
  return dominios.some((d) => host === d || host.endsWith(`.${d}`));
}

// Valida um link de código digitado no painel, já completado pela regra
// (ex: "@perfil" vira https://instagram.com/perfil). Vazio vira null (sem link).
export function checarLink(
  valor: string,
  { nome, dominios, normalizar }: RegraLink,
): { ok: true; url: string | null } | { ok: false; erro: string } {
  const url = normalizar(valor.trim());
  if (!url) return { ok: true, url: null };
  if (url.length > 2000) return { ok: false, erro: `${nome} pode ter no máximo 2000 caracteres.` };
  if (!urlPermitida(url, dominios)) {
    return { ok: false, erro: `${nome} deve começar com https:// e ser de ${dominios.join(", ")}.` };
  }
  return { ok: true, url };
}

export type OrigemCodigo = {
  // host (com porta, se houver) do site público, ex: linktreeempresas.vercel.app
  host: string;
  // Em desenvolvimento aceita também http(s)://localhost:<porta>.
  aceitarLocalhost: boolean;
};

const CAMINHO_CODIGO = /^\/r\/([^/]+)(?:\/(?:google|instagram))?\/?$/;

// Extrai o código do texto lido de um QR ou de uma tag NFC, ou digitado.
// Aceita só o código puro válido ou uma URL do próprio site em /r/<codigo>,
// /r/<codigo>/google ou /r/<codigo>/instagram (a query, como ?o=nfc, é
// ignorada). Qualquer outra coisa, inclusive URLs de outros domínios, dá null.
export function lerCodigoLido(texto: string, origem: OrigemCodigo): string | null {
  const bruto = texto.trim();
  if (!bruto) return null;

  const puro = bruto.toLowerCase();
  if (codigoValido(puro)) return puro;

  let u: URL;
  try {
    u = new URL(bruto);
  } catch {
    return null;
  }
  if (u.username || u.password) return null;

  const local = origem.aceitarLocalhost && (u.hostname === "localhost" || u.hostname === "127.0.0.1");
  if (local) {
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  } else if (u.protocol !== "https:" || u.host.toLowerCase() !== origem.host.toLowerCase()) {
    return null;
  }

  const m = CAMINHO_CODIGO.exec(u.pathname);
  if (!m) return null;
  const codigo = m[1].toLowerCase();
  return codigoValido(codigo) ? codigo : null;
}
