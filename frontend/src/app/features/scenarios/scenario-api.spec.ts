import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ScenarioApi } from './scenario-api';
import type {
  MyScenarioCard,
  ScenarioCard,
  ScenarioDetail,
  ScenarioEditor,
} from './scenario.types';

describe('ScenarioApi', () => {
  let api: ScenarioApi;
  let httpTesting: HttpTestingController;

  const baseUrl = `${environment.apiUrl}/scenarios`;

  const card: ScenarioCard = {
    id: 'scenario-1',
    title: 'La crypte oubliée',
    authorPseudo: 'pseudoriginal',
    tags: ['fantasy'],
  };

  const myCard: MyScenarioCard = {
    ...card,
    visibility: 'PRIVATE',
    updatedAt: '2026-12-07T10:00:00.000Z',
  };

  const detail: ScenarioDetail = {
    ...card,
    synopsis: 'Un aventurier explore une crypte maudite.',
    visibility: 'PUBLIC',
    isAuthor: false,
  };

  const editorData: ScenarioEditor = {
    title: 'La crypte oubliée',
    synopsis: 'Un aventurier explore une crypte maudite.',
    mainPrompt: '{{nom_personnage}} entre dans la crypte.',
    visibility: 'PRIVATE',
    questions: [
      {
        type: 'FREE_TEXT',
        label: 'Quel est le nom de ton personnage ?',
        variableName: 'nom_personnage',
        options: [],
      },
    ],
    contexts: ['La crypte est hantée.'],
    tags: ['fantasy'],
  };

  const inInjectionContext = <T>(factory: () => T): T => TestBed.runInInjectionContext(factory);

  const startPendingRequests = () => TestBed.tick();

  const waitForStable = () => TestBed.inject(ApplicationRef).whenStable();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    api = TestBed.inject(ScenarioApi);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  describe('catalog', () => {
    it('should expose an empty array while loading', () => {
      const resource = inInjectionContext(() => api.catalog());

      startPendingRequests();

      expect(resource.isLoading()).toBe(true);
      expect(resource.value()).toEqual([]);
      httpTesting.expectOne(baseUrl).flush([]);
    });

    it('should GET /scenarios and expose the cards', async () => {
      const resource = inInjectionContext(() => api.catalog());

      startPendingRequests();
      const req = httpTesting.expectOne(baseUrl);
      expect(req.request.method).toBe('GET');
      req.flush([card]);
      await waitForStable();

      expect(resource.value()).toEqual([card]);
    });
  });

  describe('myScenarios', () => {
    it('should GET /scenarios/me and expose the cards', async () => {
      const resource = inInjectionContext(() => api.myScenarios());

      startPendingRequests();
      const req = httpTesting.expectOne(`${baseUrl}/me`);
      expect(req.request.method).toBe('GET');
      req.flush([myCard]);
      await waitForStable();

      expect(resource.value()).toEqual([myCard]);
    });
  });

  describe('detail', () => {
    it('should GET /scenarios/:id and expose the detail', async () => {
      const id = signal<string | undefined>('scenario-1');
      const resource = inInjectionContext(() => api.detail(id));

      startPendingRequests();
      const req = httpTesting.expectOne(`${baseUrl}/scenario-1`);
      expect(req.request.method).toBe('GET');
      req.flush(detail);
      await waitForStable();

      expect(resource.value()).toEqual(detail);
    });

    it('should send a new request when the id changes', async () => {
      const id = signal<string | undefined>('scenario-1');
      const resource = inInjectionContext(() => api.detail(id));

      startPendingRequests();
      httpTesting.expectOne(`${baseUrl}/scenario-1`).flush(detail);
      await waitForStable();

      id.set('scenario-2');
      startPendingRequests();
      const otherDetail: ScenarioDetail = { ...detail, id: 'scenario-2' };
      httpTesting.expectOne(`${baseUrl}/scenario-2`).flush(otherDetail);
      await waitForStable();

      expect(resource.value()).toEqual(otherDetail);
    });

    it('should not send any request when the id is undefined', () => {
      const id = signal<string | undefined>(undefined);
      const resource = inInjectionContext(() => api.detail(id));

      startPendingRequests();

      httpTesting.expectNone(() => true);
      expect(resource.value()).toBeUndefined();
    });

    it('should expose the error when the scenario is not found', async () => {
      const id = signal<string | undefined>('unknown');
      const resource = inInjectionContext(() => api.detail(id));

      startPendingRequests();
      httpTesting
        .expectOne(`${baseUrl}/unknown`)
        .flush({ message: 'Scenario not found' }, { status: 404, statusText: 'Not Found' });
      await waitForStable();

      expect(resource.error()).toBeTruthy();
      expect(resource.hasValue()).toBe(false);
    });
  });

  describe('editor', () => {
    it('should GET /scenarios/me/:id and expose the editor data', async () => {
      const id = signal<string | undefined>('scenario-1');
      const resource = inInjectionContext(() => api.editor(id));

      startPendingRequests();
      const req = httpTesting.expectOne(`${baseUrl}/me/scenario-1`);
      expect(req.request.method).toBe('GET');
      req.flush(editorData);
      await waitForStable();

      expect(resource.value()).toEqual(editorData);
    });

    it('should not send any request in creation mode (no id)', () => {
      const id = signal<string | undefined>(undefined);
      inInjectionContext(() => api.editor(id));

      startPendingRequests();

      httpTesting.expectNone(() => true);
    });
  });

  describe('create', () => {
    it('should POST the editor data to /scenarios and return the id', async () => {
      const result = firstValueFrom(api.create(editorData));

      const req = httpTesting.expectOne(baseUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(editorData);
      req.flush({ id: 'scenario-1' });

      await expect(result).resolves.toEqual({ id: 'scenario-1' });
    });
  });

  describe('update', () => {
    it('should PUT the editor data to /scenarios/:id', async () => {
      const result = firstValueFrom(api.update('scenario-1', editorData));

      const req = httpTesting.expectOne(`${baseUrl}/scenario-1`);
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual(editorData);
      req.flush(null, { status: 204, statusText: 'No Content' });

      await result;
    });
  });

  describe('remove', () => {
    it('should DELETE /scenarios/:id without body', async () => {
      const result = firstValueFrom(api.remove('scenario-1'));

      const req = httpTesting.expectOne(`${baseUrl}/scenario-1`);
      expect(req.request.method).toBe('DELETE');
      expect(req.request.body).toBeNull();
      req.flush(null, { status: 204, statusText: 'No Content' });

      await result;
    });
  });
});
