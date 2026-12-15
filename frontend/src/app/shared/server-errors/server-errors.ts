import { HttpErrorResponse } from '@angular/common/http';

export const GENERIC_ERROR_MESSAGE = 'Une erreur est survenue, veuillez réessayer.';
export const SESSION_EXPIRED_MESSAGE = 'Votre session a expiré, veuillez vous reconnecter.';
export const NOT_FOUND_MESSAGE = "Cet élément n'existe plus ou n'est plus accessible.";

export function toServerErrorMessages(error: unknown): string[] {
  if (!(error instanceof HttpErrorResponse)) {
    return [GENERIC_ERROR_MESSAGE];
  }

  if (error.status === 401) {
    return [SESSION_EXPIRED_MESSAGE];
  }

  if (error.status === 404) {
    return [NOT_FOUND_MESSAGE];
  }

  if (error.status === 400) {
    const body: unknown = error.error;
    const message =
      typeof body === 'object' && body !== null && 'message' in body ? body.message : undefined;

    if (typeof message === 'string' && message !== '') {
      return [message];
    }

    if (Array.isArray(message)) {
      const messages = message.filter(
        (item): item is string => typeof item === 'string' && item !== '',
      );
      if (messages.length > 0) {
        return messages;
      }
    }
  }

  return [GENERIC_ERROR_MESSAGE];
}

export function isNotFoundError(error: unknown): boolean {
  return error instanceof HttpErrorResponse && (error.status === 404 || error.status === 400);
}
