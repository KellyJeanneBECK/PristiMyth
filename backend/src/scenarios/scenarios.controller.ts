import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ScenariosService } from './scenarios.service';
import { minutes, Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorator/current-user.decorator';
import type { PublicUser } from '../auth/types/public-user.type';
import { SaveScenarioDto } from './dto/save-scenario.dto';
import { Public } from '../auth/decorator/public.decorator';
import type { ScenarioCard } from './types/scenario-card.type';
import type { MyScenarioCard } from './types/my-scenario-card.type';
import type { ScenarioEditor } from './types/scenario-editor.type';
import { ScenarioDetail } from './types/scenario-detail.type';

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

  @Public()
  @Get()
  findPublic(): Promise<ScenarioCard[]> {
    return this.scenarioService.findPublicScenarios();
  }

  @Get('me')
  findMine(@CurrentUser() user: PublicUser): Promise<MyScenarioCard[]> {
    return this.scenarioService.findMyScenarios(user.id);
  }

  @Get('me/:id')
  findMineForEditor(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: PublicUser,
  ): Promise<ScenarioEditor> {
    return this.scenarioService.findMyScenarioForEditor(id, user.id);
  }

  @Public()
  @Get(':id')
  findDetail(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: PublicUser,
  ): Promise<ScenarioDetail> {
    return this.scenarioService.findScenarioDetail(id, user?.id);
  }

  @Put(':id')
  @HttpCode(204)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: PublicUser,
    @Body() dto: SaveScenarioDto,
  ): Promise<void> {
    return this.scenarioService.updateScenario(id, user.id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: PublicUser,
  ): Promise<void> {
    return this.scenarioService.deleteScenario(id, user.id);
  }
}
