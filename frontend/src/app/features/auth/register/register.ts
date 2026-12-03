import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth/services/auth-service';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { passwordMatchValidator } from './password-match-validator';

const GENERIC_ERROR = 'Une erreur est survenue, réessayez plus tard.';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-register',
  templateUrl: './register.html',
})
export class Register {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly registerForm = this.fb.nonNullable.group(
    {
      pseudo: [
        '',
        [
          Validators.required,
          Validators.minLength(3),
          Validators.maxLength(50),
          Validators.pattern(/^[\p{L}\p{N}_.-]+$/u),
        ],
      ],
      email: ['', [Validators.email, Validators.maxLength(254)]],
      password: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(128)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: [passwordMatchValidator] },
  );

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  submit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);

    const { pseudo, email, password } = this.registerForm.getRawValue();

    this.authService.register({ pseudo, password, ...(email !== '' ? { email } : {}) }).subscribe({
      next: () => {
        this.loading.set(false);
        void this.router.navigateByUrl('/login');
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(this.toErrorMessage(error));
      },
    });
  }

  private toErrorMessage(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return GENERIC_ERROR;
    }

    switch (error.status) {
      case 0:
        return 'Impossible de joindre le serveur.';
      case 409:
        return 'Pseudo ou email déjà utilisé.';
      case 429:
        return 'Trop de tentatives, réessayez dans quelques minutes.';
      default:
        return GENERIC_ERROR;
    }
  }
}
