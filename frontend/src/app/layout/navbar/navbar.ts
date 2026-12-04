import { Component, signal, computed, inject } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { AuthService } from '../../core/auth/services/auth-service';

@Component({
  imports: [RouterLink],
  selector: 'app-navbar',
  styleUrl: './navbar.scss',
  templateUrl: './navbar.html',
})
export class Navbar {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  protected readonly isAuthenticated = this.authService.isAuthenticated;

  readonly isMenuOpen = signal(false);
  readonly titleMenu = computed(() => {
    return this.isMenuOpen() ? 'Fermer navigation' : 'Ouvrir navigation';
  });

  toggleMenu(): void {
    this.isMenuOpen.set(!this.isMenuOpen());
  }
  closeMenu(): void {
    this.isMenuOpen.set(false);
  }

  logout(): void {
    this.closeMenu();
    this.authService.logout().subscribe();
    void this.router.navigateByUrl('/');
  }
}
