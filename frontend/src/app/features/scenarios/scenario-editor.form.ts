import { maxLength, pattern, required, schema } from '@angular/forms/signals';
import { NOT_BLANK_PATTERN, SCENARIO_LIMITS } from './scenario.constants';
import type { ScenarioEditor } from './scenario.types';

export function createEmptyScenario(): ScenarioEditor {
  return {
    title: '',
    synopsis: '',
    mainPrompt: '',
    visibility: 'PRIVATE',
    questions: [],
    contexts: [],
    tags: [],
  };
}

export const scenarioEditorSchema = schema<ScenarioEditor>((path) => {
  required(path.title, { message: 'Le titre est obligatoire.' });
  pattern(path.title, NOT_BLANK_PATTERN, {
    message: 'Le titre ne peut pas contenir uniquement des espaces.',
    when: ({ value }) => value() !== '',
  });
  maxLength(path.title, SCENARIO_LIMITS.TITLE_MAX_LENGTH, {
    message: `Le titre ne doit pas dépasser ${SCENARIO_LIMITS.TITLE_MAX_LENGTH} caractères.`,
  });

  required(path.synopsis, { message: 'Le synopsis est obligatoire.' });
  pattern(path.synopsis, NOT_BLANK_PATTERN, {
    message: 'Le synopsis ne peut pas contenir uniquement des espaces.',
    when: ({ value }) => value() !== '',
  });
  maxLength(path.synopsis, SCENARIO_LIMITS.SYNOPSIS_MAX_LENGTH, {
    message: `Le synopsis ne doit pas dépasser ${SCENARIO_LIMITS.SYNOPSIS_MAX_LENGTH} caractères.`,
  });

  required(path.mainPrompt, { message: 'Le prompt principal est obligatoire.' });
  pattern(path.mainPrompt, NOT_BLANK_PATTERN, {
    message: 'Le prompt principal ne peut pas contenir uniquement des espaces.',
    when: ({ value }) => value() !== '',
  });
  maxLength(path.mainPrompt, SCENARIO_LIMITS.MAIN_PROMPT_MAX_LENGTH, {
    message: `Le prompt principal ne doit pas dépasser ${SCENARIO_LIMITS.MAIN_PROMPT_MAX_LENGTH} caractères.`,
  });
});
