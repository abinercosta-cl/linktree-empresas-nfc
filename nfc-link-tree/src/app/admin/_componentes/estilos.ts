// Tokens visuais do painel, reaproveitando o design system escuro/glassmorphism
// das páginas públicas (ProfileHeader, ErrorState): fundo #07090E, cards
// #0C111D com borda white/10, acento sky-500 e rótulos em mono com tracking largo.

export const card =
  "rounded-3xl border border-white/10 bg-[#0C111D]/90 backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.08)]";

export const rotulo = "text-[11px] font-mono tracking-widest uppercase text-slate-400";

// No celular a fonte fica em 16px: abaixo disso o Safari do iPhone dá zoom ao
// focar o campo. A partir de md volta aos 14px de antes.
export const campo =
  "w-full rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5 text-base md:py-2 md:text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-sky-500/60 focus:bg-white/[0.06] disabled:opacity-60";

// Forma comum dos botões; a altura vem à parte, por tamanho.
const botaoForma =
  "inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-[background-color,border-color,color,transform] duration-200 cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed";

// Normal: alvo de toque de 44px no celular; no desktop vale o tamanho do padding.
// Grande: 48px em qualquer tela, para a ação principal de um passo.
const ALTURA = { normal: "min-h-11 md:min-h-0", grande: "min-h-12" };

const COR = {
  primario: "bg-sky-500 hover:bg-sky-400 text-[#07090E] shadow-[0_0_20px_rgba(14,165,233,0.25)]",
  secundario: "bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 hover:border-white/20 text-slate-100",
  perigo: "bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300",
};

export const botaoPrimario = `${botaoForma} ${ALTURA.normal} ${COR.primario}`;
export const botaoSecundario = `${botaoForma} ${ALTURA.normal} ${COR.secundario}`;
export const botaoPerigo = `${botaoForma} ${ALTURA.normal} ${COR.perigo}`;
export const botaoPrimarioGrande = `${botaoForma} ${ALTURA.grande} ${COR.primario}`;
export const botaoSecundarioGrande = `${botaoForma} ${ALTURA.grande} ${COR.secundario}`;

export const caixaErro = "text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2";
export const caixaAviso = "text-sm text-amber-200 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2";

// Barra de ações presa acima da barra de navegação do celular (NavInferior,
// altura em --altura-nav, definida no layout do painel); no desktop volta ao
// fluxo normal. Quem usa completa com fundo, margens e padding do contexto.
export const rodapeFixo =
  "sticky bottom-[calc(var(--altura-nav)+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 border-t border-white/10 py-3 md:static md:border-0 md:bg-transparent md:p-0";

export const selo = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono tracking-widest uppercase border";

// Links e ações só de texto (ex: "← Voltar", "Remover link"): mesma aparência,
// mas com área de toque de 44px no celular.
export const alvoToque = "inline-flex min-h-11 md:min-h-0 items-center";
