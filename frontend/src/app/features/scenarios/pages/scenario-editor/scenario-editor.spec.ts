import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import type { MockInstance } from 'vitest';
import { environment } from '../../../../../environments/environment';
import {
  GENERIC_ERROR_MESSAGE,
  NOT_FOUND_MESSAGE,
} from '../../../../shared/server-errors/server-errors';
import { ScenarioApi } from '../../scenario-api';
import type { ScenarioEditor as ScenarioEditorData } from '../../scenario.types';
import { ScenarioEditor } from './scenario-editor';

describe('ScenarioEditor', () => {
  let fixture: ComponentFixture<ScenarioEditor>;
  let element!: HTMLElement;
  let httpTesting: HttpTestingController;

  let createSpy: MockInstance<ScenarioApi['create']>;
  let updateSpy: MockInstance<ScenarioApi['update']>;
  let navigateSpy: MockInstance<Router['navigate']>;

  const scenarioId = 'scenario-1';
  const editorUrl = `${environment.apiUrl}/scenarios/me/${scenarioId}`;

  const editorData: ScenarioEditorData = {
    title: 'La crypte oubliée',
    synopsis: 'Un aventurier explore une crypte maudite.',
    mainPrompt: '{{nom_personnage}} entre dans la crypte.',
    visibility: 'PUBLIC',
    questions: [],
    contexts: [],
    tags: ['fantasy'],
  };

  const query = <T extends Element>(selector: string) => element.querySelector<T>(selector);

  const getElement = <T extends Element>(selector: string): T => {
    const found = query<T>(selector);
    if (!found) {
      throw new Error(`Element "${selector}" not found`);
    }
    return found;
  };

  const textOf = (selector: string) => query(selector)?.textContent ?? '';

  const valueOf = (selector: string) =>
    getElement<HTMLInputElement | HTMLTextAreaElement>(selector).value;

  const typeInto = (selector: string, value: string) => {
    const field = getElement<HTMLInputElement | HTMLTextAreaElement>(selector);
    field.value = value;
    field.dispatchEvent(new Event('input'));
  };

  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };

  const createComponent = (id?: string) => {
    fixture = TestBed.createComponent(ScenarioEditor);
    if (id !== undefined) {
      fixture.componentRef.setInput('id', id);
    }
    element = fixture.nativeElement as HTMLElement;
    TestBed.tick();
  };

  const createInCreationMode = async () => {
    createComponent();
    await fixture.whenStable();
  };

  const createInEditionMode = async (
    response: ScenarioEditorData | { body: object | null; status: number; statusText: string },
  ) => {
    createComponent(scenarioId);
    const req = httpTesting.expectOne(editorUrl);
    if ('status' in response) {
      req.flush(response.body, { status: response.status, statusText: response.statusText });
    } else {
      req.flush(response);
    }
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

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScenarioEditor],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpTesting = TestBed.inject(HttpTestingController);

    const api = TestBed.inject(ScenarioApi);
    createSpy = vi.spyOn(api, 'create');
    updateSpy = vi.spyOn(api, 'update');
    navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  describe('creation mode display', () => {
    beforeEach(async () => {
      await createInCreationMode();
    });

    it('should not load anything from the API', () => {
      httpTesting.expectNone(() => true);
    });

    it('should show the creation title and button', () => {
      expect(textOf('h1')).toContain('Nouveau scénario');
      expect(textOf('button[type="submit"]')).toContain('Créer le scénario');
    });

    it('should show an empty form with the private visibility selected', () => {
      expect(valueOf('#title')).toBe('');
      expect(query<HTMLInputElement>('input[value="PRIVATE"]')?.checked).toBe(true);
      expect(query<HTMLInputElement>('input[value="PUBLIC"]')?.checked).toBe(false);
    });

    it('should not show errors before the field is touched', () => {
      expect(query('#title-errors')).toBeNull();
    });
  });

  describe('submit in creation mode', () => {
    beforeEach(async () => {
      await createInCreationMode();
    });

    it('should not call the API and show the field errors when the form is invalid', async () => {
      await submitForm();

      expect(createSpy).not.toHaveBeenCalled();
      expect(textOf('#title-errors')).toContain('Le titre est obligatoire.');
      expect(query('#synopsis-errors')).not.toBeNull();
      expect(query('#main-prompt-errors')).not.toBeNull();
    });

    it('should send the form data to the API', async () => {
      createSpy.mockReturnValue(of({ id: scenarioId }));
      await fillValidForm();

      await submitForm();

      expect(createSpy).toHaveBeenCalledWith({
        title: 'La crypte oubliée',
        synopsis: 'Un aventurier explore une crypte maudite.',
        mainPrompt: '{{nom_personnage}} entre dans la crypte.',
        visibility: 'PRIVATE',
        questions: [],
        contexts: [],
        tags: [],
      });
      expect(updateSpy).not.toHaveBeenCalled();
    });

    it('should navigate to the edition page of the new scenario', async () => {
      createSpy.mockReturnValue(of({ id: scenarioId }));
      await fillValidForm();

      await submitForm();

      expect(navigateSpy).toHaveBeenCalledWith(['/scenarios', scenarioId, 'edit']);
    });

    it('should show every message of a 400 response and stay on the page', async () => {
      createSpy.mockReturnValue(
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

      expect(textOf('[role="alert"]')).toContain('title is too long');
      expect(textOf('[role="alert"]')).toContain('synopsis is too long');
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should show the generic message for a server error', async () => {
      createSpy.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
      await fillValidForm();

      await submitForm();

      expect(textOf('[role="alert"]')).toContain(GENERIC_ERROR_MESSAGE);
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should disable the button while the request is pending', async () => {
      createSpy.mockReturnValue(new Subject<{ id: string }>());
      await fillValidForm();

      dispatchSubmit();
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();

      expect(query<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    });
  });

  describe('edition mode loading', () => {
    it('should show the loading message instead of the form while loading', async () => {
      createComponent(scenarioId);
      const req = httpTesting.expectOne(editorUrl);

      expect(textOf('[role="status"]')).toContain('Chargement du scénario');
      expect(query('form')).toBeNull();

      req.flush(editorData);
      await fixture.whenStable();
    });

    it('should prefill the form with the scenario', async () => {
      await createInEditionMode(editorData);

      expect(textOf('h1')).toContain('Modifier le scénario');
      expect(textOf('button[type="submit"]')).toContain('Enregistrer les modifications');
      expect(valueOf('#title')).toBe(editorData.title);
      expect(valueOf('#synopsis')).toBe(editorData.synopsis);
      expect(valueOf('#main-prompt')).toBe(editorData.mainPrompt);
      expect(query<HTMLInputElement>('input[value="PUBLIC"]')?.checked).toBe(true);
    });

    it.each([
      [404, 'Not Found'],
      [400, 'Bad Request'],
    ])('should show "Scénario introuvable" for a %i', async (status, statusText) => {
      await createInEditionMode({ body: { message: 'refused' }, status, statusText });

      expect(textOf('[role="alert"]')).toContain('Scénario introuvable');
      expect(query('form')).toBeNull();
    });

    it('should offer to retry after a server error, and reload on click', async () => {
      await createInEditionMode({
        body: null,
        status: 500,
        statusText: 'Internal Server Error',
      });

      expect(textOf('[role="alert"]')).toContain('Impossible de charger le scénario');
      expect(query('form')).toBeNull();

      getElement<HTMLButtonElement>('.load-error button').click();
      TestBed.tick();
      httpTesting.expectOne(editorUrl).flush(editorData);
      await fixture.whenStable();

      expect(valueOf('#title')).toBe(editorData.title);
    });
  });

  describe('submit in edition mode', () => {
    beforeEach(async () => {
      await createInEditionMode(editorData);
    });

    it('should send the modified data with update, without creating nor navigating', async () => {
      updateSpy.mockReturnValue(of(undefined));
      typeInto('#title', 'Le retour de la crypte');
      await fixture.whenStable();

      await submitForm();

      expect(updateSpy).toHaveBeenCalledWith(scenarioId, {
        ...editorData,
        title: 'Le retour de la crypte',
      });
      expect(createSpy).not.toHaveBeenCalled();
      expect(navigateSpy).not.toHaveBeenCalled();
    });

    it('should show the confirmation after a successful save', async () => {
      updateSpy.mockReturnValue(of(undefined));

      await submitForm();

      expect(textOf('[role="status"]')).toContain('Modifications enregistrées');
    });

    it('should show the server errors of a 400', async () => {
      updateSpy.mockReturnValue(
        throwError(
          () => new HttpErrorResponse({ status: 400, error: { message: 'title is too long' } }),
        ),
      );

      await submitForm();

      expect(textOf('[role="alert"]')).toContain('title is too long');
      expect(query('[role="status"]')).toBeNull();
    });

    it('should show the not found message when the scenario was deleted meanwhile', async () => {
      updateSpy.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));

      await submitForm();

      expect(textOf('[role="alert"]')).toContain(NOT_FOUND_MESSAGE);
    });
  });
});
