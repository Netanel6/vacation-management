/** An expected failure that the client should be told about. Anything else becomes a generic 500. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const unauthenticated = () => new AppError(401, "UNAUTHENTICATED", "Sign in to continue");
export const invalidCredentials = () => new AppError(401, "INVALID_CREDENTIALS", "Wrong email or password");
