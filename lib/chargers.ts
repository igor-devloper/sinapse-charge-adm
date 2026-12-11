// Regras de apresentação do status de um carregador. Sem dependência de servidor:
// serve tanto às páginas quanto aos componentes de cliente.

export const ONLINE_WINDOW_MS = 5 * 60 * 1000;

export type ChargerState = "PENDING" | "OFFLINE" | "FAULTED" | "IN_USE" | "AVAILABLE" | "DISABLED";

type StateInput = {
  pairedAt: Date | string | null;
  lastHeartbeatAt: Date | string | null;
  isActive: boolean;
  connectors: { status: "AVAILABLE" | "OCCUPIED" | "UNAVAILABLE" | "FAULTED" }[];
};

export function isOnline(lastHeartbeatAt: Date | string | null, now = Date.now()) {
  if (!lastHeartbeatAt) return false;
  return now - new Date(lastHeartbeatAt).getTime() <= ONLINE_WINDOW_MS;
}

export function chargerState(charger: StateInput, now = Date.now()): ChargerState {
  if (!charger.isActive) return "DISABLED";
  if (!charger.pairedAt) return "PENDING";
  if (!isOnline(charger.lastHeartbeatAt, now)) return "OFFLINE";
  if (charger.connectors.some((c) => c.status === "FAULTED")) return "FAULTED";
  if (charger.connectors.some((c) => c.status === "OCCUPIED")) return "IN_USE";
  return "AVAILABLE";
}

export const STATE_LABEL: Record<ChargerState, string> = {
  PENDING: "Aguardando conexão",
  OFFLINE: "Offline",
  FAULTED: "Com falha",
  IN_USE: "Em uso",
  AVAILABLE: "Disponível",
  DISABLED: "Desabilitado",
};

// Mesma semântica do painel antigo: "Preparing" não garante cabo plugado.
export const OCPP_STATUS_LABEL: Record<string, string> = {
  Available: "Livre",
  Preparing: "Preparando",
  Charging: "Carregando",
  SuspendedEV: "Pausado pelo veículo",
  SuspendedEVSE: "Pausado pelo carregador",
  Finishing: "Finalizando",
  Reserved: "Reservado",
  Unavailable: "Indisponível",
  Faulted: "Com falha",
};

export const EVENT_TYPE_LABEL: Record<string, string> = {
  CONNECTED: "Conexão",
  DISCONNECTED: "Desconexão",
  BOOT: "Inicialização",
  PAIRED: "Pareamento",
  STATUS: "Status do conector",
  TRANSACTION_START: "Recarga iniciada",
  TRANSACTION_STOP: "Recarga finalizada",
  REMOTE_COMMAND: "Comando remoto",
  REJECTED: "Recusado",
  CONFIG: "Configuração",
  ERROR: "Erro",
};

export const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const kwh = (wh: number) =>
  `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(wh / 1000)} kWh`;

export function formatDateTime(date: Date | string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "medium", timeZone: "America/Sao_Paulo" }).format(new Date(date));
}

export function formatRelative(date: Date | string | null, now = Date.now()) {
  if (!date) return "nunca";
  const seconds = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000));
  if (seconds < 60) return "agora há pouco";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `há ${hours} h`;
  return `há ${Math.round(hours / 24)} dias`;
}

/** "1 recarga", "3 recargas": concordância de número nas contagens exibidas. */
export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
