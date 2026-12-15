import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { toServerErrorMessages } from '../../../../shared/server-errors/server-errors';
import { ScenarioCard } from '../../components/scenario-card/scenario-card';
import { ScenarioApi } from '../../scenario-api';
import { confirmScenarioDeletion } from '../../scenario-deletion';
import type { MyScenarioCard } from '../../scenario.types';

@Component({
  imports: [DatePipe, RouterLink, ScenarioCard],
  selector: 'app-my-scenarios',
  styleUrl: './my-scenarios.scss',
  templateUrl: './my-scenarios.html',
})
export class MyScenarios {
  private readonly api = inject(ScenarioApi);
  protected readonly scenarios = this.api.myScenarios();

  protected readonly deletingId = signal<string | null>(null);
  protected readonly deleteError = signal<string | null>(null);

  protected async deleteScenario(scenario: MyScenarioCard): Promise<void> {
    if (!confirmScenarioDeletion(scenario.title)) {
      return;
    }

    this.deleteError.set(null);
    this.deletingId.set(scenario.id);
    try {
      await firstValueFrom(this.api.remove(scenario.id));
      this.scenarios.reload();
    } catch (error) {
      this.deleteError.set(toServerErrorMessages(error).join(' '));
    } finally {
      this.deletingId.set(null);
    }
  }
}
