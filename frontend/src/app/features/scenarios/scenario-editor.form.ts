import { applyEach, maxLength, pattern, required, schema } from '@angular/forms/signals';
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
  // --- Title ---
  required(path.title, { message: 'Le titre est obligatoire.' });
  pattern(path.title, NOT_BLANK_PATTERN, {
    message: 'Le titre ne peut pas contenir uniquement des espaces.',
    when: ({ value }) => value() !== '',
  });
  maxLength(path.title, SCENARIO_LIMITS.TITLE_MAX_LENGTH, {
    message: `Le titre ne doit pas dépasser ${SCENARIO_LIMITS.TITLE_MAX_LENGTH} caractères.`,
  });

  // --- Synopsis ---
  required(path.synopsis, { message: 'Le synopsis est obligatoire.' });
  pattern(path.synopsis, NOT_BLANK_PATTERN, {
    message: 'Le synopsis ne peut pas contenir uniquement des espaces.',
    when: ({ value }) => value() !== '',
  });
  maxLength(path.synopsis, SCENARIO_LIMITS.SYNOPSIS_MAX_LENGTH, {
    message: `Le synopsis ne doit pas dépasser ${SCENARIO_LIMITS.SYNOPSIS_MAX_LENGTH} caractères.`,
  });

  // --- Main Prompt ---
  required(path.mainPrompt, { message: 'Le prompt principal est obligatoire.' });
  pattern(path.mainPrompt, NOT_BLANK_PATTERN, {
    message: 'Le prompt principal ne peut pas contenir uniquement des espaces.',
    when: ({ value }) => value() !== '',
  });
  maxLength(path.mainPrompt, SCENARIO_LIMITS.MAIN_PROMPT_MAX_LENGTH, {
    message: `Le prompt principal ne doit pas dépasser ${SCENARIO_LIMITS.MAIN_PROMPT_MAX_LENGTH} caractères.`,
  });

  // --- Contexts ---
  maxLength(path.contexts, SCENARIO_LIMITS.CONTEXTS_MAX_COUNT, {
    message: `Vous ne pouvez pas ajouter plus de ${SCENARIO_LIMITS.CONTEXTS_MAX_COUNT} contextes.`,
  });
  applyEach(path.contexts, (context) => {
    required(context, { message: 'Le contexte est obligatoire.' });
    pattern(context, NOT_BLANK_PATTERN, {
      message: 'Le contexte ne peut pas contenir uniquement des espaces.',
      when: ({ value }) => value() !== '',
    });
    maxLength(context, SCENARIO_LIMITS.CONTEXT_MAX_LENGTH, {
      message: `Le contexte ne doit pas dépasser ${SCENARIO_LIMITS.CONTEXT_MAX_LENGTH} caractères.`,
    });
  });

  // --- Tags ---
  maxLength(path.tags, SCENARIO_LIMITS.TAGS_MAX_COUNT, {
    message: `Vous ne pouvez pas ajouter plus de ${SCENARIO_LIMITS.TAGS_MAX_COUNT} tags.`,
  });
});

export type NewTagResult = { ok: true; tag: string } | { ok: false; error: string };

export function validateNewTag(existingTags: readonly string[], input: string): NewTagResult {
  const tag = input.trim().toLowerCase();

  if (tag === '') {
    return { ok: false, error: 'Saisissez un tag avant de l’ajouter.' };
  }
  if (existingTags.length >= SCENARIO_LIMITS.TAGS_MAX_COUNT) {
    return {
      ok: false,
      error: `Vous ne pouvez pas ajouter plus de ${SCENARIO_LIMITS.TAGS_MAX_COUNT} tags.`,
    };
  }
  if (tag.length > SCENARIO_LIMITS.TAG_MAX_LENGTH) {
    return {
      ok: false,
      error: `Un tag ne doit pas dépasser ${SCENARIO_LIMITS.TAG_MAX_LENGTH} caractères.`,
    };
  }
  if (existingTags.some((existing) => existing.toLowerCase() === tag)) {
    return { ok: false, error: `Le tag « ${tag} » est déjà ajouté.` };
  }

  return { ok: true, tag };
}
