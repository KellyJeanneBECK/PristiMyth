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
    scenario: { create: jest.Mock; findMany: jest.Mock; findFirst: jest.Mock };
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
      scenario: {
        create: jest.fn().mockResolvedValue({ id: 'scenario-uuid' }),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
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
});
