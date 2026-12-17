"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import type { TipoCodigo } from "@prisma/client";
import { CheckIcon, NfcIcon, QrCodeIcon } from "@/components/Icons";
import {
  LINKS_CODIGO,
  checarLink,
  lerCodigoLido,
  normalizarCodigo,
  slugValido,
  sugerirSlug,
  type OrigemCodigo,
} from "@/lib/codigo-formato";
import { venderCodigo, verificarSlugNovo, type EmpresaVenda } from "@/app/admin/_acoes/vender";
import Alternancia from "../Alternancia";
import BotaoCopiar from "../BotaoCopiar";
import CampoBusca, { combinaBusca } from "../CampoBusca";
import Folha, { BotoesConfirmar } from "../Folha";
import SeloAtivo from "../SeloAtivo";
import SeloTipo from "../SeloTipo";
import {
  botaoPrimarioGrande,
  botaoSecundario,
  botaoSecundarioGrande,
  caixaAviso,
  caixaErro,
  campo,
  card,
  rodapeFixo,
  rotulo,
} from "../estilos";
import LeitorQr from "./LeitorQr";
import { gravarUrlNaTag, lerUrlDaTag, mensagemErroNfc } from "./nfc";
import { useTemCamera, useTemColar, useTemNfc } from "./recursos";

export type CodigoVenda = {
  id: string;
  codigo: string;
  tipo: TipoCodigo;
  tipoNome: string;
  apelido: string | null;
  ativo: boolean;
  linkGoogleAvaliacao: string | null;
  linkInstagram: string | null;
  empresa: { id: string; nome: string; slug: string; ativo: boolean } | null;
};

export type EmpresaOpcao = { id: string; nome: string; slug: string; ativo: boolean };

type Props = {
  codigos: CodigoVenda[];
  empresas: EmpresaOpcao[];
  // URL pública (a que vai gravada na tag), ex: https://linktreeempresas.vercel.app
  siteUrl: string;
  // siteUrl não é o domínio de produção (dev sem NEXT_PUBLIC_SITE_URL): gravar
  // a tag deixaria a placa apontando para um endereço que não dura.
  enderecoProvisorio: boolean;
  origem: OrigemCodigo;
};

type Passo = 1 | 2 | 3 | 4 | 5;
type Leitura = null | "camera" | "nfc";
type EstadoTag = "parado" | "gravando" | "gravada" | "conferindo" | "conferida" | "diferente";

const PASSOS: Record<Passo, string> = {
  1: "Placa",
  2: "Empresa",
  3: "Links",
  4: "Revisar",
  5: "Gravar e testar",
};

const OPCOES_EMPRESA = [
  { valor: "existente", nome: "Empresa cadastrada" },
  { valor: "nova", nome: "Nova empresa" },
] as const;

// Ação principal do passo, presa acima da barra de navegação no celular.
function Rodape({ children }: { children: ReactNode }) {
  return <div className={`${rodapeFixo} -mx-4 bg-[#07090E] px-4 md:mx-0`}>{children}</div>;
}

// Estado do código escolhido: o que a placa faz hoje.
function CartaoCodigo({ codigo }: { codigo: CodigoVenda }) {
  return (
    <div className={`${card} p-5 flex flex-col gap-2`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-mono text-xl font-semibold break-all">{codigo.codigo}</p>
        <SeloTipo tipo={codigo.tipo} nome={codigo.tipoNome} />
        <SeloAtivo ativo={codigo.ativo} />
      </div>
      <p className="text-sm text-slate-400">
        {codigo.empresa ? (
          <>
            Vinculado a <span className="text-slate-100">{codigo.empresa.nome}</span>
            {!codigo.empresa.ativo && " (empresa inativa)"}
          </>
        ) : (
          "Livre, sem empresa"
        )}
        {codigo.apelido && ` · ${codigo.apelido}`}
      </p>
    </div>
  );
}

function LinhaResumo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
      <span className={rotulo}>{titulo}</span>
      <div className="text-sm text-slate-100 break-all">{children}</div>
    </div>
  );
}

function BotaoColar({ aoColar }: { aoColar: (texto: string) => void }) {
  const temColar = useTemColar();
  if (!temColar) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          aoColar((await navigator.clipboard.readText()).trim());
        } catch {
          // Permissão negada ou área de transferência vazia: o campo segue editável.
        }
      }}
      className={`${botaoSecundario} shrink-0`}
    >
      Colar
    </button>
  );
}

function AguardandoTag({ texto, aoCancelar }: { texto: string; aoCancelar: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4">
      <p role="status" className="flex items-center gap-2 text-sm text-slate-100">
        <NfcIcon className="w-5 h-5 text-sky-400" />
        {texto}
      </p>
      <button type="button" onClick={aoCancelar} className={botaoSecundario}>
        Cancelar
      </button>
    </div>
  );
}

// "Próxima placa" remonta o fluxo com uma key nova: todo o estado volta ao
// início de uma vez, sem lista de setters para manter.
export default function FluxoVender(props: Props) {
  const [rodada, setRodada] = useState(0);
  return (
    <Fluxo
      key={rodada}
      {...props}
      aoRecomecar={() => {
        setRodada((r) => r + 1);
        window.scrollTo({ top: 0 });
      }}
    />
  );
}

function Fluxo({ codigos, empresas, siteUrl, enderecoProvisorio, origem, aoRecomecar }: Props & { aoRecomecar: () => void }) {
  const temNfc = useTemNfc();
  const temCamera = useTemCamera();

  const [passo, setPasso] = useState<Passo>(1);
  // Um passo mostra só o próprio erro: um estado basta, limpo ao trocar de passo.
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  // Passo 1
  const [codigoId, setCodigoId] = useState<string | null>(null);
  const [textoCodigo, setTextoCodigo] = useState("");
  const [leitura, setLeitura] = useState<Leitura>(null);
  const [confirmarTroca, setConfirmarTroca] = useState(false);

  // Passo 2
  const [empresaId, setEmpresaId] = useState<string | null>(null);
  const [buscaEmpresa, setBuscaEmpresa] = useState("");
  const [tipoEmpresa, setTipoEmpresa] = useState<EmpresaVenda["tipo"]>("existente");
  const [nomeNova, setNomeNova] = useState("");
  const [slugNova, setSlugNova] = useState("");
  const [slugEditado, setSlugEditado] = useState(false);

  // Passo 3
  const [google, setGoogle] = useState("");
  const [instagram, setInstagram] = useState("");

  // Passo 5
  const [estadoTag, setEstadoTag] = useState<EstadoTag>("parado");
  const [mensagemTag, setMensagemTag] = useState<string | null>(null);
  const nfcRef = useRef<AbortController | null>(null);

  const codigo = codigos.find((c) => c.id === codigoId) ?? null;
  const novaEmpresa = tipoEmpresa === "nova";
  const empresaEscolhida = empresas.find((e) => e.id === empresaId) ?? null;
  const nomeEmpresa = novaEmpresa ? nomeNova.trim() : (empresaEscolhida?.nome ?? "");
  const coringasLivres = codigos.filter((c) => c.tipo === "CORINGA" && c.ativo && !c.empresa);
  const empresasVisiveis = empresas.filter((e) => combinaBusca(buscaEmpresa, e.nome, e.slug));
  const urlTag = codigo ? `${siteUrl}/r/${codigo.codigo}` : "";

  function pararNfc() {
    nfcRef.current?.abort();
    nfcRef.current = null;
  }

  // Sair da tela (ou "Próxima placa") solta o NFC. A câmera é desligada pelo
  // próprio LeitorQr, que só existe no passo 1 com a leitura aberta.
  useEffect(() => () => nfcRef.current?.abort(), []);

  // Uma operação de NFC por vez: a nova cancela a anterior, e o sinal é
  // abortado ao terminar para o leitor do aparelho não ficar escutando.
  async function comNfc(acao: (sinal: AbortSignal) => Promise<void>) {
    pararNfc();
    const controle = new AbortController();
    nfcRef.current = controle;
    try {
      await acao(controle.signal);
    } finally {
      controle.abort();
      if (nfcRef.current === controle) nfcRef.current = null;
    }
  }

  function irPara(novo: Passo) {
    pararNfc();
    setLeitura(null);
    setErro(null);
    setPasso(novo);
    window.scrollTo({ top: 0 });
  }

  function escolherCodigo(c: CodigoVenda) {
    setCodigoId(c.id);
    setErro(null);
    setTextoCodigo(c.codigo);
    setLeitura(null);
    // Parte do que já está salvo: vender de novo para a mesma empresa só ajusta os links.
    setEmpresaId(c.empresa?.id ?? null);
    setTipoEmpresa("existente");
    setGoogle(c.linkGoogleAvaliacao ?? "");
    setInstagram(c.linkInstagram ?? "");
  }

  function identificar(texto: string) {
    const lido = lerCodigoLido(texto, origem);
    const encontrado = lido ? codigos.find((c) => c.codigo === lido) : undefined;
    if (encontrado) return escolherCodigo(encontrado);
    setCodigoId(null);
    setErro(
      lido
        ? `O código ${lido} não está cadastrado. Cadastre em Códigos > Novo código.`
        : "QR não reconhecido. Use um QR ou uma tag das plaquinhas, ou digite o código (ex: coringa-03).",
    );
  }

  async function lerTag() {
    setErro(null);
    setLeitura("nfc");
    await comNfc(async (sinal) => {
      try {
        identificar(await lerUrlDaTag(sinal));
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) setErro(mensagemErroNfc(error));
      }
    });
    setLeitura(null);
  }

  function continuarEmpresa() {
    if (!novaEmpresa) {
      if (!empresaId) return setErro("Escolha a empresa na lista ou cadastre uma nova.");
      return irPara(3);
    }
    if (!nomeNova.trim()) return setErro("Digite o nome da empresa.");
    if (!slugValido(slugNova)) {
      return setErro("Endereço inválido ou reservado: use de 2 a 60 letras minúsculas, números e hífens.");
    }
    iniciar(async () => {
      try {
        const resultado = await verificarSlugNovo(slugNova);
        if (resultado.erro) setErro(resultado.erro);
        else irPara(3);
      } catch {
        setErro("Sem conexão com o servidor. Confira a internet e toque em Continuar de novo.");
      }
    });
  }

  function continuarLinks() {
    const g = checarLink(google, LINKS_CODIGO.google);
    const i = checarLink(instagram, LINKS_CODIGO.instagram);
    if (!g.ok) return setErro(g.erro);
    if (!i.ok) return setErro(i.erro);
    // Mostra no resumo o link já completado (ex: "@perfil" vira a URL do perfil).
    setGoogle(g.url ?? "");
    setInstagram(i.url ?? "");
    irPara(4);
  }

  function vincular() {
    const empresa: EmpresaVenda | null = novaEmpresa
      ? { tipo: "nova", nome: nomeNova.trim(), slug: slugNova }
      : empresaId
        ? { tipo: "existente", id: empresaId }
        : null;
    if (!codigo || !empresa) return;
    setErro(null);
    iniciar(async () => {
      try {
        const resultado = await venderCodigo({
          codigoId: codigo.id,
          empresaAtualId: codigo.empresa?.id ?? null,
          empresa,
          linkGoogleAvaliacao: google,
          linkInstagram: instagram,
        });
        // Em caso de sucesso, a action já devolve as listas atualizadas (revalidatePath).
        if (resultado.erro) setErro(resultado.erro);
        else irPara(5);
      } catch {
        // A resposta não chegou, mas a venda pode ter sido gravada: sem isso, tentar
        // de novo com empresa nova daria "slug já em uso" sem explicação.
        setErro(
          `Sem resposta do servidor. A venda pode ter sido salva: abra Códigos e confira ${codigo.codigo} antes de tentar de novo.`,
        );
      }
    });
  }

  function gravarTag() {
    setMensagemTag(null);
    setEstadoTag("gravando");
    return comNfc(async (sinal) => {
      try {
        await gravarUrlNaTag(urlTag, sinal);
        setEstadoTag("gravada");
      } catch (error) {
        setEstadoTag("parado");
        setMensagemTag(mensagemErroNfc(error));
      }
    });
  }

  function conferirTag() {
    setMensagemTag(null);
    setEstadoTag("conferindo");
    return comNfc(async (sinal) => {
      try {
        const lida = await lerUrlDaTag(sinal);
        setEstadoTag(lida === urlTag ? "conferida" : "diferente");
        if (lida !== urlTag) setMensagemTag(`A tag tem outro link: ${lida}`);
      } catch (error) {
        setEstadoTag("gravada");
        setMensagemTag(mensagemErroNfc(error));
      }
    });
  }

  const alertaErro = erro && (
    <p role="alert" className={caixaErro}>
      {erro}
    </p>
  );

  return (
    <div className="flex flex-col gap-5 max-w-xl">
      {/* Cabeçalho do passo */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-mono tabular-nums text-slate-400">Passo {passo} de 5</p>
            <h1 className="text-2xl font-bold tracking-tight">{PASSOS[passo]}</h1>
          </div>
          {passo > 1 && passo < 5 && (
            <button type="button" onClick={() => irPara((passo - 1) as Passo)} className={botaoSecundario}>
              Voltar
            </button>
          )}
        </div>
        <ol className="grid grid-cols-5 gap-1.5" aria-label="Progresso">
          {([1, 2, 3, 4, 5] as Passo[]).map((p) => (
            <li
              key={p}
              aria-current={p === passo ? "step" : undefined}
              className={`h-1 rounded-full ${p <= passo ? "bg-sky-400" : "bg-white/10"}`}
            >
              <span className="sr-only">{PASSOS[p]}</span>
            </li>
          ))}
        </ol>
      </div>

      {/* Passo 1: identificar a placa */}
      {passo === 1 && (
        <>
          <section className={`${card} p-5 flex flex-col gap-4`}>
            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                // URL colada vai inteira para a leitura; só o código digitado é normalizado.
                const texto = textoCodigo.trim();
                identificar(/[:/]/.test(texto) ? texto : normalizarCodigo(texto));
              }}
            >
              <label htmlFor="codigo-venda" className={rotulo}>
                Código da placa
              </label>
              <div className="flex gap-2">
                <input
                  id="codigo-venda"
                  value={textoCodigo}
                  onChange={(e) => {
                    setTextoCodigo(e.target.value);
                    setErro(null);
                  }}
                  placeholder="ex: coringa-03"
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="search"
                  className={`${campo} font-mono`}
                />
                <button type="submit" className={`${botaoSecundario} shrink-0`}>
                  Buscar
                </button>
              </div>
            </form>

            {leitura === "camera" ? (
              <LeitorQr
                aoLer={(texto) => {
                  setLeitura(null);
                  identificar(texto);
                }}
                aoCancelar={() => setLeitura(null)}
              />
            ) : leitura === "nfc" ? (
              <AguardandoTag texto="Encoste a tag na parte de trás do celular" aoCancelar={pararNfc} />
            ) : (
              (temCamera || temNfc) && (
                <div className={`grid gap-2 ${temCamera && temNfc ? "grid-cols-2" : "grid-cols-1"}`}>
                  {temCamera && (
                    <button type="button" onClick={() => setLeitura("camera")} className={botaoSecundarioGrande}>
                      <QrCodeIcon className="w-5 h-5" />
                      Escanear QR
                    </button>
                  )}
                  {temNfc && (
                    <button type="button" onClick={lerTag} className={botaoSecundarioGrande}>
                      <NfcIcon className="w-5 h-5" />
                      Ler tag NFC
                    </button>
                  )}
                </div>
              )
            )}

            {alertaErro}
          </section>

          {codigo && (
            <>
              <CartaoCodigo codigo={codigo} />
              {codigo.empresa && (
                <p className={caixaAviso}>
                  Esta placa já está com {codigo.empresa.nome}. Continuar troca a empresa ou os links dela.
                </p>
              )}
            </>
          )}

          <section className="flex flex-col gap-2">
            <h2 className={rotulo}>Coringas livres ({coringasLivres.length})</h2>
            {coringasLivres.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhum coringa livre agora.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {coringasLivres.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => escolherCodigo(c)}
                    aria-pressed={c.id === codigoId}
                    className={`min-h-11 rounded-xl border px-4 font-mono text-sm transition-colors cursor-pointer ${
                      c.id === codigoId
                        ? "border-sky-500/60 bg-sky-500/10 text-white"
                        : "border-white/10 bg-white/[0.04] text-slate-200 hover:bg-white/[0.08]"
                    }`}
                  >
                    {c.codigo}
                  </button>
                ))}
              </div>
            )}
          </section>

          <Rodape>
            <button
              type="button"
              disabled={!codigo}
              onClick={() => (codigo?.empresa ? setConfirmarTroca(true) : irPara(2))}
              className={`${botaoPrimarioGrande} w-full`}
            >
              Continuar
            </button>
          </Rodape>

          <Folha
            aberta={confirmarTroca}
            aoFechar={() => setConfirmarTroca(false)}
            titulo={`Trocar a placa ${codigo?.codigo ?? ""}?`}
            descricao={codigo?.empresa ? `Hoje ela leva para ${codigo.empresa.nome}. O destino muda assim que você vincular no passo 4.` : undefined}
          >
            <BotoesConfirmar
              rotulo="Continuar e trocar"
              aoCancelar={() => setConfirmarTroca(false)}
              aoConfirmar={() => {
                setConfirmarTroca(false);
                irPara(2);
              }}
            />
          </Folha>
        </>
      )}

      {/* Passo 2: empresa */}
      {passo === 2 && codigo && (
        <>
          <Alternancia
            opcoes={OPCOES_EMPRESA}
            valor={tipoEmpresa}
            aoMudar={(tipo) => {
              setTipoEmpresa(tipo);
              setErro(null);
            }}
            rotulo="Empresa"
            esticar
          />

          {novaEmpresa ? (
            <section className={`${card} p-5 flex flex-col gap-4`}>
              <label className="flex flex-col gap-1.5">
                <span className={rotulo}>Nome</span>
                <input
                  value={nomeNova}
                  onChange={(e) => {
                    setNomeNova(e.target.value);
                    if (!slugEditado) setSlugNova(sugerirSlug(e.target.value));
                  }}
                  maxLength={120}
                  autoComplete="off"
                  enterKeyHint="next"
                  placeholder="ex: P&C Variedades"
                  className={campo}
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className={rotulo}>Endereço da página</span>
                <input
                  value={slugNova}
                  onChange={(e) => {
                    setSlugNova(normalizarCodigo(e.target.value));
                    setSlugEditado(true);
                  }}
                  maxLength={60}
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="p-c-variedades"
                  className={`${campo} font-mono`}
                />
                <span className="text-xs font-mono text-slate-400 break-all">
                  {siteUrl.replace(/^https?:\/\//, "")}/{slugNova || "..."}
                </span>
                <span className="text-xs text-slate-500">Gerado a partir do nome. Depois de gravar a tag, evite trocar.</span>
              </label>
              <p className="text-xs text-slate-500">Avatar, cores, bio e botões da página ficam para depois, na edição da empresa.</p>
            </section>
          ) : (
            <section className="flex flex-col gap-3">
              <CampoBusca valor={buscaEmpresa} aoMudar={setBuscaEmpresa} rotulo="Buscar empresa por nome ou endereço" />
              {empresasVisiveis.length === 0 ? (
                <p className="text-sm text-slate-400">Nenhuma empresa encontrada. Use “Nova empresa”.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {empresasVisiveis.map((e) => {
                    const escolhida = e.id === empresaId;
                    return (
                      <li key={e.id}>
                        <button
                          type="button"
                          aria-pressed={escolhida}
                          onClick={() => {
                            setEmpresaId(e.id);
                            setErro(null);
                          }}
                          className={`flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2 text-left transition-colors cursor-pointer ${
                            escolhida ? "border-sky-500/60 bg-sky-500/10" : "border-white/10 bg-white/[0.02] hover:bg-white/[0.06]"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{e.nome}</span>
                            <span className="block truncate text-xs font-mono text-slate-400">
                              /{e.slug}
                              {!e.ativo && " · inativa, será ativada"}
                            </span>
                          </span>
                          {escolhida && <CheckIcon className="w-5 h-5 shrink-0 text-sky-300" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {alertaErro}

          <Rodape>
            <button type="button" onClick={continuarEmpresa} disabled={pendente} className={`${botaoPrimarioGrande} w-full`}>
              {pendente ? "Conferindo..." : "Continuar"}
            </button>
          </Rodape>
        </>
      )}

      {/* Passo 3: links */}
      {passo === 3 && codigo && (
        <>
          <section className={`${card} p-5 flex flex-col gap-5`}>
            <label className="flex flex-col gap-1.5">
              <span className={rotulo}>Avaliação no Google</span>
              <div className="flex gap-2">
                <input
                  value={google}
                  onChange={(e) => {
                    setGoogle(e.target.value);
                    setErro(null);
                  }}
                  type="url"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="https://g.page/r/..."
                  className={campo}
                />
                <BotaoColar aoColar={setGoogle} />
              </div>
              <span className="text-xs text-slate-500">No Google, abra o perfil da empresa e toque em “Pedir avaliações”.</span>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className={rotulo}>Instagram</span>
              <div className="flex gap-2">
                <input
                  value={instagram}
                  onChange={(e) => {
                    setInstagram(e.target.value);
                    setErro(null);
                  }}
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="@perfil ou link"
                  className={campo}
                />
                <BotaoColar aoColar={setInstagram} />
              </div>
            </label>
          </section>

          {!google.trim() && <p className={caixaAviso}>Sem link do Google, o QR do Google desta placa vai dar 404.</p>}
          {!instagram.trim() && <p className={caixaAviso}>Sem Instagram, o QR do Instagram desta placa vai dar 404.</p>}
          {alertaErro}

          <Rodape>
            <button type="button" onClick={continuarLinks} className={`${botaoPrimarioGrande} w-full`}>
              Continuar
            </button>
          </Rodape>
        </>
      )}

      {/* Passo 4: revisar e ativar */}
      {passo === 4 && codigo && (
        <>
          <section className={`${card} p-5 flex flex-col divide-y divide-white/10`}>
            <LinhaResumo titulo="Placa">
              <span className="font-mono">{codigo.codigo}</span> · {codigo.tipoNome}
              {!codigo.ativo && " · será ativada"}
            </LinhaResumo>
            <LinhaResumo titulo="Empresa">
              {nomeEmpresa}{" "}
              <span className="font-mono text-slate-400">/{novaEmpresa ? slugNova : empresaEscolhida?.slug}</span>
              {novaEmpresa ? " · nova" : empresaEscolhida && !empresaEscolhida.ativo && " · será ativada"}
            </LinhaResumo>
            <LinhaResumo titulo="Google">{google || <span className="text-amber-200">Sem link: o QR vai dar 404</span>}</LinhaResumo>
            <LinhaResumo titulo="Instagram">{instagram || <span className="text-amber-200">Sem link: o QR vai dar 404</span>}</LinhaResumo>
          </section>

          {alertaErro}

          <Rodape>
            <button type="button" onClick={vincular} disabled={pendente} className={`${botaoPrimarioGrande} w-full`}>
              {pendente ? "Salvando..." : "Vincular e ativar"}
            </button>
          </Rodape>
        </>
      )}

      {/* Passo 5: gravar a tag e testar */}
      {passo === 5 && codigo && (
        <>
          <section className={`${card} p-5 flex items-start gap-3`}>
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              <CheckIcon className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="font-semibold">
                <span className="font-mono">{codigo.codigo}</span> pronta
              </p>
              <p className="text-sm text-slate-400">Vinculada a {nomeEmpresa} e ativa.</p>
            </div>
          </section>

          <section className={`${card} p-5 flex flex-col gap-4`}>
            <h2 className="text-lg font-semibold tracking-tight">Tag NFC</h2>
            <div className="flex flex-col gap-2">
              <span className={rotulo}>Link da tag</span>
              <p className="font-mono text-base break-all text-slate-100">{urlTag}</p>
            </div>

            {enderecoProvisorio ? (
              <p className={caixaAviso}>
                Este ambiente não tem o endereço de produção (NEXT_PUBLIC_SITE_URL). Grave a tag pelo painel de
                produção, senão a placa fica apontando para um endereço que não dura.
              </p>
            ) : temNfc ? (
              <div className="flex flex-col gap-3">
                {estadoTag === "gravando" || estadoTag === "conferindo" ? (
                  <AguardandoTag
                    texto={estadoTag === "gravando" ? "Encoste a tag e segure parada até confirmar" : "Encoste a tag para conferir"}
                    aoCancelar={pararNfc}
                  />
                ) : (
                  <>
                    {estadoTag === "gravada" && (
                      <p role="status" className="text-sm text-emerald-300">
                        Tag gravada. Confira lendo de volta.
                      </p>
                    )}
                    {estadoTag === "conferida" && (
                      <p role="status" className="text-sm text-emerald-300">
                        Conferida: a tag leva para o link certo.
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={gravarTag}
                        className={estadoTag === "parado" || estadoTag === "diferente" ? botaoPrimarioGrande : botaoSecundarioGrande}
                      >
                        {estadoTag === "parado" ? "Gravar tag NFC" : "Gravar de novo"}
                      </button>
                      <button
                        type="button"
                        onClick={conferirTag}
                        className={estadoTag === "gravada" ? botaoPrimarioGrande : botaoSecundarioGrande}
                      >
                        Conferir tag
                      </button>
                    </div>
                  </>
                )}
                {mensagemTag && (
                  <p role="alert" className={estadoTag === "diferente" ? caixaAviso : caixaErro}>
                    {mensagemTag}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <BotaoCopiar texto={urlTag} />
                <p className="text-sm text-slate-400">
                  Grave pelo app NFC Tools: Escrever &gt; Adicionar registro &gt; URL/URI &gt; cole o link &gt; Escrever.
                </p>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-2">
            <h2 className={rotulo}>Testar</h2>
            <div className="grid gap-2">
              <a href={`/r/${codigo.codigo}`} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
                Abrir página
              </a>
              <a href={`/r/${codigo.codigo}/google`} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
                Testar QR Google{!google && " (sem link: 404)"}
              </a>
              <a href={`/r/${codigo.codigo}/instagram`} target="_blank" rel="noopener noreferrer" className={botaoSecundario}>
                Testar QR Instagram{!instagram && " (sem link: 404)"}
              </a>
            </div>
          </section>

          <Rodape>
            <button type="button" onClick={aoRecomecar} className={`${botaoPrimarioGrande} w-full`}>
              Próxima placa
            </button>
          </Rodape>
        </>
      )}
    </div>
  );
}
