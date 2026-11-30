/** Hash de senhas com bcrypt (bcryptjs, custo 10). */
import bcrypt from 'bcryptjs';

export const BCRYPT_COST = 10;

export function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

export function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

/**
 * Hash "falso" usado quando o usuário não existe: a comparação leva o mesmo
 * tempo, então não dá para descobrir quais e-mails têm conta pelo tempo de
 * resposta do login.
 */
const DUMMY_HASH = bcrypt.hashSync('gamedex-dummy-password', BCRYPT_COST);

export async function verifyPasswordOrDummy(plain: string, hash: string | undefined) {
  const ok = await bcrypt.compare(plain, hash ?? DUMMY_HASH);
  return hash !== undefined && ok;
}
