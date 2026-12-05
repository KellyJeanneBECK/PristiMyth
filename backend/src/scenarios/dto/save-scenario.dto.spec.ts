import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { SaveScenarioDto } from './save-scenario.dto';
import { SCENARIO_LIMITS } from '../scenario.constants';

type Payload = Record<string, unknown>;

const buildScenario = (overrides: Payload = {}): Payload => ({
  title: 'La crypte oubliée',
  synopsis: 'Un aventurier explore une crypte maudite.',
  mainPrompt: '{{nom_personnage}} entre dans la crypte.',
  visibility: 'PRIVATE',
  ...overrides,
});

const buildQuestion = (overrides: Payload = {}): Payload => ({
  type: 'FREE_TEXT',
  label: 'Quel est le nom de ton personnage ?',
  variableName: 'nom_personnage',
  ...overrides,
});

const toErrorPaths = (errors: ValidationError[], parent = ''): string[] =>
  errors.flatMap((error) => {
    const path = parent ? `${parent}.${error.property}` : error.property;
    const own = error.constraints ? [path] : [];
    const nested = error.children ? toErrorPaths(error.children, path) : [];
    return [...own, ...nested];
  });

const validatePayload = async (payload: Payload): Promise<string[]> => {
  const dto = plainToInstance(SaveScenarioDto, payload);
  return toErrorPaths(await validate(dto));
};

describe('SaveScenarioDto', () => {
  describe('valid payloads', () => {
    it('should accept a scenario without questions, contexts or tags', async () => {
      await expect(validatePayload(buildScenario())).resolves.toEqual([]);
    });

    it('should accept a complete scenario', async () => {
      const payload = buildScenario({
        visibility: 'PUBLIC',
        questions: [
          buildQuestion(),
          buildQuestion({
            type: 'SINGLE_CHOICE',
            label: 'Quelle classe ?',
            variableName: 'classe',
            options: ['Guerrier', 'Mage'],
          }),
          buildQuestion({
            type: 'MULTIPLE_CHOICE',
            label: 'Quels objets ?',
            variableName: 'objets',
            options: ['Torche', 'Corde', 'Épée'],
          }),
        ],
        contexts: ['La crypte est hantée.'],
        tags: ['Fantasy', 'Horreur'],
      });

      await expect(validatePayload(payload)).resolves.toEqual([]);
    });

    it('should accept empty optional arrays', async () => {
      const payload = buildScenario({ questions: [], contexts: [], tags: [] });

      await expect(validatePayload(payload)).resolves.toEqual([]);
    });
  });

  describe('scenario fields', () => {
    it.each(['title', 'synopsis', 'mainPrompt', 'visibility'])(
      'should reject a missing %s',
      async (field) => {
        const payload = buildScenario({ [field]: undefined });

        await expect(validatePayload(payload)).resolves.toEqual([field]);
      },
    );

    it.each(['title', 'synopsis', 'mainPrompt'])(
      'should reject a blank %s',
      async (field) => {
        const payload = buildScenario({ [field]: '   ' });

        await expect(validatePayload(payload)).resolves.toEqual([field]);
      },
    );

    it.each([
      ['title', SCENARIO_LIMITS.TITLE_MAX_LENGTH],
      ['synopsis', SCENARIO_LIMITS.SYNOPSIS_MAX_LENGTH],
      ['mainPrompt', SCENARIO_LIMITS.MAIN_PROMPT_MAX_LENGTH],
    ])('should reject a %s longer than %i characters', async (field, max) => {
      const payload = buildScenario({ [field]: 'a'.repeat(max + 1) });

      await expect(validatePayload(payload)).resolves.toEqual([field]);
    });

    it('should reject an unknown visibility', async () => {
      const payload = buildScenario({ visibility: 'SECRET' });

      await expect(validatePayload(payload)).resolves.toEqual(['visibility']);
    });
  });

  describe('questions', () => {
    it('should reject an invalid question inside the array', async () => {
      const payload = buildScenario({
        questions: [buildQuestion({ label: undefined })],
      });

      await expect(validatePayload(payload)).resolves.toEqual([
        'questions.0.label',
      ]);
    });

    it(`should reject more than ${SCENARIO_LIMITS.QUESTIONS_MAX_COUNT} questions`, async () => {
      const questions = Array.from(
        { length: SCENARIO_LIMITS.QUESTIONS_MAX_COUNT + 1 },
        (_, index) => buildQuestion({ variableName: `variable_${index}` }),
      );

      await expect(
        validatePayload(buildScenario({ questions })),
      ).resolves.toEqual(['questions']);
    });

    it('should reject two questions with the same variableName', async () => {
      const payload = buildScenario({
        questions: [
          buildQuestion(),
          buildQuestion({ label: 'Autre question' }),
        ],
      });

      await expect(validatePayload(payload)).resolves.toEqual(['questions']);
    });

    it('should reject an unknown question type', async () => {
      const payload = buildScenario({
        questions: [buildQuestion({ type: 'OPEN', options: ['a', 'b'] })],
      });

      await expect(validatePayload(payload)).resolves.toEqual([
        'questions.0.type',
      ]);
    });

    it.each(['nom', 'nom_personnage', 'pnj2'])(
      'should accept the variableName "%s"',
      async (variableName) => {
        const payload = buildScenario({
          questions: [buildQuestion({ variableName })],
        });

        await expect(validatePayload(payload)).resolves.toEqual([]);
      },
    );

    it.each(['', 'Nom', '1nom', '_nom', 'mon nom', 'nom-perso', '{{nom}}'])(
      'should reject the variableName "%s"',
      async (variableName) => {
        const payload = buildScenario({
          questions: [buildQuestion({ variableName })],
        });

        await expect(validatePayload(payload)).resolves.toEqual([
          'questions.0.variableName',
        ]);
      },
    );

    it('should accept a FREE_TEXT question without options', async () => {
      const payload = buildScenario({ questions: [buildQuestion()] });

      await expect(validatePayload(payload)).resolves.toEqual([]);
    });

    it.each([
      ['SINGLE_CHOICE', undefined],
      ['SINGLE_CHOICE', []],
      ['SINGLE_CHOICE', ['Seule option']],
      ['MULTIPLE_CHOICE', undefined],
      ['MULTIPLE_CHOICE', []],
      ['MULTIPLE_CHOICE', ['Seule option']],
    ])('should reject a %s question with options %j', async (type, options) => {
      const payload = buildScenario({
        questions: [buildQuestion({ type, options })],
      });

      await expect(validatePayload(payload)).resolves.toEqual([
        'questions.0.options',
      ]);
    });

    it.each([
      ['duplicated', ['Mage', 'Mage']],
      ['blank', ['Mage', '   ']],
      [
        'too long',
        ['Mage', 'a'.repeat(SCENARIO_LIMITS.OPTION_LABEL_MAX_LENGTH + 1)],
      ],
      [
        'too many',
        Array.from(
          { length: SCENARIO_LIMITS.OPTIONS_MAX_COUNT + 1 },
          (_, index) => `Option ${index}`,
        ),
      ],
    ])('should reject %s options', async (_case, options) => {
      const payload = buildScenario({
        questions: [buildQuestion({ type: 'SINGLE_CHOICE', options })],
      });

      await expect(validatePayload(payload)).resolves.toEqual([
        'questions.0.options',
      ]);
    });
  });

  describe('contexts', () => {
    it.each([
      ['a blank context', ['   ']],
      [
        'a too long context',
        ['a'.repeat(SCENARIO_LIMITS.CONTEXT_MAX_LENGTH + 1)],
      ],
      ['a non-string context', [42]],
      [
        'too many contexts',
        Array.from(
          { length: SCENARIO_LIMITS.CONTEXTS_MAX_COUNT + 1 },
          (_, index) => `Contexte ${index}`,
        ),
      ],
    ])('should reject %s', async (_case, contexts) => {
      const payload = buildScenario({ contexts });

      await expect(validatePayload(payload)).resolves.toEqual(['contexts']);
    });
  });

  describe('tags', () => {
    it.each([
      ['duplicated tags (case-insensitive)', ['Fantasy', ' fantasy ']],
      ['a blank tag', ['   ']],
      ['a too long tag', ['a'.repeat(SCENARIO_LIMITS.TAG_MAX_LENGTH + 1)]],
      [
        'too many tags',
        Array.from(
          { length: SCENARIO_LIMITS.TAGS_MAX_COUNT + 1 },
          (_, index) => `tag${index}`,
        ),
      ],
    ])('should reject %s', async (_case, tags) => {
      const payload = buildScenario({ tags });

      await expect(validatePayload(payload)).resolves.toEqual(['tags']);
    });
  });
});
