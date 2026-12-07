import { Component, computed, inject, input, signal } from '@angular/core';
import { form, FormField, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toServerErrorMessages } from '../../../../shared/server-errors/server-errors';
import { ScenarioApi } from '../../scenario-api';
import { createEmptyScenario, scenarioEditorSchema } from '../../scenario-editor.form';
import { SCENARIO_LIMITS } from '../../scenario.constants';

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
  protected readonly model = signal(createEmptyScenario());
  protected readonly scenarioForm = form(this.model, scenarioEditorSchema);

  protected async onSubmit(event: Event): Promise<void> {
    event.preventDefault();

    await submit(this.scenarioForm, async (field) => {
      let createdId: string;
      try {
        const created = await firstValueFrom(this.api.create(field().value()));
        createdId = created.id;
      } catch (error) {
        return toServerErrorMessages(error).map((message) => ({ kind: 'server', message }));
      }

      await this.router.navigate(['/scenarios', createdId, 'edit']);
      return undefined;
    });
  }
}
