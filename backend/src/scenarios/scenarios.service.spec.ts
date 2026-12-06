import { Test, TestingModule } from '@nestjs/testing';
import { ScenariosService } from './scenarios.service';
import { PrismaService } from '../prisma.service';
import { Prisma } from '../generated/prisma/client';
import { SaveScenarioDto } from './dto/save-scenario.dto';
import {
  Visibility,
  QuestionType,
  ScenarioStatus,
} from '../generated/prisma/enums';
import { QuestionDto } from './dto/question.dto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CATALOG_MAX_RESULTS } from './scenario.constants';
import {
  myScenarioCardSelect,
  scenarioCardSelect,
  scenarioDetailSelect,
  scenarioEditorSelect,
} from './selects/scenario.selects';
import type {
  MyScenarioCardRow,
  ScenarioCardRow,
  ScenarioDetailRow,
  ScenarioEditorRow,
} from './selects/scenario.selects';

describe('ScenariosService', () => {
  let service: ScenariosService;
  let prismaMock: {
    $transaction: jest.Mock;
    scenario: {
      create: jest.Mock;
      update: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
    };
    question: { deleteMany: jest.Mock };
    authorContext: { deleteMany: jest.Mock };
    scenarioTag: { deleteMany: jest.Mock };
  };

  const authorId = 'author-uuid';
  const scenarioId = 'scenario-uuid';

  const buildDto = (
    overrides: Partial<SaveScenarioDto> = {},
  ): SaveScenarioDto => ({
    title: 'La crypte oubliée',
    synopsis: 'Un aventurier explore une crypte maudite.',
    mainPrompt: '{{nom_personnage}} entre dans la crypte.',
    visibility: Visibility.PRIVATE,
    ...overrides,
  });

  const buildQuestion = (
    overrides: Partial<QuestionDto> = {},
  ): QuestionDto => ({
    type: QuestionType.FREE_TEXT,
    label: 'Quel est le nom de ton personnage ?',
    variableName: 'nom_personnage',
    ...overrides,
  });

  const cardRow: ScenarioCardRow = {
    id: scenarioId,
    title: 'La crypte oubliée',
    author: { pseudo: 'pseudoriginal' },
    scenarioTags: [{ tag: { name: 'fantasy' } }],
  };

  const myCardRow: MyScenarioCardRow = {
    ...cardRow,
    visibility: Visibility.PRIVATE,
    updatedAt: new Date('2026-12-05T10:00:00Z'),
  };

  const detailRow: ScenarioDetailRow = {
    ...cardRow,
    synopsis: 'Un aventurier explore une crypte maudite.',
    visibility: Visibility.PRIVATE,
    authorId,
  };

  const editorRow: ScenarioEditorRow = {
    title: 'La crypte oubliée',
    synopsis: 'Un aventurier explore une crypte maudite.',
    mainPrompt: '{{nom_personnage}} entre dans la crypte.',
    visibility: Visibility.PRIVATE,
    questions: [],
    contexts: [],
    scenarioTags: [{ tag: { name: 'fantasy' } }],
  };

  const getCreateData = (): Prisma.ScenarioCreateInput => {
    const [args] = prismaMock.scenario.create.mock.calls[0] as [
      Prisma.ScenarioCreateArgs,
    ];
    return args.data as Prisma.ScenarioCreateInput;
  };

  beforeEach(async () => {
    prismaMock = {
      $transaction: jest.fn().mockResolvedValue([]),
      scenario: {
        create: jest.fn().mockResolvedValue({ id: 'scenario-uuid' }),
        update: jest.fn().mockReturnValue('update-scenario'),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      question: { deleteMany: jest.fn().mockReturnValue('delete-questions') },
      authorContext: {
        deleteMany: jest.fn().mockReturnValue('delete-contexts'),
      },
      scenarioTag: {
        deleteMany: jest.fn().mockReturnValue('delete-scenario-tags'),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScenariosService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<ScenariosService>(ScenariosService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createScenario', () => {
    it('should create the scenario with its fields and connect the author', async () => {
      const dto = buildDto({ visibility: Visibility.PUBLIC });

      await service.createScenario(authorId, dto);

      expect(prismaMock.scenario.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            title: dto.title,
            synopsis: dto.synopsis,
            mainPrompt: dto.mainPrompt,
            visibility: Visibility.PUBLIC,
            author: { connect: { id: authorId } },
          }),
          select: { id: true },
        }),
      );
    });

    it('should create no children when questions, contexts and tags are absent', async () => {
      await service.createScenario(authorId, buildDto());

      const data = getCreateData();
      expect(data.questions).toEqual({ create: [] });
      expect(data.contexts).toEqual({ create: [] });
      expect(data.scenarioTags).toEqual({ create: [] });
    });

    it('should normalize tags and connect or create them', async () => {
      const dto = buildDto({ tags: ['  Fantasy ', 'HORREUR', 'fantasy'] });

      await service.createScenario(authorId, dto);

      expect(getCreateData().scenarioTags).toEqual({
        create: [
          {
            tag: {
              connectOrCreate: {
                where: { name: 'fantasy' },
                create: { name: 'fantasy' },
              },
            },
          },
          {
            tag: {
              connectOrCreate: {
                where: { name: 'horreur' },
                create: { name: 'horreur' },
              },
            },
          },
        ],
      });
    });

    it('should accept a free text question with an empty options array', async () => {
      const dto = buildDto({ questions: [buildQuestion({ options: [] })] });

      await service.createScenario(authorId, dto);

      expect(prismaMock.scenario.create).toHaveBeenCalled();
    });

    it('should reject a free text question with options without calling Prisma', async () => {
      const dto = buildDto({
        questions: [buildQuestion({ options: ['Option inutile'] })],
      });

      await expect(service.createScenario(authorId, dto)).rejects.toThrow(
        BadRequestException,
      );
      expect(prismaMock.scenario.create).not.toHaveBeenCalled();
    });
  });

  describe('findPublicScenarios', () => {
    it('should query public and published scenarios, newest first, with a limit', async () => {
      await service.findPublicScenarios();

      expect(prismaMock.scenario.findMany).toHaveBeenCalledWith({
        where: {
          visibility: Visibility.PUBLIC,
          status: ScenarioStatus.PUBLISHED,
        },
        select: scenarioCardSelect,
        orderBy: { createdAt: 'desc' },
        take: CATALOG_MAX_RESULTS,
      });
    });

    it('should return the scenarios mapped to cards', async () => {
      prismaMock.scenario.findMany.mockResolvedValue([
        cardRow,
        { ...cardRow, id: 'other-uuid', author: null },
      ]);

      const result = await service.findPublicScenarios();

      expect(result).toEqual([
        {
          id: scenarioId,
          title: 'La crypte oubliée',
          authorPseudo: 'pseudoriginal',
          tags: ['fantasy'],
        },
        {
          id: 'other-uuid',
          title: 'La crypte oubliée',
          authorPseudo: null,
          tags: ['fantasy'],
        },
      ]);
    });

    it('should return an empty array when there is no public scenario', async () => {
      await expect(service.findPublicScenarios()).resolves.toEqual([]);
    });
  });

  describe('findMyScenarios', () => {
    it("should query the author's published scenarios, last updated first", async () => {
      await service.findMyScenarios(authorId);

      expect(prismaMock.scenario.findMany).toHaveBeenCalledWith({
        where: { authorId, status: ScenarioStatus.PUBLISHED },
        select: myScenarioCardSelect,
        orderBy: { updatedAt: 'desc' },
      });
    });

    it('should return the scenarios mapped with their visibility', async () => {
      prismaMock.scenario.findMany.mockResolvedValue([myCardRow]);

      const result = await service.findMyScenarios(authorId);

      expect(result).toEqual([
        {
          id: scenarioId,
          title: 'La crypte oubliée',
          authorPseudo: 'pseudoriginal',
          tags: ['fantasy'],
          visibility: Visibility.PRIVATE,
          updatedAt: myCardRow.updatedAt,
        },
      ]);
    });
  });

  describe('findMyScenarioForEditor', () => {
    it('should query the scenario by id, author and status', async () => {
      prismaMock.scenario.findFirst.mockResolvedValue(editorRow);

      await service.findMyScenarioForEditor(scenarioId, authorId);

      expect(prismaMock.scenario.findFirst).toHaveBeenCalledWith({
        where: {
          id: scenarioId,
          authorId,
          status: ScenarioStatus.PUBLISHED,
        },
        select: scenarioEditorSelect,
      });
    });

    it('should return the editor data', async () => {
      prismaMock.scenario.findFirst.mockResolvedValue(editorRow);

      const result = await service.findMyScenarioForEditor(
        scenarioId,
        authorId,
      );

      expect(result).toEqual({
        title: 'La crypte oubliée',
        synopsis: 'Un aventurier explore une crypte maudite.',
        mainPrompt: '{{nom_personnage}} entre dans la crypte.',
        visibility: Visibility.PRIVATE,
        questions: [],
        contexts: [],
        tags: ['fantasy'],
      });
    });

    it('should throw NotFoundException when the scenario is not found', async () => {
      await expect(
        service.findMyScenarioForEditor(scenarioId, authorId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findScenarioDetail', () => {
    it('should allow public scenarios or scenarios of the current user', async () => {
      prismaMock.scenario.findFirst.mockResolvedValue(detailRow);

      await service.findScenarioDetail(scenarioId, authorId);

      expect(prismaMock.scenario.findFirst).toHaveBeenCalledWith({
        where: {
          id: scenarioId,
          status: ScenarioStatus.PUBLISHED,
          OR: [{ visibility: Visibility.PUBLIC }, { authorId }],
        },
        select: scenarioDetailSelect,
      });
    });

    it('should only allow public scenarios for an anonymous visitor', async () => {
      prismaMock.scenario.findFirst.mockResolvedValue({
        ...detailRow,
        visibility: Visibility.PUBLIC,
      });

      await service.findScenarioDetail(scenarioId);

      expect(prismaMock.scenario.findFirst).toHaveBeenCalledWith({
        where: {
          id: scenarioId,
          status: ScenarioStatus.PUBLISHED,
          OR: [{ visibility: Visibility.PUBLIC }],
        },
        select: scenarioDetailSelect,
      });
    });

    it('should return the detail with isAuthor set for the author', async () => {
      prismaMock.scenario.findFirst.mockResolvedValue(detailRow);

      const result = await service.findScenarioDetail(scenarioId, authorId);

      expect(result).toEqual({
        id: scenarioId,
        title: 'La crypte oubliée',
        authorPseudo: 'pseudoriginal',
        tags: ['fantasy'],
        synopsis: 'Un aventurier explore une crypte maudite.',
        visibility: Visibility.PRIVATE,
        isAuthor: true,
      });
    });

    it('should throw NotFoundException when the scenario is not found or not visible', async () => {
      await expect(
        service.findScenarioDetail(scenarioId, 'other-user-uuid'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateScenario', () => {
    const allowEdit = () =>
      prismaMock.scenario.findFirst.mockResolvedValue({ id: scenarioId });

    it('should check that the user is the author of a published scenario', async () => {
      allowEdit();

      await service.updateScenario(scenarioId, authorId, buildDto());

      expect(prismaMock.scenario.findFirst).toHaveBeenCalledWith({
        where: {
          id: scenarioId,
          authorId,
          status: ScenarioStatus.PUBLISHED,
        },
        select: { id: true },
      });
    });

    it('should throw NotFoundException without writing when the user cannot edit the scenario', async () => {
      await expect(
        service.updateScenario(scenarioId, 'other-user-uuid', buildDto()),
      ).rejects.toThrow(NotFoundException);
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('should reject a free text question with options before any database call', async () => {
      const dto = buildDto({
        questions: [buildQuestion({ options: ['Option inutile'] })],
      });

      await expect(
        service.updateScenario(scenarioId, authorId, dto),
      ).rejects.toThrow(BadRequestException);
      expect(prismaMock.scenario.findFirst).not.toHaveBeenCalled();
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('should delete the children of the scenario only', async () => {
      allowEdit();

      await service.updateScenario(scenarioId, authorId, buildDto());

      const where = { where: { scenarioId } };
      expect(prismaMock.question.deleteMany).toHaveBeenCalledWith(where);
      expect(prismaMock.authorContext.deleteMany).toHaveBeenCalledWith(where);
      expect(prismaMock.scenarioTag.deleteMany).toHaveBeenCalledWith(where);
    });

    it('should update the fields and recreate the children', async () => {
      allowEdit();
      const dto = buildDto({
        visibility: Visibility.PUBLIC,
        questions: [
          buildQuestion({
            type: QuestionType.SINGLE_CHOICE,
            label: 'Quelle classe ?',
            variableName: 'classe',
            options: ['Guerrier', 'Mage'],
          }),
        ],
        contexts: ['La crypte est hantée.'],
        tags: [' Fantasy '],
      });

      await service.updateScenario(scenarioId, authorId, dto);

      expect(prismaMock.scenario.update).toHaveBeenCalledWith({
        where: { id: scenarioId },
        data: {
          title: dto.title,
          synopsis: dto.synopsis,
          mainPrompt: dto.mainPrompt,
          visibility: Visibility.PUBLIC,
          questions: {
            create: [
              {
                type: QuestionType.SINGLE_CHOICE,
                label: 'Quelle classe ?',
                variableName: 'classe',
                position: 0,
                questionOptions: {
                  create: [
                    { label: 'Guerrier', position: 0 },
                    { label: 'Mage', position: 1 },
                  ],
                },
              },
            ],
          },
          contexts: {
            create: [{ content: 'La crypte est hantée.', position: 0 }],
          },
          scenarioTags: {
            create: [
              {
                tag: {
                  connectOrCreate: {
                    where: { name: 'fantasy' },
                    create: { name: 'fantasy' },
                  },
                },
              },
            ],
          },
        },
        select: { id: true },
      });
    });

    it('should run the deletions then the update in a single transaction, in this order', async () => {
      allowEdit();

      await service.updateScenario(scenarioId, authorId, buildDto());

      expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
      expect(prismaMock.$transaction).toHaveBeenCalledWith([
        'delete-questions',
        'delete-contexts',
        'delete-scenario-tags',
        'update-scenario',
      ]);
    });

    it('should return nothing', async () => {
      allowEdit();

      await expect(
        service.updateScenario(scenarioId, authorId, buildDto()),
      ).resolves.toBeUndefined();
    });
  });

  describe('deleteScenario', () => {
    const allowEdit = () =>
      prismaMock.scenario.findFirst.mockResolvedValue({ id: scenarioId });

    beforeEach(() => {
      prismaMock.scenario.update.mockResolvedValue({ id: scenarioId });
    });

    it('should check that the user is the author of a published scenario', async () => {
      allowEdit();

      await service.deleteScenario(scenarioId, authorId);

      expect(prismaMock.scenario.findFirst).toHaveBeenCalledWith({
        where: {
          id: scenarioId,
          authorId,
          status: ScenarioStatus.PUBLISHED,
        },
        select: { id: true },
      });
    });

    it('should throw NotFoundException without updating when the user cannot delete the scenario', async () => {
      await expect(
        service.deleteScenario(scenarioId, 'other-user-uuid'),
      ).rejects.toThrow(NotFoundException);
      expect(prismaMock.scenario.update).not.toHaveBeenCalled();
    });

    it('should only set the status to DELETED', async () => {
      allowEdit();

      await service.deleteScenario(scenarioId, authorId);

      expect(prismaMock.scenario.update).toHaveBeenCalledWith({
        where: { id: scenarioId },
        data: { status: ScenarioStatus.DELETED },
        select: { id: true },
      });
    });

    it('should keep the children of the scenario', async () => {
      allowEdit();

      await service.deleteScenario(scenarioId, authorId);

      expect(prismaMock.question.deleteMany).not.toHaveBeenCalled();
      expect(prismaMock.authorContext.deleteMany).not.toHaveBeenCalled();
      expect(prismaMock.scenarioTag.deleteMany).not.toHaveBeenCalled();
      expect(prismaMock.$transaction).not.toHaveBeenCalled();
    });

    it('should return nothing', async () => {
      allowEdit();

      await expect(
        service.deleteScenario(scenarioId, authorId),
      ).resolves.toBeUndefined();
    });
  });
});
