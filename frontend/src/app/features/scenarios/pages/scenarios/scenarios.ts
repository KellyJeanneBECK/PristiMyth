import { Component, inject } from '@angular/core';
import { ScenarioCard } from '../../components/scenario-card/scenario-card';
import { ScenarioApi } from '../../scenario-api';

@Component({
  imports: [ScenarioCard],
  selector: 'app-scenarios',
  styleUrl: './scenarios.scss',
  templateUrl: './scenarios.html',
})
export class Scenarios {
  private readonly api = inject(ScenarioApi);

  protected readonly catalog = this.api.catalog();
}
