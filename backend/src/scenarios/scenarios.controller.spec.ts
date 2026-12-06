import { Test, TestingModule } from '@nestjs/testing';
import { ScenariosController } from './scenarios.controller';
import { ScenariosService } from './scenarios.service';
import { Visibility } from '../generated/prisma/enums';
import { SaveScenarioDto } from './dto/save-scenario.dto';
import type { PublicUser } from '../auth/types/public-user.type';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ScenarioCard } from './types/scenario-card.type';
import type { MyScenarioCard } from './types/my-scenario-card.type';
import type { ScenarioEditor } from './types/scenario-editor.type';
import type { ScenarioDetail } from './types/scenario-detail.type';

describe('ScenariosController', () => {
  let controller: ScenariosController;

  const scenariosService = {
    createScenario: jest.fn(),
    updateScenario: jest.fn(),
    deleteScenario: jest.fn(),
    findPublicScenarios: jest.fn(),
    findMyScenarios: jest.fn(),
    findMyScenarioForEditor: jest.fn(),
    findScenarioDetail: jest.fn(),
  } satisfies Partial<Record<keyof ScenariosService, jest.Mock>>;

  const user: PublicUser = {
    id: 'author-uuid',
    pseudo: 'pseudoriginal',
    email: 'pseudoriginal@example.com',
    role: 'USER',
    createdAt: new Date(),
  };

  const scenarioId = 'scenario-uuid';

  const dto: SaveScenarioDto = {
    title: 'La crypte oubliée',
    synopsis: 'Un aventurier explore une crypte maudite.',
    mainPrompt: '{{nom_personnage}} entre dans la crypte.',
    visibility: Visibility.PRIVATE,
  };

  const card: ScenarioCard = {
    id: scenarioId,
    title: 'La crypte oubliée',
    authorPseudo: 'pseudoriginal',
    tags: ['fantasy'],
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ScenariosController],
      providers: [{ provide: ScenariosService, useValue: scenariosService }],
    }).compile();

    controller = module.get<ScenariosController>(ScenariosController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should pass the author id and the DTO to ScenariosService.create', async () => {
      scenariosService.createScenario.mockResolvedValue({
        id: 'scenario-uuid',
      });

      await controller.create(user, dto);

      expect(scenariosService.createScenario).toHaveBeenCalledWith(
        'author-uuid',
        dto,
      );
    });

    it('should return the id given by ScenariosService.create', async () => {
      scenariosService.createScenario.mockResolvedValue({
        id: 'scenario-uuid',
      });

      const result = await controller.create(user, dto);

      expect(result).toEqual({ id: 'scenario-uuid' });
    });

    it('should propagate the error thrown by ScenariosService.create', async () => {
      scenariosService.createScenario.mockRejectedValue(
        new BadRequestException('refused'),
      );

      await expect(controller.create(user, dto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('findPublic', () => {
    it('should return the cards given by ScenariosService.findPublicScenarios', async () => {
      scenariosService.findPublicScenarios.mockResolvedValue([card]);

      await expect(controller.findPublic()).resolves.toEqual([card]);
      expect(scenariosService.findPublicScenarios).toHaveBeenCalledWith();
    });
  });

  describe('findMine', () => {
    it("should return the current user's scenarios", async () => {
      const myCard: MyScenarioCard = {
        ...card,
        visibility: Visibility.PRIVATE,
        updatedAt: new Date(),
      };
      scenariosService.findMyScenarios.mockResolvedValue([myCard]);

      await expect(controller.findMine(user)).resolves.toEqual([myCard]);
      expect(scenariosService.findMyScenarios).toHaveBeenCalledWith(
        'author-uuid',
      );
    });
  });

  describe('findMineForEditor', () => {
    const editor: ScenarioEditor = {
      title: 'La crypte oubliée',
      synopsis: 'Un aventurier explore une crypte maudite.',
      mainPrompt: '{{nom_personnage}} entre dans la crypte.',
      visibility: Visibility.PRIVATE,
      questions: [],
      contexts: [],
      tags: ['fantasy'],
    };

    it('should pass the scenario id and the current user id', async () => {
      scenariosService.findMyScenarioForEditor.mockResolvedValue(editor);

      await expect(
        controller.findMineForEditor(scenarioId, user),
      ).resolves.toEqual(editor);
      expect(scenariosService.findMyScenarioForEditor).toHaveBeenCalledWith(
        scenarioId,
        'author-uuid',
      );
    });

    it('should propagate the NotFoundException', async () => {
      scenariosService.findMyScenarioForEditor.mockRejectedValue(
        new NotFoundException('Scenario not found'),
      );

      await expect(
        controller.findMineForEditor(scenarioId, user),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findDetail', () => {
    const detail: ScenarioDetail = {
      ...card,
      synopsis: 'Un aventurier explore une crypte maudite.',
      visibility: Visibility.PUBLIC,
      isAuthor: true,
    };

    it('should pass the current user id when a user is authenticated', async () => {
      scenariosService.findScenarioDetail.mockResolvedValue(detail);

      await expect(controller.findDetail(scenarioId, user)).resolves.toEqual(
        detail,
      );
      expect(scenariosService.findScenarioDetail).toHaveBeenCalledWith(
        scenarioId,
        'author-uuid',
      );
    });

    it('should pass undefined as user id for an anonymous visitor', async () => {
      scenariosService.findScenarioDetail.mockResolvedValue({
        ...detail,
        isAuthor: false,
      });

      await controller.findDetail(scenarioId, undefined);

      expect(scenariosService.findScenarioDetail).toHaveBeenCalledWith(
        scenarioId,
        undefined,
      );
    });

    it('should propagate the NotFoundException', async () => {
      scenariosService.findScenarioDetail.mockRejectedValue(
        new NotFoundException('Scenario not found'),
      );

      await expect(controller.findDetail(scenarioId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('should pass the scenario id, the author id and the DTO to ScenariosService.updateScenario', async () => {
      scenariosService.updateScenario.mockResolvedValue(undefined);

      await controller.update(scenarioId, user, dto);

      expect(scenariosService.updateScenario).toHaveBeenCalledWith(
        scenarioId,
        'author-uuid',
        dto,
      );
    });

    it('should return nothing', async () => {
      scenariosService.updateScenario.mockResolvedValue(undefined);

      await expect(
        controller.update(scenarioId, user, dto),
      ).resolves.toBeUndefined();
    });

    it('should propagate the NotFoundException', async () => {
      scenariosService.updateScenario.mockRejectedValue(
        new NotFoundException('Scenario not found'),
      );

      await expect(controller.update(scenarioId, user, dto)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should pass the scenario id and the author id to ScenariosService.deleteScenario', async () => {
      scenariosService.deleteScenario.mockResolvedValue(undefined);

      await controller.remove(scenarioId, user);

      expect(scenariosService.deleteScenario).toHaveBeenCalledWith(
        scenarioId,
        'author-uuid',
      );
    });

    it('should return nothing', async () => {
      scenariosService.deleteScenario.mockResolvedValue(undefined);

      await expect(
        controller.remove(scenarioId, user),
      ).resolves.toBeUndefined();
    });

    it('should propagate the NotFoundException', async () => {
      scenariosService.deleteScenario.mockRejectedValue(
        new NotFoundException('Scenario not found'),
      );

      await expect(controller.remove(scenarioId, user)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
