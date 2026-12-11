import "server-only";

// Janela deslizante em memória, por instância. Barra varredura de códigos em rotas públicas;
// não substitui um limitador distribuído (WAF/Redis) se a escala exigir.
const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return { ok: false as const, retryAfterSeconds: Math.ceil((windowMs - (now - recent[0])) / 1000) };
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5_000) {
    for (const [name, times] of hits) {
      if (times.every((time) => now - time >= windowMs)) hits.delete(name);
    }
  }
  return { ok: true as const };
}
