import type {
  MyScenarioCardRow,
  ScenarioCardRow,
  ScenarioDetailRow,
  ScenarioEditorRow,
} from '../selects/scenario.selects';
import type { MyScenarioCard } from '../types/my-scenario-card.type';
import type { ScenarioCard } from '../types/scenario-card.type';
import type { ScenarioDetail } from '../types/scenario-detail.type';
import { ScenarioEditor } from '../types/scenario-editor.type';

function toTagNames(scenarioTags: ScenarioCardRow['scenarioTags']): string[] {
  return scenarioTags.map(({ tag }) => tag.name);
}

export function toScenarioCard(row: ScenarioCardRow): ScenarioCard {
  return {
    id: row.id,
    title: row.title,
    authorPseudo: row.author?.pseudo ?? null,
    tags: toTagNames(row.scenarioTags),
  };
}

export function toMyScenarioCard(row: MyScenarioCardRow): MyScenarioCard {
  return {
    ...toScenarioCard(row),
    visibility: row.visibility,
    updatedAt: row.updatedAt,
  };
}

export function toScenarioDetail(
  row: ScenarioDetailRow,
  currentUserId?: string,
): ScenarioDetail {
  return {
    ...toScenarioCard(row),
    synopsis: row.synopsis,
    visibility: row.visibility,
    isAuthor: currentUserId !== undefined && row.authorId === currentUserId,
  };
}

export function toScenarioEditor(row: ScenarioEditorRow): ScenarioEditor {
  return {
    title: row.title,
    synopsis: row.synopsis,
    mainPrompt: row.mainPrompt,
    visibility: row.visibility,
    questions: row.questions.map((question) => ({
      type: question.type,
      label: question.label,
      variableName: question.variableName,
      options: question.questionOptions.map((option) => option.label),
    })),
    contexts: row.contexts.map((context) => context.content),
    tags: toTagNames(row.scenarioTags),
  };
}
