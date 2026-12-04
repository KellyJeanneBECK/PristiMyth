import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import { AuthService } from '../../../core/auth/services/auth-service';
import { Register } from './register';

describe('Register', () => {
  const validValues = {
    pseudo: 'pseudoriginal',
    email: 'pseudoriginal@example.com',
    password: 'a-very-long-password',
    confirmPassword: 'a-very-long-password',
  };

  let fixture: ComponentFixture<Register>;
  let component: Register;
  let registerMock: Mock<AuthService['register']>;
  let navigateByUrlMock: Mock<Router['navigateByUrl']>;

  const element = () => fixture.nativeElement as HTMLElement;

  function submitForm(): void {
    element().querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
  }

  function errorMessages(): (string | undefined)[] {
    return Array.from(element().querySelectorAll('.error-message')).map((e) =>
      e.textContent?.trim(),
    );
  }

  beforeEach(async () => {
    registerMock = vi.fn<AuthService['register']>();
    navigateByUrlMock = vi.fn<Router['navigateByUrl']>().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [
        { provide: AuthService, useValue: { register: registerMock } },
        { provide: Router, useValue: { navigateByUrl: navigateByUrlMock } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('form validation', () => {
    it('should be invalid when empty', () => {
      expect(component.registerForm.invalid).toBe(true);
    });

    it('should be valid with correct values', () => {
      component.registerForm.setValue(validValues);

      expect(component.registerForm.valid).toBe(true);
    });

    it('should be valid without email (optional field)', () => {
      component.registerForm.setValue({ ...validValues, email: '' });

      expect(component.registerForm.valid).toBe(true);
    });

    it.each([
      { label: 'empty', pseudo: '', error: 'required' },
      { label: 'too short', pseudo: 'ab', error: 'minlength' },
      { label: 'too long', pseudo: 'a'.repeat(51), error: 'maxlength' },
      { label: 'with a space', pseudo: 'pierre paul jacques', error: 'pattern' },
      { label: 'with a forbidden character', pseudo: 'pseudoriginal@', error: 'pattern' },
    ])('should reject a pseudo that is $label', ({ pseudo, error }) => {
      component.registerForm.controls.pseudo.setValue(pseudo);

      expect(component.registerForm.controls.pseudo.hasError(error)).toBe(true);
    });

    it.each(['pseudoriginal', 'Élodie_01', 'a.b-c', 'a'.repeat(50)])(
      'should accept the pseudo "%s"',
      (pseudo) => {
        component.registerForm.controls.pseudo.setValue(pseudo);

        expect(component.registerForm.controls.pseudo.valid).toBe(true);
      },
    );

    it('should reject an invalid email', () => {
      component.registerForm.controls.email.setValue('pas-un-email');

      expect(component.registerForm.controls.email.hasError('email')).toBe(true);
    });

    it('should reject an email longer than 254 characters', () => {
      component.registerForm.controls.email.setValue('x'.repeat(255));

      expect(component.registerForm.controls.email.hasError('maxlength')).toBe(true);
    });

    it.each([
      { label: 'shorter than 12 characters', password: 'a'.repeat(11), error: 'minlength' },
      { label: 'longer than 128 characters', password: 'a'.repeat(129), error: 'maxlength' },
    ])('should reject a password $label', ({ password, error }) => {
      component.registerForm.controls.password.setValue(password);

      expect(component.registerForm.controls.password.hasError(error)).toBe(true);
    });

    it.each([12, 128])('should accept a password of %i characters', (length) => {
      component.registerForm.controls.password.setValue('a'.repeat(length));

      expect(component.registerForm.controls.password.valid).toBe(true);
    });

    it('should be invalid when the confirmation differs from the password', () => {
      component.registerForm.setValue({ ...validValues, confirmPassword: 'another-password' });

      expect(component.registerForm.hasError('passwordMismatch')).toBe(true);
      expect(component.registerForm.invalid).toBe(true);
    });

    it('should recheck the match when the password changes afterwards', () => {
      component.registerForm.setValue(validValues);

      component.registerForm.controls.password.setValue('a-completely-new-password');

      expect(component.registerForm.hasError('passwordMismatch')).toBe(true);
    });
  });

  describe('submit', () => {
    it('should not call register and should mark the fields as touched when the form is invalid', () => {
      component.submit();

      expect(registerMock).not.toHaveBeenCalled();
      expect(component.registerForm.controls.pseudo.touched).toBe(true);
      expect(component.registerForm.controls.confirmPassword.touched).toBe(true);
    });

    it('should not call register when the passwords differ', () => {
      component.registerForm.setValue({ ...validValues, confirmPassword: 'another-password' });

      component.submit();

      expect(registerMock).not.toHaveBeenCalled();
    });

    it('should send pseudo, email and password, without confirmPassword', () => {
      registerMock.mockReturnValue(of(undefined));
      component.registerForm.setValue(validValues);

      component.submit();

      expect(registerMock).toHaveBeenCalledTimes(1);
      expect(registerMock.mock.calls[0][0]).toStrictEqual({
        pseudo: 'pseudoriginal',
        email: 'pseudoriginal@example.com',
        password: 'a-very-long-password',
      });
    });

    it('should leave the email out of the payload when the field is empty', () => {
      registerMock.mockReturnValue(of(undefined));
      component.registerForm.setValue({ ...validValues, email: '' });

      component.submit();

      const payload = registerMock.mock.calls[0][0];
      expect(payload).toStrictEqual({ pseudo: 'pseudoriginal', password: 'a-very-long-password' });
      expect('email' in payload).toBe(false);
    });

    it('should navigate to /login when the registration succeeds', () => {
      registerMock.mockReturnValue(of(undefined));
      component.registerForm.setValue(validValues);

      component.submit();

      expect(navigateByUrlMock).toHaveBeenCalledWith('/login');
      expect(component.loading()).toBe(false);
      expect(component.errorMessage()).toBeNull();
    });

    it.each([
      { status: 0, message: 'Impossible de joindre le serveur.' },
      { status: 409, message: 'Pseudo ou email déjà utilisé.' },
      { status: 429, message: 'Trop de tentatives, réessayez dans quelques minutes.' },
      { status: 400, message: 'Une erreur est survenue, réessayez plus tard.' },
      { status: 500, message: 'Une erreur est survenue, réessayez plus tard.' },
    ])(
      'should show "$message" when the server answers with status $status',
      ({ status, message }) => {
        registerMock.mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
        component.registerForm.setValue(validValues);

        component.submit();

        expect(component.errorMessage()).toBe(message);
        expect(component.loading()).toBe(false);
        expect(navigateByUrlMock).not.toHaveBeenCalled();
      },
    );

    it('should show the generic message when the error is not an HTTP error', () => {
      registerMock.mockReturnValue(throwError(() => new Error('boom')));
      component.registerForm.setValue(validValues);

      component.submit();

      expect(component.errorMessage()).toBe('Une erreur est survenue, réessayez plus tard.');
    });

    it('should be loading while the request is pending and ignore a second submit', () => {
      const response$ = new Subject<void>();
      registerMock.mockReturnValue(response$);
      component.registerForm.setValue(validValues);

      component.submit();
      component.submit();

      expect(component.loading()).toBe(true);
      expect(registerMock).toHaveBeenCalledTimes(1);

      response$.next();
      response$.complete();

      expect(component.loading()).toBe(false);
    });

    it('should clear the previous error message when submitting again', () => {
      registerMock.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409 })));
      component.registerForm.setValue(validValues);
      component.submit();
      expect(component.errorMessage()).not.toBeNull();

      registerMock.mockReturnValueOnce(new Subject<void>());
      component.submit();

      expect(component.errorMessage()).toBeNull();
    });
  });

  describe('template', () => {
    it('should show the required messages after submitting an empty form', () => {
      submitForm();

      expect(errorMessages()).toStrictEqual([
        'Pseudo requis',
        'Mot de passe requis',
        'Confirmation du mot de passe requise',
      ]);
    });

    it('should show the mismatch message once the confirmation has been touched', () => {
      component.registerForm.setValue({ ...validValues, confirmPassword: 'another-password' });
      component.registerForm.controls.confirmPassword.markAsTouched();
      fixture.detectChanges();

      expect(errorMessages()).toStrictEqual(['Les mots de passe ne correspondent pas.']);
    });

    it('should not show the mismatch message before the confirmation has been touched', () => {
      component.registerForm.setValue({ ...validValues, confirmPassword: 'another-password' });
      fixture.detectChanges();

      expect(errorMessages()).toStrictEqual([]);
    });

    it('should show a rule message for an invalid email', () => {
      component.registerForm.controls.email.setValue('pas-un-email');
      component.registerForm.controls.email.markAsTouched();
      fixture.detectChanges();

      expect(errorMessages()).toStrictEqual(['Email invalide']);
    });

    it('should show the server error in an alert', () => {
      registerMock.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
      component.registerForm.setValue(validValues);

      submitForm();

      const alert = element().querySelector('[role="alert"]');
      expect(alert?.textContent?.trim()).toBe('Pseudo ou email déjà utilisé.');
    });

    it('should disable the submit button while the request is pending', () => {
      registerMock.mockReturnValue(new Subject<void>());
      component.registerForm.setValue(validValues);

      submitForm();

      const button = element().querySelector('button[type="submit"]') as HTMLButtonElement;
      expect(button.disabled).toBe(true);
      expect(button.textContent).toContain('Inscription en cours');
    });
  });
});
