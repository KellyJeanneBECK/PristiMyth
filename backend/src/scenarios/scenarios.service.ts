import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { SaveScenarioDto } from './dto/save-scenario.dto';
import { QuestionDto } from './dto/question.dto';
import {
  QuestionType,
  ScenarioStatus,
  Visibility,
} from '../generated/prisma/enums';
import { Prisma } from '../generated/prisma/client';
import type { ScenarioCard } from './types/scenario-card.type';
import {
  myScenarioCardSelect,
  scenarioCardSelect,
  scenarioDetailSelect,
  scenarioEditorSelect,
} from './selects/scenario.selects';
import {
  toMyScenarioCard,
  toScenarioCard,
  toScenarioDetail,
  toScenarioEditor,
} from './mappers/scenario.mappers';
import { CATALOG_MAX_RESULTS } from './scenario.constants';
import type { MyScenarioCard } from './types/my-scenario-card.type';
import type { ScenarioEditor } from './types/scenario-editor.type';
import type { ScenarioDetail } from './types/scenario-detail.type';

const notDeleted = {
  status: ScenarioStatus.PUBLISHED,
} satisfies Prisma.ScenarioWhereInput;

@Injectable()
export class ScenariosService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------------------
  // POST
  // ---------------------------------------------------------------------------

  private normalizeTags(tags: string[]): string[] {
    return [...new Set(tags.map((tag) => tag.trim().toLowerCase()))];
  }

  async createScenario(
    authorId: string,
    dto: SaveScenarioDto,
  ): Promise<{ id: string }> {
    const questions = dto.questions ?? [];
    this.assertQuestionsAreConsistent(questions);

    const scenario = await this.prisma.scenario.create({
      data: {
        title: dto.title,
        synopsis: dto.synopsis,
        mainPrompt: dto.mainPrompt,
        visibility: dto.visibility,
        author: { connect: { id: authorId } },
        questions: { create: this.buildQuestionsCreate(questions) },
        contexts: { create: this.buildContextsCreate(dto.contexts ?? []) },
        scenarioTags: { create: this.buildScenarioTagsCreate(dto.tags ?? []) },
      },
      select: { id: true },
    });
    return scenario;
  }

  // ---------------------------------------------------------------------------
  // GET
  // ---------------------------------------------------------------------------

  async findPublicScenarios(): Promise<ScenarioCard[]> {
    const rows = await this.prisma.scenario.findMany({
      where: { visibility: Visibility.PUBLIC, ...notDeleted },
      select: scenarioCardSelect,
      orderBy: { createdAt: 'desc' },
      take: CATALOG_MAX_RESULTS,
    });

    return rows.map((row) => toScenarioCard(row));
  }

  async findMyScenarios(authorId: string): Promise<MyScenarioCard[]> {
    const rows = await this.prisma.scenario.findMany({
      where: { authorId, ...notDeleted },
      select: myScenarioCardSelect,
      orderBy: { updatedAt: 'desc' },
    });

    return rows.map((row) => toMyScenarioCard(row));
  }

  async findMyScenarioForEditor(
    id: string,
    authorId: string,
  ): Promise<ScenarioEditor> {
    const row = await this.prisma.scenario.findFirst({
      where: { id, authorId, ...notDeleted },
      select: scenarioEditorSelect,
    });

    if (!row) {
      throw new NotFoundException('Scenario not found');
    }

    return toScenarioEditor(row);
  }

  async findScenarioDetail(
    id: string,
    currentUserId?: string,
  ): Promise<ScenarioDetail> {
    const visibleTo: Prisma.ScenarioWhereInput[] = currentUserId
      ? [{ visibility: Visibility.PUBLIC }, { authorId: currentUserId }]
      : [{ visibility: Visibility.PUBLIC }];

    const row = await this.prisma.scenario.findFirst({
      where: {
        id,
        ...notDeleted,
        OR: visibleTo,
      },
      select: scenarioDetailSelect,
    });

    if (!row) {
      throw new NotFoundException('Scenario not found');
    }

    return toScenarioDetail(row, currentUserId);
  }

  // ---------------------------------------------------------------------------
  // PUT
  // ---------------------------------------------------------------------------

  async updateScenario(
    id: string,
    authorId: string,
    dto: SaveScenarioDto,
  ): Promise<void> {
    const questions = dto.questions ?? [];
    this.assertQuestionsAreConsistent(questions);
    await this.assertCanEdit(id, authorId);

    await this.prisma.$transaction([
      this.prisma.question.deleteMany({ where: { scenarioId: id } }),
      this.prisma.authorContext.deleteMany({ where: { scenarioId: id } }),
      this.prisma.scenarioTag.deleteMany({ where: { scenarioId: id } }),

      this.prisma.scenario.update({
        where: { id },
        data: {
          title: dto.title,
          synopsis: dto.synopsis,
          mainPrompt: dto.mainPrompt,
          visibility: dto.visibility,
          questions: { create: this.buildQuestionsCreate(questions) },
          contexts: { create: this.buildContextsCreate(dto.contexts ?? []) },
          scenarioTags: {
            create: this.buildScenarioTagsCreate(dto.tags ?? []),
          },
        },
        select: { id: true },
      }),
    ]);
  }

  // ---------------------------------------------------------------------------
  // DELETE
  // ---------------------------------------------------------------------------

  async deleteScenario(id: string, authorId: string): Promise<void> {
    await this.assertCanEdit(id, authorId);
    await this.softDelete(id);
  }

  // ---------------------------------------------------------------------------
  // Private methods
  // ---------------------------------------------------------------------------

  private async softDelete(id: string): Promise<void> {
    await this.prisma.scenario.update({
      where: { id },
      data: { status: ScenarioStatus.DELETED },
      select: { id: true },
    });
  }

  /** A FREE_TEXT question cannot have options */
  private assertQuestionsAreConsistent(questions: QuestionDto[]): void {
    for (const question of questions) {
      const hasOptions = (question.options?.length ?? 0) > 0;

      if (question.type === QuestionType.FREE_TEXT && hasOptions) {
        throw new BadRequestException(
          `Question "${question.variableName}" is a free text question and cannot have options`,
        );
      }
    }
  }

  private async assertCanEdit(id: string, authorId: string): Promise<void> {
    const scenario = await this.prisma.scenario.findFirst({
      where: { id, authorId, ...notDeleted },
      select: { id: true },
    });

    if (!scenario) {
      throw new NotFoundException('Scenario not found');
    }
  }

  private buildQuestionsCreate(
    questions: QuestionDto[],
  ): Prisma.QuestionCreateWithoutScenarioInput[] {
    return questions.map((question, index) => ({
      type: question.type,
      label: question.label,
      variableName: question.variableName,
      position: index,
      questionOptions:
        question.type === QuestionType.FREE_TEXT
          ? undefined
          : {
              create: (question.options ?? []).map((label, optionIndex) => ({
                label,
                position: optionIndex,
              })),
            },
    }));
  }

  private buildContextsCreate(
    contexts: string[],
  ): Prisma.AuthorContextCreateWithoutScenarioInput[] {
    return contexts.map((content, index) => ({ content, position: index }));
  }

  /** Read each tag, or create if tag doesn't exist */
  private buildScenarioTagsCreate(
    tags: string[],
  ): Prisma.ScenarioTagCreateWithoutScenarioInput[] {
    return this.normalizeTags(tags).map((name) => ({
      tag: {
        connectOrCreate: {
          where: { name },
          create: { name },
        },
      },
    }));
  }
}
