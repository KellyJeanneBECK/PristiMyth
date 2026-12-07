import { HttpErrorResponse } from '@angular/common/http';
import {
  GENERIC_ERROR_MESSAGE,
  NOT_FOUND_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  toServerErrorMessages,
} from './server-errors';

describe('toServerErrorMessages', () => {
  const httpError = (status: number, error: unknown = null) =>
    new HttpErrorResponse({ status, error });

  it('should return the messages of a 400 with an array of messages', () => {
    const error = httpError(400, {
      message: ['title must not be blank', 'synopsis must not be blank'],
    });

    expect(toServerErrorMessages(error)).toEqual([
      'title must not be blank',
      'synopsis must not be blank',
    ]);
  });

  it('should return the message of a 400 with a single message', () => {
    const error = httpError(400, { message: 'Question "nom" cannot have options' });

    expect(toServerErrorMessages(error)).toEqual(['Question "nom" cannot have options']);
  });

  it.each([
    ['without body', null],
    ['without message', { statusCode: 400 }],
    ['with an empty array', { message: [] }],
    ['with a non-text message', { message: 42 }],
  ])('should return the generic message for a 400 %s', (_case, body) => {
    expect(toServerErrorMessages(httpError(400, body))).toEqual([GENERIC_ERROR_MESSAGE]);
  });

  it('should return the session message for a 401', () => {
    expect(toServerErrorMessages(httpError(401))).toEqual([SESSION_EXPIRED_MESSAGE]);
  });

  it('should return the not found message for a 404', () => {
    expect(toServerErrorMessages(httpError(404))).toEqual([NOT_FOUND_MESSAGE]);
  });

  it.each([500, 503, 0])('should return the generic message for a %i', (status) => {
    expect(toServerErrorMessages(httpError(status))).toEqual([GENERIC_ERROR_MESSAGE]);
  });

  it('should return the generic message for an error that is not HTTP', () => {
    expect(toServerErrorMessages(new Error('boom'))).toEqual([GENERIC_ERROR_MESSAGE]);
  });
});
