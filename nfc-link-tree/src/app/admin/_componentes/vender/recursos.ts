"use client";

import { useSyncExternalStore } from "react";

// Tipos mínimos do Web NFC (Chrome no Android) e do BarcodeDetector, que o
// TypeScript ainda não traz na lib "dom".
export type RegistroNdef = { recordType: string; data?: DataView; encoding?: string };
export type LeituraNdef = { message: { records: RegistroNdef[] } };
export type LeitorNdef = {
  scan(opcoes?: { signal?: AbortSignal }): Promise<void>;
  write(mensagem: { records: { recordType: string; data: string }[] }, opcoes?: { signal?: AbortSignal; overwrite?: boolean }): Promise<void>;
  onreading: ((evento: LeituraNdef) => void) | null;
  onreadingerror: ((evento: Event) => void) | null;
};
type ConstrutorNdef = new () => LeitorNdef;

export type DetectorCodigo = { detect(fonte: CanvasImageSource): Promise<{ rawValue: string }[]> };
type ConstrutorDetector = {
  new (opcoes: { formats: string[] }): DetectorCodigo;
  getSupportedFormats?: () => Promise<string[]>;
};

type JanelaComApis = Window & { NDEFReader?: ConstrutorNdef; BarcodeDetector?: ConstrutorDetector };

export function construtorNdef(): ConstrutorNdef | undefined {
  return (window as JanelaComApis).NDEFReader;
}

export function construtorDetector(): ConstrutorDetector | undefined {
  return (window as JanelaComApis).BarcodeDetector;
}

const semAssinatura = () => () => {};

// Lê uma capacidade do navegador sem quebrar a hidratação: no servidor (e no
// primeiro render do cliente) vale `false`; depois, o valor real. O `ler` só
// roda no navegador, então pode usar window e navigator direto.
function useNoNavegador(ler: () => boolean): boolean {
  return useSyncExternalStore(semAssinatura, ler, () => false);
}

// Web NFC só existe no Chrome do Android, e só em HTTPS.
export function useTemNfc(): boolean {
  return useNoNavegador(() => Boolean(construtorNdef()));
}

export function useTemColar(): boolean {
  return useNoNavegador(() => typeof navigator.clipboard?.readText === "function");
}

export function useTemCamera(): boolean {
  return useNoNavegador(() => typeof navigator.mediaDevices?.getUserMedia === "function");
}
