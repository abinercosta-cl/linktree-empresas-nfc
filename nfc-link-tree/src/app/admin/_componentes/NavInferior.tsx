"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { PapelAdministrador } from "@prisma/client";
import { BuildingIcon, LogOutIcon, MoreIcon, QrCodeIcon, StoreIcon, UsersIcon } from "@/components/Icons";
import { sair } from "@/app/admin/_acoes/sessao";
import Folha from "./Folha";

// Barra de navegação do celular (abaixo de md), presa à borda inferior e acima
// da área do indicador de gestos do iPhone. No desktop vale o menu do topo.
// Só esconde atalhos: a proteção real de cada área está no servidor.

const item =
  "flex h-(--altura-nav) flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer";
const itemFolha =
  "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-sm text-slate-100 transition-colors hover:bg-white/[0.06] cursor-pointer";

function Item({ href, ativo, icone, children }: { href: string; ativo: boolean; icone: ReactNode; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={ativo ? "page" : undefined}
      className={`${item} ${ativo ? "text-sky-300" : "text-slate-400 hover:text-white"}`}
    >
      {icone}
      {children}
    </Link>
  );
}

export default function NavInferior({ papel }: { papel: PapelAdministrador }) {
  const caminho = usePathname();
  const [maisAberto, setMaisAberto] = useState(false);
  const em = (prefixo: string) => caminho === prefixo || caminho.startsWith(`${prefixo}/`);
  const emEmpresas = caminho === "/admin" || em("/admin/empresas");

  return (
    <nav
      aria-label="Navegação do painel"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-[#07090E]/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {papel === "ADMIN" ? (
        <div className="grid grid-cols-4">
          <Item href="/admin/vender" ativo={em("/admin/vender")} icone={<StoreIcon />}>
            Vender
          </Item>
          <Item href="/admin/codigos" ativo={em("/admin/codigos")} icone={<QrCodeIcon className="w-5 h-5" />}>
            Códigos
          </Item>
          <Item href="/admin" ativo={emEmpresas} icone={<BuildingIcon />}>
            Empresas
          </Item>
          <button
            type="button"
            onClick={() => setMaisAberto(true)}
            aria-haspopup="dialog"
            className={`${item} ${em("/admin/administradores") ? "text-sky-300" : "text-slate-400 hover:text-white"}`}
          >
            <MoreIcon />
            Mais
          </button>

          <Folha aberta={maisAberto} aoFechar={() => setMaisAberto(false)} titulo="Mais opções">
            <div className="flex flex-col gap-1">
              <Link href="/admin/administradores" onClick={() => setMaisAberto(false)} className={itemFolha}>
                <UsersIcon className="w-5 h-5 text-slate-400" />
                Administradores
              </Link>
              <form action={sair}>
                <button type="submit" className={itemFolha}>
                  <LogOutIcon className="w-5 h-5 text-slate-400" />
                  Sair
                </button>
              </form>
            </div>
          </Folha>
        </div>
      ) : (
        // CLIENTE: os mesmos dois atalhos que ele tem hoje no topo.
        <div className="grid grid-cols-2">
          <Item href="/admin" ativo={emEmpresas} icone={<BuildingIcon />}>
            Minha empresa
          </Item>
          <form action={sair} className="contents">
            <button type="submit" className={`${item} text-slate-400 hover:text-white`}>
              <LogOutIcon />
              Sair
            </button>
          </form>
        </div>
      )}
    </nav>
  );
}
