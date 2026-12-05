import { Body, Controller, Post } from '@nestjs/common';
import { ScenariosService } from './scenarios.service';
import { minutes, Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import type { PublicUser } from '../auth/types/public-user.type';
import { SaveScenarioDto } from './dto/save-scenario.dto';

@Controller('scenarios')
export class ScenariosController {
  constructor(private readonly scenarioService: ScenariosService) {}

  @Throttle({ default: { limit: 20, ttl: minutes(60) } })
  @Post()
  create(
    @CurrentUser() user: PublicUser,
    @Body() dto: SaveScenarioDto,
  ): Promise<{ id: string }> {
    return this.scenarioService.createScenario(user.id, dto);
  }
}
