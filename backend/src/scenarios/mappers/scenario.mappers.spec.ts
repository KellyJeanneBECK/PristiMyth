import { QuestionType, Visibility } from '../../generated/prisma/enums';
import {
  toMyScenarioCard,
  toScenarioCard,
  toScenarioDetail,
  toScenarioEditor,
} from './scenario.mappers';
import type {
  MyScenarioCardRow,
  ScenarioCardRow,
  ScenarioDetailRow,
  ScenarioEditorRow,
} from '../selects/scenario.selects';

describe('scenario mappers', () => {
  const scenarioTags = [
    { tag: { name: 'fantasy' } },
    { tag: { name: 'horreur' } },
  ];

  const cardRow: ScenarioCardRow = {
    id: 'scenario-uuid',
    title: 'La crypte oubliée',
    author: { pseudo: 'pseudoriginal' },
    scenarioTags,
  };

  describe('toScenarioCard', () => {
    it('should map the fields and flatten the tags', () => {
      expect(toScenarioCard(cardRow)).toEqual({
        id: 'scenario-uuid',
        title: 'La crypte oubliée',
        authorPseudo: 'pseudoriginal',
        tags: ['fantasy', 'horreur'],
      });
    });

    it('should return a null authorPseudo when the author was deleted', () => {
      const result = toScenarioCard({ ...cardRow, author: null });

      expect(result.authorPseudo).toBeNull();
    });

    it('should return an empty tags array when there are no tags', () => {
      const result = toScenarioCard({ ...cardRow, scenarioTags: [] });

      expect(result.tags).toEqual([]);
    });
  });

  describe('toMyScenarioCard', () => {
    it('should add the visibility and the update date to the card', () => {
      const updatedAt = new Date('2026-12-05T10:00:00Z');
      const row: MyScenarioCardRow = {
        ...cardRow,
        visibility: Visibility.PRIVATE,
        updatedAt,
      };

      expect(toMyScenarioCard(row)).toEqual({
        id: 'scenario-uuid',
        title: 'La crypte oubliée',
        authorPseudo: 'pseudoriginal',
        tags: ['fantasy', 'horreur'],
        visibility: Visibility.PRIVATE,
        updatedAt,
      });
    });
  });

  describe('toScenarioDetail', () => {
    const detailRow: ScenarioDetailRow = {
      ...cardRow,
      synopsis: 'Un aventurier explore une crypte maudite.',
      visibility: Visibility.PUBLIC,
      authorId: 'author-uuid',
    };

    it('should map the detail without exposing the author id', () => {
      const result = toScenarioDetail(detailRow, 'author-uuid');

      expect(result).toEqual({
        id: 'scenario-uuid',
        title: 'La crypte oubliée',
        authorPseudo: 'pseudoriginal',
        tags: ['fantasy', 'horreur'],
        synopsis: 'Un aventurier explore une crypte maudite.',
        visibility: Visibility.PUBLIC,
        isAuthor: true,
      });
      expect(result).not.toHaveProperty('authorId');
    });

    it.each([
      ['another user', 'other-user-uuid'],
      ['an anonymous visitor', undefined],
    ])('should set isAuthor to false for %s', (_case, currentUserId) => {
      const result = toScenarioDetail(detailRow, currentUserId);

      expect(result.isAuthor).toBe(false);
    });

    it('should set isAuthor to false when the author was deleted', () => {
      const row: ScenarioDetailRow = {
        ...detailRow,
        author: null,
        authorId: null,
      };

      expect(toScenarioDetail(row).isAuthor).toBe(false);
    });
  });

  describe('toScenarioEditor', () => {
    const editorRow: ScenarioEditorRow = {
      title: 'La crypte oubliée',
      synopsis: 'Un aventurier explore une crypte maudite.',
      mainPrompt: '{{nom_personnage}}, un {{classe}}, entre dans la crypte.',
      visibility: Visibility.PUBLIC,
      questions: [
        {
          type: QuestionType.FREE_TEXT,
          label: 'Quel est le nom de ton personnage ?',
          variableName: 'nom_personnage',
          questionOptions: [],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          label: 'Quelle est ta classe ?',
          variableName: 'classe',
          questionOptions: [{ label: 'Guerrier' }, { label: 'Mage' }],
        },
      ],
      contexts: [
        { content: 'La crypte est hantée.' },
        { content: 'Il pleut.' },
      ],
      scenarioTags,
    };

    it('should map the editor data in the same shape as SaveScenarioDto', () => {
      expect(toScenarioEditor(editorRow)).toEqual({
        title: 'La crypte oubliée',
        synopsis: 'Un aventurier explore une crypte maudite.',
        mainPrompt: '{{nom_personnage}}, un {{classe}}, entre dans la crypte.',
        visibility: Visibility.PUBLIC,
        questions: [
          {
            type: QuestionType.FREE_TEXT,
            label: 'Quel est le nom de ton personnage ?',
            variableName: 'nom_personnage',
            options: [],
          },
          {
            type: QuestionType.SINGLE_CHOICE,
            label: 'Quelle est ta classe ?',
            variableName: 'classe',
            options: ['Guerrier', 'Mage'],
          },
        ],
        contexts: ['La crypte est hantée.', 'Il pleut.'],
        tags: ['fantasy', 'horreur'],
      });
    });

    it('should return empty arrays when there are no questions, contexts or tags', () => {
      const result = toScenarioEditor({
        ...editorRow,
        questions: [],
        contexts: [],
        scenarioTags: [],
      });

      expect(result.questions).toEqual([]);
      expect(result.contexts).toEqual([]);
      expect(result.tags).toEqual([]);
    });
  });
});
