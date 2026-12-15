import type { ScenarioCard } from './scenario-card.type';
import type { Visibility } from '../../generated/prisma/enums';

export type MyScenarioCard = ScenarioCard & {
  visibility: Visibility;
  updatedAt: Date;
};
