import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { SaveScenarioDto } from './dto/save-scenario.dto';
import { QuestionDto } from './dto/question.dto';
import { QuestionType } from '../generated/prisma/enums';
import { Prisma } from '../generated/prisma/client';

@Injectable()
export class ScenariosService {
  constructor(private readonly prisma: PrismaService) {}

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
