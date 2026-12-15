import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  isNotFoundError,
  toServerErrorMessages,
} from '../../../../shared/server-errors/server-errors';
import { ScenarioApi } from '../../scenario-api';
import { DELETED_AUTHOR_LABEL, VISIBILITY_LABELS } from '../../scenario.constants';
import { confirmScenarioDeletion } from '../../scenario-deletion';
import type { ScenarioDetail } from '../../scenario.types';

@Component({
  imports: [RouterLink],
  selector: 'app-scenario-detail',
  styleUrl: './scenario-detail.scss',
  templateUrl: './scenario-detail.html',
})
export class ScenariosDetail {
  private readonly api = inject(ScenarioApi);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly detail = this.api.detail(this.id);

  protected readonly isNotFound = computed(() => isNotFoundError(this.detail.error()));

  protected readonly visibilityLabels = VISIBILITY_LABELS;
  protected readonly deletedAuthorLabel = DELETED_AUTHOR_LABEL;

  protected readonly deleting = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  protected async deleteScenario(scenario: ScenarioDetail): Promise<void> {
    if (!confirmScenarioDeletion(scenario.title)) {
      return;
    }

    this.deleteError.set(null);
    this.deleting.set(true);
    try {
      await firstValueFrom(this.api.remove(scenario.id));
    } catch (error) {
      this.deleteError.set(toServerErrorMessages(error).join(' '));
      this.deleting.set(false);
      return;
    }

    await this.router.navigate(['/scenarios/mine']);
  }
}
