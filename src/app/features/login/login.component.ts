import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { isSafeReturnUrl } from '../../core/utils/login-url';

const INVALID_CREDENTIALS_MESSAGE = 'Usuário ou senha inválidos';
const CONNECTION_ERROR_MESSAGE = 'Erro de conexão. Tente novamente.';
const DEFAULT_REDIRECT = '/dashboard';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './login.component.scss'
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly queryParams = inject(ActivatedRoute).snapshot.queryParamMap;

  errorMessage: string | null = null;
  // FE-1: aviso exibido so quando o login foi aberto por sessao expirada; some no primeiro submit.
  showSessionExpiredNotice = this.queryParams.get('sessionExpired') === 'true';

  readonly form = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required]
  });

  onSubmit(): void {
    this.errorMessage = null;
    this.showSessionExpiredNotice = false;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { username, password } = this.form.getRawValue();

    this.authService.login({ username, password }).subscribe({
      next: () => this.router.navigateByUrl(this.redirectUrl()),
      error: (err: HttpErrorResponse) => {
        this.errorMessage = err.status === 401 ? INVALID_CREDENTIALS_MESSAGE : CONNECTION_ERROR_MESSAGE;
      }
    });
  }

  private redirectUrl(): string {
    const returnUrl = this.queryParams.get('returnUrl');
    return isSafeReturnUrl(returnUrl) ? returnUrl : DEFAULT_REDIRECT;
  }
}
