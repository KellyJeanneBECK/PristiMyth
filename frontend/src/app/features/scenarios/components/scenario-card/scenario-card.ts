import { Component, input } from '@angular/core';
import { DELETED_AUTHOR_LABEL, VISIBILITY_LABELS } from '../../scenario.constants';
import type { ScenarioCard as ScenarioCardData, Visibility } from '../../scenario.types';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  selector: 'app-scenario-card',
  styleUrl: './scenario-card.scss',
  templateUrl: './scenario-card.html',
})
export class ScenarioCard {
  readonly scenario = input.required<ScenarioCardData>();

  readonly visibility = input<Visibility>();

  protected readonly visibilityLabels = VISIBILITY_LABELS;
  protected readonly deletedAuthorLabel = DELETED_AUTHOR_LABEL;
}
