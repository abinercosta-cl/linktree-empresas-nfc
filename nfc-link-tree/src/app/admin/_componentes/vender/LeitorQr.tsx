"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { botaoSecundario, caixaErro } from "../estilos";
import { construtorDetector, type DetectorCodigo } from "./recursos";

type Props = {
  aoLer: (texto: string) => void;
  aoCancelar: () => void;
};

type Decodificador = (video: HTMLVideoElement) => Promise<string | null>;

// BarcodeDetector (Chrome no Android) é nativo e rápido. Onde não existe
// (Safari no iPhone), o jsQR é carregado só agora, nesta tela, e lê quadros do
// vídeo reduzidos num canvas.
async function criarDecodificador(): Promise<Decodificador> {
  const Detector = construtorDetector();
  if (Detector) {
    const formatos = (await Detector.getSupportedFormats?.()) ?? ["qr_code"];
    if (formatos.includes("qr_code")) {
      const detector: DetectorCodigo = new Detector({ formats: ["qr_code"] });
      return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
    }
  }

  const { default: jsQR } = await import("jsqr");
  const canvas = document.createElement("canvas");
  const contexto = canvas.getContext("2d", { willReadFrequently: true });
  return async (video) => {
    if (!contexto || !video.videoWidth) return null;
    // Só a área da mira (o quadrado central, 64% do lado menor), reduzida a no
    // máximo 480px: menos pixels por quadro para o jsQR no iPhone.
    const lado = Math.round(Math.min(video.videoWidth, video.videoHeight) * 0.64);
    const x = Math.round((video.videoWidth - lado) / 2);
    const y = Math.round((video.videoHeight - lado) / 2);
    const destino = Math.min(lado, 480);
    // Redimensionar o canvas realoca a memória dele: só quando o vídeo muda.
    if (canvas.width !== destino) {
      canvas.width = destino;
      canvas.height = destino;
    }
    contexto.drawImage(video, x, y, lado, lado, 0, 0, destino, destino);
    const imagem = contexto.getImageData(0, 0, destino, destino);
    return jsQR(imagem.data, destino, destino, { inversionAttempts: "dontInvert" })?.data ?? null;
  };
}

function mensagemErroCamera(error: unknown): string {
  const nome = error instanceof DOMException ? error.name : "";
  if (nome === "NotAllowedError") return "A câmera foi bloqueada. Libere a câmera para este site nas configurações do navegador e tente de novo.";
  if (nome === "NotFoundError" || nome === "OverconstrainedError") return "Não encontramos uma câmera neste aparelho.";
  if (nome === "NotReadableError") return "A câmera está em uso por outro app. Feche-o e tente de novo.";
  return "Não deu para abrir a câmera. Digite o código ou use a lista de coringas.";
}

// Câmera traseira, aberta só porque o usuário tocou em "Escanear". O stream é
// desligado ao ler, ao cancelar e ao desmontar (trocar de passo ou sair da tela).
export default function LeitorQr({ aoLer, aoCancelar }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Evento de efeito: chama sempre o aoLer mais recente sem reiniciar a câmera.
  const avisarLeitura = useEffectEvent((texto: string) => aoLer(texto));

  useEffect(() => {
    let ativo = true;
    let stream: MediaStream | null = null;
    let espera: ReturnType<typeof setTimeout> | undefined;

    const desligar = () => {
      ativo = false;
      clearTimeout(espera);
      stream?.getTracks().forEach((faixa) => faixa.stop());
      stream = null;
    };

    (async () => {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new DOMException("A câmera exige HTTPS", "SecurityError");
        }
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        const video = videoRef.current;
        if (!ativo || !video) return desligar();
        video.srcObject = stream;
        await video.play();
        const decodificar = await criarDecodificador();

        const procurar = async () => {
          if (!ativo) return;
          const texto = await decodificar(video).catch(() => null);
          if (!ativo) return;
          if (texto) {
            desligar();
            avisarLeitura(texto);
            return;
          }
          espera = setTimeout(procurar, 150);
        };
        procurar();
      } catch (error) {
        if (!ativo) return;
        desligar();
        setErro(
          error instanceof DOMException && error.name === "SecurityError"
            ? "A câmera só funciona com HTTPS. Abra o painel pelo endereço https://."
            : mensagemErroCamera(error),
        );
      }
    })();

    return desligar;
  }, []);

  return (
    <div className="flex flex-col gap-3">
      {erro ? (
        <p role="alert" className={caixaErro}>
          {erro}
        </p>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black aspect-square">
          <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
          {/* Moldura de mira: só orienta onde pôr o QR. */}
          <div className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-white/70" />
          <p className="absolute inset-x-0 bottom-0 bg-black/60 px-3 py-2 text-center text-sm text-slate-100">
            Aponte para qualquer um dos QRs da placa
          </p>
        </div>
      )}
      <button type="button" onClick={aoCancelar} className={botaoSecundario}>
        {erro ? "Voltar" : "Cancelar"}
      </button>
    </div>
  );
}
