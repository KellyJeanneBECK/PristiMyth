import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toServerErrorMessages } from '../../../../shared/server-errors/server-errors';
import { ScenarioApi } from '../../scenario-api';
import { createEmptyScenario, scenarioEditorSchema } from '../../scenario-editor.form';
import { SCENARIO_LIMITS } from '../../scenario.constants';
import type { ScenarioEditor as ScenarioEditorData } from '../../scenario.types';

interface ServerFormError {
  kind: 'server';
  message: string;
}

const toFormErrors = (error: unknown): ServerFormError[] =>
  toServerErrorMessages(error).map((message) => ({ kind: 'server', message }));

@Component({
  imports: [FormField],
  selector: 'app-scenario-editor',
  styleUrl: './scenario-editor.scss',
  templateUrl: './scenario-editor.html',
})
export class ScenarioEditor {
  private readonly api = inject(ScenarioApi);
  private readonly router = inject(Router);

  readonly id = input<string>();

  protected readonly isEditMode = computed(() => this.id() !== undefined);
  protected readonly limits = SCENARIO_LIMITS;

  protected readonly editorResource = this.api.editor(this.id);

  protected readonly isNotFound = computed(() => {
    const error = this.editorResource.error();
    return error instanceof HttpErrorResponse && (error.status === 404 || error.status === 400);
  });

  protected readonly model = linkedSignal<ScenarioEditorData>(() => {
    if (!this.editorResource.hasValue()) {
      return createEmptyScenario();
    }
    return this.editorResource.value() ?? createEmptyScenario();
  });

  protected readonly scenarioForm = form(this.model, scenarioEditorSchema);

  protected readonly saved = signal(false);

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    this.saved.set(false);

    await submit(this.scenarioForm, async (field) => {
      const scenarioId = this.id();
      const data = field().value();

      return scenarioId ? this.saveChanges(scenarioId, data) : this.createScenario(data);
    });
  }

  private async createScenario(data: ScenarioEditorData): Promise<ServerFormError[] | undefined> {
    let createdId: string;
    try {
      const created = await firstValueFrom(this.api.create(data));
      createdId = created.id;
    } catch (error) {
      return toFormErrors(error);
    }

    await this.router.navigate(['/scenarios', createdId, 'edit']);
    return undefined;
  }

  private async saveChanges(
    id: string,
    data: ScenarioEditorData,
  ): Promise<ServerFormError[] | undefined> {
    try {
      await firstValueFrom(this.api.update(id, data));
    } catch (error) {
      return toFormErrors(error);
    }

    this.saved.set(true);
    return undefined;
  }
}
