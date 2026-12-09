import type { Visibility } from './scenario.types';

export const SCENARIO_LIMITS = {
  TITLE_MAX_LENGTH: 100,
  SYNOPSIS_MAX_LENGTH: 1000,
  MAIN_PROMPT_MAX_LENGTH: 5000,

  QUESTIONS_MAX_COUNT: 10,
  QUESTION_LABEL_MAX_LENGTH: 255,
  VARIABLE_NAME_MAX_LENGTH: 50,

  OPTIONS_MIN_COUNT: 2,
  OPTIONS_MAX_COUNT: 10,
  OPTION_LABEL_MAX_LENGTH: 255,

  CONTEXTS_MAX_COUNT: 20,
  CONTEXT_MAX_LENGTH: 500,

  TAGS_MAX_COUNT: 5,
  TAG_MAX_LENGTH: 30,
} as const;

export const NOT_BLANK_PATTERN = /\S/;

export const VARIABLE_NAME_PATTERN = /^[a-z][a-z0-9_]*$/;

export const VISIBILITY_LABELS: Record<Visibility, string> = {
  PRIVATE: 'Privé',
  PUBLIC: 'Public',
};

export const DELETED_AUTHOR_LABEL = 'Utilisateur supprimé';
