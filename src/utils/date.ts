/**
 * Formatação de datas em pt-BR no estilo do protótipo.
 *
 * Feito "à mão" (sem Intl) porque o resultado do Intl varia entre engines
 * ("12 de nov. de 2026") e o protótipo usa o formato curto "12 nov. 2026".
 */

const MONTHS_SHORT = [
  'jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.',
  'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.',
];

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-11-12T..." → "12 nov. 2026" (ex.: "Concluído · 12 nov. 2026"). */
export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

/** Date → "13 / 11 / 2026" (campo de data do modal de registro). */
export function formatDateField(date: Date): string {
  return `${pad(date.getDate())} / ${pad(date.getMonth() + 1)} / ${date.getFullYear()}`;
}

/**
 * Tempo relativo CURTO, usado no feed: "agora", "há 5 min", "há 2 h",
 * "há 3 d", e a data curta para mais de 30 dias.
 */
export function formatRelativeShort(iso: string, now: number = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  if (diff < MINUTE) return 'agora';
  if (diff < HOUR) return `há ${Math.floor(diff / MINUTE)} min`;
  if (diff < DAY) return `há ${Math.floor(diff / HOUR)} h`;
  if (diff < 30 * DAY) return `há ${Math.floor(diff / DAY)} d`;
  return formatShortDate(iso);
}

/**
 * Tempo relativo LONGO, usado nas listas: "Atualizada hoje",
 * "Atualizada há 2 dias", "Atualizada há 3 semanas".
 * Devolve só o trecho variável: "hoje", "ontem", "há 2 dias"...
 */
export function formatRelativeDays(iso: string, now: number = Date.now()): string {
  const startOfDay = (t: number) => {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const days = Math.round((startOfDay(now) - startOfDay(new Date(iso).getTime())) / DAY);
  if (days <= 0) return 'hoje';
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? 'há 1 semana' : `há ${weeks} semanas`;
  }
  if (days < 365) {
    const months = Math.floor(days / 30);
    return months === 1 ? 'há 1 mês' : `há ${months} meses`;
  }
  const years = Math.floor(days / 365);
  return years === 1 ? 'há 1 ano' : `há ${years} anos`;
}

/** Datas relativas a "agora" — usadas nos mocks para o feed parecer vivo. */
export const hoursAgo = (h: number) => new Date(Date.now() - h * HOUR).toISOString();
export const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

/** "Hoje" sem horário (00:00 local) em ISO — útil como data padrão. */
export function todayISO(): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0); // meio-dia evita "pular" de dia por fuso horário
  return d.toISOString();
}
