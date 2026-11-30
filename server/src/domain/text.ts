/** Remove acentos e caixa para buscas ("Pokémon" casa com "pokemon"). */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** Normaliza o identificador de login: minúsculas, sem espaços e sem "@" inicial. */
export function normalizeIdentifier(identifier: string): string {
  return identifier.trim().toLowerCase().replace(/^@/, '');
}

/** "demo@gamedex.com" → "d***@gamedex.com" (e-mail mascarado). */
export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  if (!domain) return '***';
  return `${local.slice(0, 1)}***@${domain}`;
}

/** Arredonda para 1 casa decimal. */
export const round1 = (value: number) => Math.round(value * 10) / 10;
