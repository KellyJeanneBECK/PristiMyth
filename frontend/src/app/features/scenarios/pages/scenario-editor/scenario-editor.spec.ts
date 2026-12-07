import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import type { MockInstance } from 'vitest';
import { GENERIC_ERROR_MESSAGE } from '../../../../shared/server-errors/server-errors';
import { ScenarioApi } from '../../scenario-api';
import { ScenarioEditor } from './scenario-editor';

describe('ScenarioEditor', () => {
  let component: ScenarioEditor;
  let fixture: ComponentFixture<ScenarioEditor>;
  let element!: HTMLElement;

  const apiMock = {
    create: vi.fn(),
  };
  let navigateSpy: MockInstance<Router['navigate']>;

  const query = <T extends Element>(selector: string) => element.querySelector<T>(selector);

  const getElement = <T extends Element>(selector: string): T => {
    const found = query<T>(selector);
    if (!found) {
      throw new Error(`Element "${selector}" not found`);
    }
    return found;
  };

  const typeInto = (selector: string, value: string) => {
    const field = getElement<HTMLInputElement | HTMLTextAreaElement>(selector);
    field.value = value;
    field.dispatchEvent(new Event('input'));
  };

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };

  const fillValidForm = async () => {
    typeInto('#title', 'La crypte oubliée');
    typeInto('#synopsis', 'Un aventurier explore une crypte maudite.');
    typeInto('#main-prompt', '{{nom_personnage}} entre dans la crypte.');
    await fixture.whenStable();
  };

  const dispatchSubmit = () =>
    getElement<HTMLFormElement>('form').dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );

  const submitForm = async () => {
    dispatchSubmit();
    await settle();
  };

  const formErrorsText = () => query('.form-errors')?.textContent ?? '';

  beforeEach(async () => {
    vi.resetAllMocks();

    await TestBed.configureTestingModule({
      imports: [ScenarioEditor],
      providers: [provideRouter([]), { provide: ScenarioApi, useValue: apiMock }],
    }).compileComponents();

    navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    fixture = TestBed.createComponent(ScenarioEditor);
    component = fixture.componentInstance;
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('display', () => {
    it('should show the creation title and button without id', () => {
      expect(query('h1')?.textContent).toContain('Nouveau scénario');
      expect(query('button[type="submit"]')?.textContent).toContain('Créer le scénario');
    });

    it('should show the edition title and button with an id', async () => {
      fixture.componentRef.setInput('id', 'scenario-1');
      await fixture.whenStable();

      expect(query('h1')?.textContent).toContain('Modifier le scénario');
      expect(query('button[type="submit"]')?.textContent).toContain(
        'Enregistrer les modifications',
      );
    });

    it('should select the private visibility by default', () => {
      expect(query<HTMLInputElement>('input[value="PRIVATE"]')?.checked).toBe(true);
      expect(query<HTMLInputElement>('input[value="PUBLIC"]')?.checked).toBe(false);
    });

    it('should not show errors before the field is touched', () => {
      expect(query('#title-errors')).toBeNull();
    });
  });

  describe('submit in creation mode', () => {
    it('should not call the API and show the field errors when the form is invalid', async () => {
      await submitForm();

      expect(apiMock.create).not.toHaveBeenCalled();
      expect(query('#title-errors')?.textContent).toContain('Le titre est obligatoire.');
      expect(query('#synopsis-errors')).not.toBeNull();
      expect(query('#main-prompt-errors')).not.toBeNull();
    });

    it('should send the form data to the API', async () => {
      apiMock.create.mockReturnValue(of({ id: 'scenario-1' }));
      await fillValidForm();

      await submitForm();

      expect(apiMock.create).toHaveBeenCalledWith({
        title: 'La crypte oubliée',
        synopsis: 'Un aventurier explore une crypte maudite.',
        mainPrompt: '{{nom_personnage}} entre dans la crypte.',
        visibility: 'PRIVATE',
        questions: [],
        contexts: [],
        tags: [],
      });
    });

    it('should navigate to the edition page of the new scenario', async () => {
      apiMock.create.mockReturnValue(of({ id: 'scenario-1' }));
      await fillValidForm();

      await submitForm();

      expect(navigateSpy).toHaveBeenCalledWith(['/scenarios', 'scenario-1', 'edit']);
    });

    it('should show every message of a 400 response and stay on the page', async () => {
      apiMock.create.mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 400,
              error: { message: ['title is too long', 'synopsis is too long'] },
            }),
        ),
      );
      await fillValidForm();

      await submitForm();

      expect(formErrorsText()).toContain('title is too long');
      expect(formErrorsText()).toContain('synopsis is too long');
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should show the generic message for a server error', async () => {
      apiMock.create.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
      await fillValidForm();

      await submitForm();

      expect(formErrorsText()).toContain(GENERIC_ERROR_MESSAGE);
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should disable the button while the request is pending', async () => {
      apiMock.create.mockReturnValue(new Subject());
      await fillValidForm();

      dispatchSubmit();
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();

      expect(query<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    });
  });
});
