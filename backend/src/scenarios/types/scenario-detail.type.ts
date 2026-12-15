import type { ScenarioCard } from './scenario-card.type';
import type { Visibility } from '../../generated/prisma/enums';

export type ScenarioDetail = ScenarioCard & {
  synopsis: string;
  visibility: Visibility;
  isAuthor: boolean;
};
