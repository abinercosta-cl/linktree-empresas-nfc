const MAX_KEYS = 10_000;

const windows = new Map<string, { count: number; resetAt: number }>();

// Janela fixa em memória: o contador é por processo e zera a cada restart.
export function checkRateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();

  if (windows.size >= MAX_KEYS) {
    for (const [storedKey, entry] of windows) {
      if (entry.resetAt <= now) windows.delete(storedKey);
    }
    // Nunca limpa tudo: isso zeraria os bloqueios de login ainda ativos.
    // O Map guarda a ordem de inserção, então os primeiros são os mais antigos.
    for (const storedKey of windows.keys()) {
      if (windows.size < MAX_KEYS) break;
      windows.delete(storedKey);
    }
  }

  const current = windows.get(key);

  if (!current || current.resetAt <= now) {
    // delete + set leva a janela renovada para o fim da ordem de inserção.
    windows.delete(key);
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  current.count += 1;

  return {
    allowed: current.count <= limit,
    retryAfterSeconds: Math.ceil((current.resetAt - now) / 1000),
  };
}

// Consulta a janela sem contar uma nova tentativa. Usado no login, onde só as
// falhas contam (registradas com checkRateLimit): logins bem-sucedidos não
// devem bloquear o administrador.
export function isRateLimited(key: string, limit: number) {
  const current = windows.get(key);
  return !!current && current.resetAt > Date.now() && current.count >= limit;
}
