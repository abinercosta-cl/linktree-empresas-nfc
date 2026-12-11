"use client";

import { useEffect, useRef } from "react";

interface TrackPageViewProps {
  empresaId: string;
  origem?: string;
}

export default function TrackPageView({ empresaId, origem }: TrackPageViewProps) {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (trackedRef.current) return;
    trackedRef.current = true;

    let source = origem;
    if (!source && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      // ?o=qr|nfc é o parâmetro atual; ?src= segue valendo para QRs e tags já gravados.
      const o = params.get("o");
      source = o === "qr" || o === "nfc" ? o : params.get("src") || undefined;
    }

    const payload = JSON.stringify({
      empresaId,
      tipo: "view",
      origem: source || "direto",
    });

    try {
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/track", blob);
      } else {
        fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // Telemetria é best-effort: uma falha aqui não pode afetar a navegação.
    }
  }, [empresaId, origem]);

  return null;
}
