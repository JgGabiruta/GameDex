import type { Request, Response } from 'express';

import type { ForgotPasswordBody, LoginBody, RegisterBody } from './auth.schemas';
import * as authService from './auth.service';

export async function register(req: Request, res: Response) {
  res.status(201).json(await authService.register(req.body as RegisterBody));
}

export async function login(req: Request, res: Response) {
  res.json(await authService.login(req.body as LoginBody));
}

export async function social(_req: Request, res: Response) {
  res.json(await authService.socialLogin());
}

export async function forgotPassword(req: Request, res: Response) {
  res.json(await authService.forgotPassword(req.body as ForgotPasswordBody));
}
