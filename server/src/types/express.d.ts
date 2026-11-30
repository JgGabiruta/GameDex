/** Campos que os middlewares adicionam à requisição do Express. */
declare global {
  namespace Express {
    interface Request {
      /** Id (inteiro) do usuário autenticado — definido por `requireAuth`. */
      userId?: number;
    }
  }
}

export {};
