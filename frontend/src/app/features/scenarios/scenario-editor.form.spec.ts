import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { createEmptyScenario, scenarioEditorSchema } from './scenario-editor.form';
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
});
