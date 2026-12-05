import { Test, TestingModule } from '@nestjs/testing';
import { ScenariosController } from './scenarios.controller';
import { ScenariosService } from './scenarios.service';
import { Visibility } from '../generated/prisma/enums';
import { SaveScenarioDto } from './dto/save-scenario.dto';
import type { PublicUser } from '../auth/types/public-user.type';
import { BadRequestException } from '@nestjs/common';

describe('ScenariosController', () => {
  let controller: ScenariosController;

  const scenariosService = {
    createScenario: jest.fn(),
  };

  const user: PublicUser = {
    id: 'author-uuid',
    pseudo: 'pseudoriginal',
    email: 'pseudoriginal@example.com',
    role: 'USER',
    createdAt: new Date(),
  };

  const dto: SaveScenarioDto = {
    title: 'La crypte oubliée',
    synopsis: 'Un aventurier explore une crypte maudite.',
    mainPrompt: '{{nom_personnage}} entre dans la crypte.',
    visibility: Visibility.PRIVATE,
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

  describe('createScenario', () => {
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
});
