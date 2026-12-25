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
export const forbidden = () => new AppError(403, "FORBIDDEN", "You are not allowed to do this");
export const requestNotFound = () => new AppError(404, "NOT_FOUND", "Vacation request not found");
export const overlap = () =>
  new AppError(409, "OVERLAP", "These dates overlap another pending or approved request of yours", {
    startDate: "Overlaps an existing request",
  });
