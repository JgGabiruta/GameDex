import { Router } from 'express';

import { validate } from '../../middlewares/validate';
import * as controller from './auth.controller';
import { forgotPasswordBody, loginBody, registerBody, socialBody } from './auth.schemas';

/** Rotas públicas (sem token). O limitador de tentativas é aplicado no app.ts. */
export const authRouter = Router();

authRouter.post('/register', validate({ body: registerBody }), controller.register);
authRouter.post('/login', validate({ body: loginBody }), controller.login);
authRouter.post('/social', validate({ body: socialBody }), controller.social);
authRouter.post('/forgot-password', validate({ body: forgotPasswordBody }), controller.forgotPassword);
