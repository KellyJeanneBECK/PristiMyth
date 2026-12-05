import { Test, TestingModule } from '@nestjs/testing';
import { ScenariosService } from './scenarios.service';
import { PrismaService } from '../prisma.service';
import { Prisma } from '../generated/prisma/client';
import { SaveScenarioDto } from './dto/save-scenario.dto';
import { Visibility, QuestionType } from '../generated/prisma/enums';
import { QuestionDto } from './dto/question.dto';
import { BadRequestException } from '@nestjs/common';

describe('ScenariosService', () => {
  let service: ScenariosService;
  let prismaMock: { scenario: { create: jest.Mock } };

  const authorId = 'author-uuid';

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
});
