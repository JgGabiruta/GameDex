/**
 * Formato das requisições de autenticação. As regras de negócio (regex do
 * usuário, tamanho da senha...) ficam no service, com as mesmas mensagens
 * do app; aqui só garantimos os TIPOS.
 */
import { z } from 'zod';

import { SOCIAL_PROVIDERS } from '../../domain/constants';

export const registerBody = z.object({
  name: z.string({ error: 'Informe seu nome.' }),
  username: z.string({
    error: 'O nome de usuário deve ter de 3 a 20 caracteres: letras, números, "." ou "_".',
  }),
  email: z.string({ error: 'Informe um e-mail válido.' }),
  password: z.string({ error: 'A senha deve ter pelo menos 6 caracteres.' }),
});

export const loginBody = z.object({
  identifier: z.string({ error: 'Preencha e-mail/usuário e senha.' }),
  password: z.string({ error: 'Preencha e-mail/usuário e senha.' }),
});

export const socialBody = z.object({
  provider: z.enum(SOCIAL_PROVIDERS, { error: 'Provedor de login inválido.' }),
});

export const forgotPasswordBody = z.object({
  identifier: z.string({ error: 'Digite seu e-mail ou usuário no campo acima.' }),
});

export type RegisterBody = z.infer<typeof registerBody>;
export type LoginBody = z.infer<typeof loginBody>;
export type SocialBody = z.infer<typeof socialBody>;
export type ForgotPasswordBody = z.infer<typeof forgotPasswordBody>;
