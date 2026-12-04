import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { AuthService } from '../../../core/auth/services/auth-service';
import type { PublicUser } from '../../../core/auth/models/public-user';
import { Login } from './login';

describe('Login', () => {
  const user: PublicUser = {
    id: 'user-1',
    pseudo: 'pseudoriginal',
    email: 'pseudoriginal@example.com',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  const credentials = { identifier: 'pseudoriginal', password: 'password' };

  let fixture: ComponentFixture<Login>;
  let component: Login;
  let loginMock: Mock<AuthService['login']>;
  let navigateByUrlMock: Mock<Router['navigateByUrl']>;

  function submitForm(): void {
    const form = (fixture.nativeElement as HTMLElement).querySelector('form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  beforeEach(async () => {
    loginMock = vi.fn<AuthService['login']>();
    navigateByUrlMock = vi.fn<Router['navigateByUrl']>().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        { provide: AuthService, useValue: { login: loginMock } },
        { provide: Router, useValue: { navigateByUrl: navigateByUrlMock } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('form validation', () => {
    it('should be invalid when both fields are empty', () => {
      expect(component.loginForm.invalid).toBe(true);
    });

    it('should be invalid when only one field is filled', () => {
      component.loginForm.setValue({ identifier: 'pseudoriginal', password: '' });

      expect(component.loginForm.invalid).toBe(true);
    });

    it('should be valid when both fields are filled', () => {
      component.loginForm.setValue(credentials);

      expect(component.loginForm.valid).toBe(true);
    });
  });

  describe('submit', () => {
    it('should not call login and should mark the fields as touched when the form is invalid', () => {
      component.submit();

      expect(loginMock).not.toHaveBeenCalled();
      expect(component.loginForm.controls.identifier.touched).toBe(true);
      expect(component.loginForm.controls.password.touched).toBe(true);
    });

    it('should call login with the form values', () => {
      loginMock.mockReturnValue(of(user));
      component.loginForm.setValue(credentials);

      component.submit();

      expect(loginMock).toHaveBeenCalledTimes(1);
      expect(loginMock).toHaveBeenCalledWith(credentials);
    });

    it('should navigate to the home page when login succeeds', () => {
      loginMock.mockReturnValue(of(user));
      component.loginForm.setValue(credentials);

      component.submit();

      expect(navigateByUrlMock).toHaveBeenCalledWith('/');
      expect(component.loading()).toBe(false);
      expect(component.errorMessage()).toBeNull();
    });

    it.each([
      { status: 0, message: 'Impossible de joindre le serveur.' },
      { status: 401, message: 'Identifiants incorrects.' },
      {
        status: 429,
        message: 'Trop de tentatives, réessayez dans quelques minutes.',
      },
      {
        status: 500,
        message: 'Une erreur est survenue, réessayez plus tard.',
      },
    ])(
      'should show "$message" when the server answers with status $status',
      ({ status, message }) => {
        loginMock.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
        component.loginForm.setValue(credentials);

        component.submit();

        expect(component.errorMessage()).toBe(message);
        expect(component.loading()).toBe(false);
        expect(navigateByUrlMock).not.toHaveBeenCalled();
      },
    );

    it('should show the generic message when the error is not an HTTP error', () => {
      loginMock.mockReturnValue(throwError(() => new Error('boom')));
      component.loginForm.setValue(credentials);

      component.submit();

      expect(component.errorMessage()).toBe('Une erreur est survenue, réessayez plus tard.');
    });

    it('should be loading while the request is pending and ignore a second submit', () => {
      const response$ = new Subject<PublicUser>();
      loginMock.mockReturnValue(response$);
      component.loginForm.setValue(credentials);

      component.submit();
      component.submit();

      expect(component.loading()).toBe(true);
      expect(loginMock).toHaveBeenCalledTimes(1);

      response$.next(user);
      response$.complete();

      expect(component.loading()).toBe(false);
    });

    it('should clear the previous error message when submitting again', () => {
      loginMock.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401 })));
      component.loginForm.setValue(credentials);
      component.submit();
      expect(component.errorMessage()).not.toBeNull();

      loginMock.mockReturnValueOnce(new Subject<PublicUser>());
      component.submit();

      expect(component.errorMessage()).toBeNull();
    });
  });

  describe('template', () => {
    it('should show the required messages after submitting an empty form', () => {
      submitForm();

      const messages = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('.error-message'),
      ).map((element) => element.textContent?.trim());

      expect(messages).toStrictEqual(['Pseudo ou email requis', 'Mot de passe requis']);
    });

    it('should show the server error in an alert', () => {
      loginMock.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
      component.loginForm.setValue(credentials);

      submitForm();

      const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
      expect(alert?.textContent?.trim()).toBe('Identifiants incorrects.');
    });

    it('should disable the submit button while the request is pending', () => {
      loginMock.mockReturnValue(new Subject<PublicUser>());
      component.loginForm.setValue(credentials);

      submitForm();

      const button = (fixture.nativeElement as HTMLElement).querySelector(
        'button[type="submit"]',
      ) as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button.textContent).toContain('Connexion en cours');
    });
  });
});
