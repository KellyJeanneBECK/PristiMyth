import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/auth/services/auth-service';
import { Home } from './home';

describe('Home', () => {
  const isAuthenticated = signal(false);

  let fixture: ComponentFixture<Home>;
  let component: Home;

  const element = () => fixture.nativeElement as HTMLElement;
  const text = () => element().textContent ?? '';
  const loginLink = () => element().querySelector<HTMLAnchorElement>('a[href="/login"]');

  beforeEach(async () => {
    isAuthenticated.set(false);

    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated } }],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('when the user is not authenticated', () => {
    it('should show the welcome text', () => {
      expect(text()).toContain('contrée de PristiMyth');
    });

    it('should show a link to the login page', () => {
      const link = loginLink();

      expect(link).not.toBeNull();
      expect(link!.textContent).toContain('Je me connecte');
    });

    it('should not show the connected message', () => {
      expect(text()).not.toContain('Vous êtes connecté');
    });
  });

  describe('when the user is authenticated', () => {
    beforeEach(() => {
      isAuthenticated.set(true);
      fixture.detectChanges();
    });

    it('should show the connected message', () => {
      expect(text()).toContain('Vous êtes connecté');
    });

    it('should neither show the welcome text nor the login link', () => {
      expect(text()).not.toContain('contrée de PristiMyth');
      expect(loginLink()).toBeNull();
    });

    it('should go back to the visitor content when the session ends', () => {
      isAuthenticated.set(false);
      fixture.detectChanges();

      expect(loginLink()).not.toBeNull();
      expect(text()).not.toContain('Vous êtes connecté');
    });
  });
});
