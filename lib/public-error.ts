export class PublicError extends Error {}

export function publicError(error: unknown, fallback: string) {
  return error instanceof PublicError ? error.message : fallback;
}
