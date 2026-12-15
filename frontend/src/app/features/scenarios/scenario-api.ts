import { HttpClient, httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Service, Signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  CreatedScenario,
  MyScenarioCard,
  ScenarioCard,
  ScenarioDetail,
  ScenarioEditor,
} from './scenario.types';

@Service()
export class ScenarioApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/scenarios`;

  catalog(): HttpResourceRef<ScenarioCard[]> {
    return httpResource<ScenarioCard[]>(() => this.baseUrl, {
      defaultValue: [],
    });
  }

  myScenarios(): HttpResourceRef<MyScenarioCard[]> {
    return httpResource<MyScenarioCard[]>(() => `${this.baseUrl}/me`, {
      defaultValue: [],
    });
  }

  detail(id: Signal<string | undefined>): HttpResourceRef<ScenarioDetail | undefined> {
    return httpResource<ScenarioDetail>(() => {
      const scenarioId = id();
      return scenarioId ? `${this.baseUrl}/${scenarioId}` : undefined;
    });
  }

  editor(id: Signal<string | undefined>): HttpResourceRef<ScenarioEditor | undefined> {
    return httpResource<ScenarioEditor>(() => {
      const scenarioId = id();
      return scenarioId ? `${this.baseUrl}/me/${scenarioId}` : undefined;
    });
  }

  create(payload: ScenarioEditor): Observable<CreatedScenario> {
    return this.http.post<CreatedScenario>(this.baseUrl, payload);
  }

  update(id: string, payload: ScenarioEditor): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/${id}`, payload);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
