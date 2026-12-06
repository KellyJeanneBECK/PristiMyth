import { Prisma } from '../../generated/prisma/client';

export const scenarioCardSelect = {
  id: true,
  title: true,
  author: { select: { pseudo: true } },
  scenarioTags: {
    select: { tag: { select: { name: true } } },
    orderBy: { tag: { name: 'asc' } },
  },
} satisfies Prisma.ScenarioSelect;

export const myScenarioCardSelect = {
  ...scenarioCardSelect,
  visibility: true,
  updatedAt: true,
} satisfies Prisma.ScenarioSelect;

export const scenarioDetailSelect = {
  ...scenarioCardSelect,
  synopsis: true,
  visibility: true,
  authorId: true,
} satisfies Prisma.ScenarioSelect;

export const scenarioEditorSelect = {
  title: true,
  synopsis: true,
  mainPrompt: true,
  visibility: true,
  questions: {
    select: {
      type: true,
      label: true,
      variableName: true,
      questionOptions: {
        select: { label: true },
        orderBy: { position: 'asc' },
      },
    },
    orderBy: { position: 'asc' },
  },
  contexts: {
    select: { content: true },
    orderBy: { position: 'asc' },
  },
  scenarioTags: scenarioCardSelect.scenarioTags,
} satisfies Prisma.ScenarioSelect;

export type ScenarioCardRow = Prisma.ScenarioGetPayload<{
  select: typeof scenarioCardSelect;
}>;
export type MyScenarioCardRow = Prisma.ScenarioGetPayload<{
  select: typeof myScenarioCardSelect;
}>;
export type ScenarioDetailRow = Prisma.ScenarioGetPayload<{
  select: typeof scenarioDetailSelect;
}>;
export type ScenarioEditorRow = Prisma.ScenarioGetPayload<{
  select: typeof scenarioEditorSelect;
}>;
