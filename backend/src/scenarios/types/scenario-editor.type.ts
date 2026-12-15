import type { QuestionType, Visibility } from '../../generated/prisma/enums';

export type ScenarioEditor = {
  title: string;
  synopsis: string;
  mainPrompt: string;
  visibility: Visibility;
  questions: {
    type: QuestionType;
    label: string;
    variableName: string;
    options: string[];
  }[];
  contexts: string[];
  tags: string[];
};
