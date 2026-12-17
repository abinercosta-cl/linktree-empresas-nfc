import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { exigirPapelAdmin } from "@/lib/admin-sessao";
import { getSiteUrl } from "@/lib/site-url";
import AcaoForm from "@/app/admin/_componentes/AcaoForm";
import BotaoCopiar from "@/app/admin/_componentes/BotaoCopiar";
import CamposCodigo, { listarOpcoesEmpresa } from "@/app/admin/_componentes/CamposCodigo";
import SeloAtivo from "@/app/admin/_componentes/SeloAtivo";
import { ChevronDownIcon } from "@/components/Icons";
import { LINKS_CODIGO } from "@/lib/codigos-fisicos";
import { alvoToque, botaoPerigo, botaoPrimario, botaoSecundario, campo, card, rotulo } from "@/app/admin/_componentes/estilos";
import { alternarAtivoCodigo, atualizarCodigo, desvincularCodigo } from "@/app/admin/_acoes/codigos";

export default async function EditarCodigoPage({ params }: { params: Promise<{ id: string }> }) {
  // Só ADMIN edita códigos; CLIENTE recebe 404.
  await exigirPapelAdmin();
  const { id } = await params;

  const [codigo, empresas] = await Promise.all([
    prisma.codigoFisico.findUnique({ where: { id }, include: { empresa: { select: { nome: true, ativo: true } } } }),
    listarOpcoesEmpresa(),
  ]);
  if (!codigo) notFound();

  const base = `${getSiteUrl()}/r/${codigo.codigo}`;
  const urls = [
    { titulo: "Tag NFC (página da empresa)", url: base },
    { titulo: "QR de avaliação no Google", url: `${base}/google` },
    { titulo: "QR do Instagram", url: `${base}/instagram` },
  ];

  const idFormAtivar = `ativar-${codigo.id}`;

  // Ordem pensada para a venda no celular: o formulário vem primeiro e o rodapé
  // com Salvar e Ativar fica preso acima da barra de navegação enquanto ele está
  // na tela. As URLs fixas (tag e QRs) ficam depois, recolhidas.
  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <Link href="/admin/codigos" className={`${alvoToque} text-xs text-slate-400 hover:text-white transition-colors`}>
          ← Voltar para códigos físicos
        </Link>
        <h1 className="text-2xl font-bold tracking-tight mt-1 font-mono break-all">{codigo.codigo}</h1>
        <p className="text-sm text-slate-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            {codigo.empresa ? `Vinculado a ${codigo.empresa.nome}${codigo.empresa.ativo ? "" : " (empresa inativa)"}` : "Sem dono"}
          </span>
          <SeloAtivo ativo={codigo.ativo} />
        </p>
      </div>

      <AcaoForm
        action={atualizarCodigo}
        mensagemSucesso="Código salvo."
        className={`${card} p-6 flex flex-col gap-5`}
        classeRodape="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-6 -mb-6 flex flex-col gap-2 rounded-b-3xl border-t border-white/10 bg-[#0C111D] px-6 py-3 md:static md:m-0 md:rounded-none md:border-0 md:bg-transparent md:p-0"
        rodape={
          // No celular Salvar fica à direita, perto do polegar; no desktop vem primeiro, como antes.
          <div className="flex gap-2 md:flex-row-reverse md:justify-end">
            {/* Envia o formulário de ativação logo abaixo (atributo form): formulários não podem ser aninhados. */}
            <button type="submit" form={idFormAtivar} className={codigo.ativo ? botaoPerigo : botaoSecundario}>
              {codigo.ativo ? "Desativar" : "Ativar"}
            </button>
            <button type="submit" className={`${botaoPrimario} flex-1 md:flex-none`}>
              Salvar
            </button>
          </div>
        }
      >
        <input type="hidden" name="id" value={codigo.id} />
        <CamposCodigo empresas={empresas} tipo={codigo.tipo} apelido={codigo.apelido} empresaId={codigo.empresaId} />
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Link de avaliação no Google</span>
          {/* key: remonta quando o valor salvo muda fora deste formulário (ex: Desvincular),
              senão um campo já editado manteria o link antigo e o próximo Salvar o regravaria. */}
          <input
            key={codigo.linkGoogleAvaliacao ?? ""}
            name="linkGoogleAvaliacao"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            defaultValue={codigo.linkGoogleAvaliacao ?? ""}
            placeholder="https://g.page/r/..."
            className={campo}
          />
          <span className="text-xs text-slate-500">Aceita {LINKS_CODIGO.google.dominios.join(", ")}.</span>
        </label>
        <label className="flex flex-col gap-1">
          <span className={rotulo}>Link do Instagram</span>
          <input
            key={codigo.linkInstagram ?? ""}
            name="linkInstagram"
            type="url"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            defaultValue={codigo.linkInstagram ?? ""}
            placeholder="https://www.instagram.com/perfil"
            className={campo}
          />
        </label>
      </AcaoForm>

      {/* Sem campos visíveis: só recebe o botão Ativar/Desativar do rodapé acima,
          pede a confirmação e mostra aqui um eventual erro. */}
      <AcaoForm
        id={idFormAtivar}
        action={alternarAtivoCodigo}
        confirmar={
          codigo.ativo
            ? "Desativar este código? A plaquinha passa a mostrar \"não configurado\"."
            : "Ativar este código? A plaquinha volta a redirecionar."
        }
        rotuloConfirmar={codigo.ativo ? "Desativar" : "Ativar"}
        confirmarPerigo={codigo.ativo}
        className="contents"
      >
        <input type="hidden" name="id" value={codigo.id} />
      </AcaoForm>

      <details className={`${card} group`}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-6 py-4 [&::-webkit-details-marker]:hidden">
          <span className="flex flex-col">
            <span className="text-lg font-semibold tracking-tight">Links para imprimir e gravar</span>
            <span className="text-sm text-slate-400">Tag NFC e QRs, fixos: não mudam ao trocar empresa ou links</span>
          </span>
          <ChevronDownIcon className="w-5 h-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
        </summary>
        <ul className="flex flex-col gap-2 px-6 pb-6">
          {urls.map((u) => (
            <li key={u.url} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
              <div className="min-w-0">
                <p className={rotulo}>{u.titulo}</p>
                <p className="font-mono text-sm break-all">{u.url}</p>
              </div>
              <BotaoCopiar texto={u.url} />
            </li>
          ))}
        </ul>
      </details>

      {(codigo.empresaId || codigo.linkGoogleAvaliacao || codigo.linkInstagram) && (
        <AcaoForm
          action={desvincularCodigo}
          confirmar={`Desvincular ${codigo.codigo}? Empresa e links são apagados e a plaquinha volta a mostrar "não configurado".`}
          rotuloConfirmar="Desvincular"
        >
          <input type="hidden" name="id" value={codigo.id} />
          <button type="submit" className={`${botaoPerigo} !py-1.5 text-xs`}>
            Desvincular (liberar para outro cliente)
          </button>
        </AcaoForm>
      )}
    </div>
  );
}
