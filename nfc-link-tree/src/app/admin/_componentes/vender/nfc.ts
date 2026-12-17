"use client";

import { construtorNdef, type RegistroNdef } from "./recursos";

// Leitura e gravação de tags NFC pelo navegador (Web NFC, Chrome no Android).
// Tudo recebe um AbortSignal: cancelar, trocar de passo ou sair da tela para o
// leitor na hora, sem deixar o NFC do aparelho preso esperando uma tag.

function textoDoRegistro(registro: RegistroNdef): string | null {
  if ((registro.recordType !== "url" && registro.recordType !== "absolute-url") || !registro.data) return null;
  return new TextDecoder(registro.encoding || "utf-8").decode(registro.data);
}

function abortado(): DOMException {
  return new DOMException("Leitura cancelada", "AbortError");
}

// Espera uma tag e devolve a primeira URL gravada nela.
export async function lerUrlDaTag(signal: AbortSignal): Promise<string> {
  const Construtor = construtorNdef();
  if (!Construtor) throw new DOMException("Sem Web NFC", "NotSupportedError");
  if (signal.aborted) throw abortado();

  const leitor = new Construtor();
  const lida = new Promise<string>((resolve, reject) => {
    signal.addEventListener("abort", () => reject(abortado()), { once: true });
    leitor.onreadingerror = () => reject(new DOMException("Não deu para ler a tag", "NotReadableError"));
    leitor.onreading = (evento) => {
      for (const registro of evento.message.records) {
        const url = textoDoRegistro(registro);
        if (url) return resolve(url);
      }
      reject(new DOMException("A tag não tem um link gravado", "DataError"));
    };
  });
  await leitor.scan({ signal });
  return lida;
}

// Grava a URL como registro "url" (sem ?o=nfc: o servidor já marca a origem).
export async function gravarUrlNaTag(url: string, signal: AbortSignal): Promise<void> {
  const Construtor = construtorNdef();
  if (!Construtor) throw new DOMException("Sem Web NFC", "NotSupportedError");
  await new Construtor().write({ records: [{ recordType: "url", data: url }] }, { signal });
}

// Mensagem para quem está no balcão, a partir do erro do navegador.
export function mensagemErroNfc(error: unknown): string {
  const nome = error instanceof DOMException ? error.name : "";
  switch (nome) {
    case "AbortError":
      return "Cancelado.";
    case "NotAllowedError":
      return "O navegador não liberou o NFC. Toque no cadeado da barra de endereço, permita NFC para este site e tente de novo.";
    case "NotSupportedError":
      return "Este aparelho não lê nem grava NFC pelo navegador. Use o app NFC Tools.";
    case "NotReadableError":
      return "Não deu para acessar o NFC. Confira se o NFC do aparelho está ligado e encoste a tag de novo.";
    case "NetworkError":
      return "A tag se afastou antes de terminar. Encoste e segure parada até aparecer a confirmação.";
    case "DataError":
      return "A tag não tem um link gravado.";
    default:
      return "Não deu certo com a tag. Encoste de novo, sem mexer, por um ou dois segundos.";
  }
}
