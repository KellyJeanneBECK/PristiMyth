import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { createEmptyScenario, scenarioEditorSchema, validateNewTag } from './scenario-editor.form';
import { SCENARIO_LIMITS } from './scenario.constants';
import type { ScenarioEditor } from './scenario.types';

describe('scenarioEditorSchema', () => {
  const validScenario = (): ScenarioEditor => ({
    ...createEmptyScenario(),
    title: 'La crypte oubliée',
    synopsis: 'Un aventurier explore une crypte maudite.',
    mainPrompt: '{{nom_personnage}} entre dans la crypte.',
  });

  const buildForm = (value: ScenarioEditor) =>
    TestBed.runInInjectionContext(() => form(signal(value), scenarioEditorSchema));

  const messagesOf = (errors: readonly { message?: string }[]) =>
    errors.map((error) => error.message);

  describe('createEmptyScenario', () => {
    it('should select the private visibility by default', () => {
      expect(createEmptyScenario().visibility).toBe('PRIVATE');
    });

    it('should start with empty lists', () => {
      const scenario = createEmptyScenario();

      expect(scenario.questions).toEqual([]);
      expect(scenario.contexts).toEqual([]);
      expect(scenario.tags).toEqual([]);
    });
  });

  it('should be invalid when the scenario is empty', () => {
    const scenarioForm = buildForm(createEmptyScenario());

    expect(scenarioForm().invalid()).toBe(true);
    expect(scenarioForm.title().invalid()).toBe(true);
    expect(scenarioForm.synopsis().invalid()).toBe(true);
    expect(scenarioForm.mainPrompt().invalid()).toBe(true);
  });

  it('should be valid when the required fields are filled', () => {
    const scenarioForm = buildForm(validScenario());

    expect(scenarioForm().valid()).toBe(true);
  });

  describe.each([
    ['title', 'Le titre', SCENARIO_LIMITS.TITLE_MAX_LENGTH],
    ['synopsis', 'Le synopsis', SCENARIO_LIMITS.SYNOPSIS_MAX_LENGTH],
    ['mainPrompt', 'Le prompt principal', SCENARIO_LIMITS.MAIN_PROMPT_MAX_LENGTH],
  ] as const)('%s', (field, label, maxLengthValue) => {
    it('should show only the "required" error when empty', () => {
      const scenarioForm = buildForm({ ...validScenario(), [field]: '' });

      expect(messagesOf(scenarioForm[field]().errors())).toEqual([`${label} est obligatoire.`]);
    });

    it('should reject a value made only of spaces', () => {
      const scenarioForm = buildForm({ ...validScenario(), [field]: '   ' });

      expect(messagesOf(scenarioForm[field]().errors())).toEqual([
        `${label} ne peut pas contenir uniquement des espaces.`,
      ]);
    });

    it(`should reject more than ${maxLengthValue} characters`, () => {
      const scenarioForm = buildForm({
        ...validScenario(),
        [field]: 'a'.repeat(maxLengthValue + 1),
      });

      expect(messagesOf(scenarioForm[field]().errors())).toEqual([
        `${label} ne doit pas dépasser ${maxLengthValue} caractères.`,
      ]);
    });

    it(`should accept exactly ${maxLengthValue} characters`, () => {
      const scenarioForm = buildForm({ ...validScenario(), [field]: 'a'.repeat(maxLengthValue) });

      expect(scenarioForm[field]().valid()).toBe(true);
    });
  });

  describe('contexts', () => {
    it('should accept valid contexts', () => {
      const scenarioForm = buildForm({
        ...validScenario(),
        contexts: ['La crypte est hantée.', 'Il pleut.'],
      });

      expect(scenarioForm().valid()).toBe(true);
    });

    it('should reject an empty context with only the "required" error', () => {
      const scenarioForm = buildForm({ ...validScenario(), contexts: ['Il pleut.', ''] });

      expect(scenarioForm().invalid()).toBe(true);
      expect(messagesOf(scenarioForm.contexts[1]().errors())).toEqual([
        'Le contexte est obligatoire.',
      ]);
    });

    it('should reject a context made only of spaces', () => {
      const scenarioForm = buildForm({ ...validScenario(), contexts: ['   '] });

      expect(messagesOf(scenarioForm.contexts[0]().errors())).toEqual([
        'Le contexte ne peut pas contenir uniquement des espaces.',
      ]);
    });

    it(`should reject a context longer than ${SCENARIO_LIMITS.CONTEXT_MAX_LENGTH} characters`, () => {
      const scenarioForm = buildForm({
        ...validScenario(),
        contexts: ['a'.repeat(SCENARIO_LIMITS.CONTEXT_MAX_LENGTH + 1)],
      });

      expect(messagesOf(scenarioForm.contexts[0]().errors())).toEqual([
        `Le contexte ne doit pas dépasser ${SCENARIO_LIMITS.CONTEXT_MAX_LENGTH} caractères.`,
      ]);
    });

    it(`should reject more than ${SCENARIO_LIMITS.CONTEXTS_MAX_COUNT} contexts`, () => {
      const contexts = Array.from(
        { length: SCENARIO_LIMITS.CONTEXTS_MAX_COUNT + 1 },
        (_, index) => `Contexte ${index}`,
      );
      const scenarioForm = buildForm({ ...validScenario(), contexts });

      expect(messagesOf(scenarioForm.contexts().errors())).toEqual([
        `Vous ne pouvez pas ajouter plus de ${SCENARIO_LIMITS.CONTEXTS_MAX_COUNT} contextes.`,
      ]);
    });
  });

  describe('tags', () => {
    it(`should reject more than ${SCENARIO_LIMITS.TAGS_MAX_COUNT} tags`, () => {
      const tags = Array.from(
        { length: SCENARIO_LIMITS.TAGS_MAX_COUNT + 1 },
        (_, index) => `tag${index}`,
      );
      const scenarioForm = buildForm({ ...validScenario(), tags });

      expect(scenarioForm.tags().invalid()).toBe(true);
    });
  });

  describe('validateNewTag', () => {
    it('should trim and lowercase the tag', () => {
      expect(validateNewTag([], '  Fantasy ')).toEqual({ ok: true, tag: 'fantasy' });
    });

    it.each(['', '   '])('should refuse an empty input (%j)', (input) => {
      expect(validateNewTag([], input)).toEqual({
        ok: false,
        error: 'Saisissez un tag avant de l’ajouter.',
      });
    });

    it('should refuse a duplicate, whatever the case', () => {
      expect(validateNewTag(['fantasy'], 'FANTASY')).toEqual({
        ok: false,
        error: 'Le tag « fantasy » est déjà ajouté.',
      });
    });

    it(`should refuse a tag longer than ${SCENARIO_LIMITS.TAG_MAX_LENGTH} characters`, () => {
      const result = validateNewTag([], 'a'.repeat(SCENARIO_LIMITS.TAG_MAX_LENGTH + 1));

      expect(result.ok).toBe(false);
    });

    it(`should accept a tag of exactly ${SCENARIO_LIMITS.TAG_MAX_LENGTH} characters`, () => {
      const result = validateNewTag([], 'a'.repeat(SCENARIO_LIMITS.TAG_MAX_LENGTH));

      expect(result.ok).toBe(true);
    });

    it('should refuse a new tag when the maximum is reached', () => {
      const tags = Array.from({ length: SCENARIO_LIMITS.TAGS_MAX_COUNT }, (_, i) => `tag${i}`);

      expect(validateNewTag(tags, 'horreur')).toEqual({
        ok: false,
        error: `Vous ne pouvez pas ajouter plus de ${SCENARIO_LIMITS.TAGS_MAX_COUNT} tags.`,
      });
    });
  });
});
