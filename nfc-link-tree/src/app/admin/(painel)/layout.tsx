import Link from "next/link";
import { exigirAdmin } from "@/lib/admin-sessao";
import { NfcIcon } from "@/components/Icons";
import { botaoSecundario } from "@/app/admin/_componentes/estilos";
import { sair } from "@/app/admin/_acoes/sessao";
import NavInferior from "@/app/admin/_componentes/NavInferior";

// Layout protegido do painel. O proxy.ts já barra quem não tem sessão; aqui
// também conferimos no banco que o administrador ainda existe.
export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const admin = await exigirAdmin();

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#07090E] text-white overflow-x-clip [--altura-nav:4rem]">
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-[260px] left-1/2 -translate-x-1/2 w-[640px] h-[640px] rounded-full bg-sky-500/10 blur-[160px]" />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff08_1px,transparent_1px)] [background-size:24px_24px] opacity-70" />
      </div>

      {/* pt com safe-area: aberto pela tela inicial do iPhone, a barra de status fica por cima da página. */}
      <header className="relative z-10 border-b border-white/10 bg-[#07090E]/70 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-5xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/admin" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="w-8 h-8 rounded-xl flex items-center justify-center border border-white/10 bg-sky-500/10 text-sky-400">
                <NfcIcon className="w-4 h-4" />
              </span>
              <span>Painel</span>
            </Link>
            {/* Menu do topo só a partir de md; no celular a navegação fica na NavInferior. */}
            <nav className="hidden md:flex items-center gap-1 text-sm">
              {admin.role === "ADMIN" && (
                <Link href="/admin/vender" className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] transition">
                  Vender
                </Link>
              )}
              <Link href="/admin" className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] transition">
                {admin.role === "ADMIN" ? "Empresas" : "Minha empresa"}
              </Link>
              {/* Só esconde o atalho: a proteção real está em exigirPapelAdmin(). */}
              {admin.role === "ADMIN" && (
                <Link href="/admin/administradores" className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] transition">
                  Administradores
                </Link>
              )}
              {admin.role === "ADMIN" && (
                <Link href="/admin/codigos" className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] transition">
                  Códigos físicos
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 truncate max-w-[40vw]">
              Olá, <span className="text-slate-100 font-medium">{admin.nome}</span>
            </span>
            <form action={sair} className="hidden md:block">
              <button type="submit" className={`${botaoSecundario} !py-1.5 !px-3 text-xs`}>
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* No celular, o espaço de baixo reserva a barra de navegação fixa (--altura-nav) e a área do indicador de gestos. */}
      <main className="relative z-10 mx-auto max-w-5xl px-4 pt-6 pb-[calc(var(--altura-nav)+2rem+env(safe-area-inset-bottom))] md:py-8">{children}</main>

      <NavInferior papel={admin.role} />
    </div>
  );
}
