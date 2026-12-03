import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import type { Mock } from 'vitest';
import { AuthService } from '../../core/auth/services/auth-service';
import { Navbar } from './navbar';

describe('Navbar', () => {
  const isAuthenticated = signal(false);

  let fixture: ComponentFixture<Navbar>;
  let component: Navbar;
  let logoutMock: Mock<AuthService['logout']>;
  let navigateByUrlSpy: ReturnType<typeof vi.spyOn>;

  const element = () => fixture.nativeElement as HTMLElement;

  const logoutButton = () => element().querySelector<HTMLButtonElement>('.links button');
  const toggleButton = () => element().querySelector<HTMLButtonElement>('.nav-btn')!;
  const linksList = () => element().querySelector('.links')!;

  beforeEach(async () => {
    isAuthenticated.set(false);
    logoutMock = vi.fn<AuthService['logout']>().mockReturnValue(of(undefined));

    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isAuthenticated, logout: logoutMock } },
      ],
    }).compileComponents();

    navigateByUrlSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    fixture = TestBed.createComponent(Navbar);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('logout', () => {
    beforeEach(() => {
      isAuthenticated.set(true);
      fixture.detectChanges();
    });

    it('should call logout, subscribe to it and navigate to the home page', () => {
      const subscribed = vi.fn();
      logoutMock.mockReturnValue(
        new Observable<void>((subscriber) => {
          subscribed();
          subscriber.complete();
        }),
      );

      logoutButton()!.click();

      expect(logoutMock).toHaveBeenCalledTimes(1);
      expect(subscribed).toHaveBeenCalledTimes(1);
      expect(navigateByUrlSpy).toHaveBeenCalledWith('/');
    });

    it('should close the mobile menu', () => {
      toggleButton().click();
      fixture.detectChanges();
      expect(component.isMenuOpen()).toBe(true);

      logoutButton()!.click();

      expect(component.isMenuOpen()).toBe(false);
    });
  });

  describe('mobile menu', () => {
    it('should be closed by default', () => {
      expect(toggleButton().getAttribute('aria-expanded')).toBe('false');
      expect(toggleButton().textContent?.trim()).toBe('Ouvrir navigation');
      expect(linksList().classList.contains('open')).toBe(false);
      expect(element().querySelector('div')!.classList.contains('open-blur')).toBe(false);
    });

    it('should open when the toggle button is clicked', () => {
      toggleButton().click();
      fixture.detectChanges();

      expect(toggleButton().getAttribute('aria-expanded')).toBe('true');
      expect(toggleButton().textContent?.trim()).toBe('Fermer navigation');
      expect(linksList().classList.contains('open')).toBe(true);
      expect(element().querySelector('div')!.classList.contains('open-blur')).toBe(true);
    });

    it('should close when the toggle button is clicked again', () => {
      toggleButton().click();
      toggleButton().click();
      fixture.detectChanges();

      expect(toggleButton().getAttribute('aria-expanded')).toBe('false');
      expect(linksList().classList.contains('open')).toBe(false);
    });

    it('should be linked to the list of links for assistive technologies', () => {
      expect(toggleButton().getAttribute('aria-controls')).toBe(linksList().id);
    });

    it.each(['/', '/login', '/register'])('should close when the link to %s is clicked', (href) => {
      toggleButton().click();
      fixture.detectChanges();

      element().querySelector<HTMLAnchorElement>(`.links a[href="${href}"]`)!.click();

      expect(component.isMenuOpen()).toBe(false);
    });
  });
});
