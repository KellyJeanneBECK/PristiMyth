import { HttpErrorResponse } from '@angular/common/http';
import {
  afterEveryRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  linkedSignal,
  signal,
  viewChildren,
} from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toServerErrorMessages } from '../../../../shared/server-errors/server-errors';
import { ScenarioApi } from '../../scenario-api';
import {
  createEmptyScenario,
  scenarioEditorSchema,
  validateNewTag,
} from '../../scenario-editor.form';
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
  private readonly injector = inject(Injector);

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

  // --- Contexts ---

  private readonly contextInputs = viewChildren<ElementRef<HTMLTextAreaElement>>('contextInput');

  protected readonly canAddContext = computed(
    () => this.model().contexts.length < SCENARIO_LIMITS.CONTEXTS_MAX_COUNT,
  );

  protected addContext(): void {
    if (!this.canAddContext()) {
      return;
    }
    this.model.update((scenario) => ({ ...scenario, contexts: [...scenario.contexts, ''] }));

    afterEveryRender(() => this.contextInputs().at(-1)?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  protected removeContext(index: number): void {
    this.model.update((scenario) => ({
      ...scenario,
      contexts: scenario.contexts.filter((_, i) => i !== index),
    }));
  }

  // --- Tags ---
  protected readonly newTag = signal('');
  protected readonly tagError = signal<string | null>(null);

  protected readonly canAddTag = computed(
    () => this.model().tags.length < SCENARIO_LIMITS.TAGS_MAX_COUNT,
  );

  protected onTagInput(event: Event): void {
    this.newTag.set((event.target as HTMLInputElement).value);
    this.tagError.set(null);
  }

  protected addTag(event?: Event): void {
    event?.preventDefault();

    const result = validateNewTag(this.model().tags, this.newTag());
    if (!result.ok) {
      this.tagError.set(result.error);
      return;
    }

    this.model.update((scenario) => ({ ...scenario, tags: [...scenario.tags, result.tag] }));
    this.newTag.set('');
    this.tagError.set(null);
  }

  protected removeTag(index: number): void {
    this.model.update((scenario) => ({
      ...scenario,
      tags: scenario.tags.filter((_, i) => i !== index),
    }));
    this.tagError.set(null);
  }

  // --- Submit ---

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
