/**
 * Autenticação: cadastro, login (e-mail OU usuário), login social simulado e
 * "esqueci minha senha" simulado. Mesmas regras e mensagens do
 * GameDexContext.tsx (signUp / signIn / signInWithProvider / requestPasswordReset).
 */
import type { AuthResponseDTO } from '../../domain/api-types';
import {
  DEMO_USERNAME,
  EMAIL_REGEX,
  MAX_NAME_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  USERNAME_REGEX,
} from '../../domain/constants';
import { maskEmail, normalizeIdentifier } from '../../domain/text';
import { badRequest, conflict, notFound, unauthorized } from '../../lib/http-error';
import { signAccessToken } from '../../lib/jwt';
import { hashPassword, verifyPasswordOrDummy } from '../../lib/password';
import { prisma } from '../../lib/prisma';
import { loadUserDTO } from '../users/users.service';
import type { ForgotPasswordBody, LoginBody, RegisterBody } from './auth.schemas';

async function authResponse(userId: number): Promise<AuthResponseDTO> {
  return { token: signAccessToken(userId), user: await loadUserDTO(userId, userId) };
}

/** E-mails e usernames são sempre gravados em minúsculas, então a busca é exata. */
function findByIdentifier(identifier: string) {
  const id = normalizeIdentifier(identifier);
  if (!id) return Promise.resolve(null);
  return prisma.usuario.findFirst({
    where: { OR: [{ email: id }, { username: id }] },
    select: { id: true, email: true, senhaHash: true },
  });
}

export async function register(input: RegisterBody): Promise<AuthResponseDTO> {
  const name = input.name.trim();
  const username = normalizeIdentifier(input.username);
  const email = input.email.trim().toLowerCase();

  if (!name) throw badRequest('Informe seu nome.');
  if (name.length > MAX_NAME_LENGTH) {
    throw badRequest(`O nome pode ter no máximo ${MAX_NAME_LENGTH} caracteres.`);
  }
  if (!USERNAME_REGEX.test(username)) {
    throw badRequest(
      'O nome de usuário deve ter de 3 a 20 caracteres: letras, números, "." ou "_".',
    );
  }
  if (!EMAIL_REGEX.test(email) || email.length > 150) throw badRequest('Informe um e-mail válido.');
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    throw badRequest(`A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (input.password.length > MAX_PASSWORD_LENGTH) {
    throw badRequest(`A senha pode ter no máximo ${MAX_PASSWORD_LENGTH} caracteres.`);
  }

  if (await prisma.usuario.findUnique({ where: { email }, select: { id: true } })) {
    throw conflict('Já existe uma conta com esse e-mail.');
  }
  if (await prisma.usuario.findUnique({ where: { username }, select: { id: true } })) {
    throw conflict('Esse nome de usuário já está em uso.');
  }

  const usuario = await prisma.usuario.create({
    data: {
      nomeCompleto: name,
      username,
      email,
      senhaHash: await hashPassword(input.password),
      bio: '',
    },
    select: { id: true },
  });
  return authResponse(usuario.id);
}

export async function login(input: LoginBody): Promise<AuthResponseDTO> {
  if (!input.identifier.trim() || !input.password) {
    throw badRequest('Preencha e-mail/usuário e senha.');
  }
  const usuario = await findByIdentifier(input.identifier);
  // Sempre roda o bcrypt (mesmo sem usuário) para não revelar quais contas existem.
  const valid = await verifyPasswordOrDummy(input.password, usuario?.senhaHash);
  if (!usuario || !valid) throw unauthorized('E-mail, usuário ou senha incorretos.');
  return authResponse(usuario.id);
}

/**
 * Login social SIMULADO (Google/Apple): entra com a conta de demonstração.
 * Uma integração real validaria o token do provedor (OAuth) aqui.
 */
export async function socialLogin(): Promise<AuthResponseDTO> {
  const demo = await prisma.usuario.findUnique({
    where: { username: DEMO_USERNAME },
    select: { id: true },
  });
  if (!demo) throw notFound('Não foi possível entrar agora.');
  return authResponse(demo.id);
}

/**
 * "Esqueci minha senha" SIMULADO: confirma que a conta existe e devolve o
 * e-mail MASCARADO para onde o link "foi" enviado (nenhum e-mail é enviado).
 */
export async function forgotPassword(input: ForgotPasswordBody): Promise<{ email: string }> {
  if (!input.identifier.trim()) throw badRequest('Digite seu e-mail ou usuário no campo acima.');
  const usuario = await findByIdentifier(input.identifier);
  if (!usuario) throw notFound('Não encontramos uma conta com esses dados.');
  return { email: maskEmail(usuario.email) };
}
