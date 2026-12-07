export type Visibility = 'PUBLIC' | 'PRIVATE';

export type QuestionType = 'FREE_TEXT' | 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE';

export interface ScenarioCard {
  id: string;
  title: string;
  authorPseudo: string | null;
  tags: string[];
}

export interface MyScenarioCard extends ScenarioCard {
  visibility: Visibility;
  updatedAt: string;
}

export interface ScenarioDetail extends ScenarioCard {
  synopsis: string;
  visibility: Visibility;
  isAuthor: boolean;
}

export interface ScenarioQuestion {
  type: QuestionType;
  label: string;
  variableName: string;
  options: string[];
}

export interface ScenarioEditor {
  title: string;
  synopsis: string;
  mainPrompt: string;
  visibility: Visibility;
  questions: ScenarioQuestion[];
  contexts: string[];
  tags: string[];
}

export interface CreatedScenario {
  id: string;
}
