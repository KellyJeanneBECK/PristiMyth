import { Type } from 'class-transformer';
import {
  IsString,
  MaxLength,
  IsEnum,
  Matches,
  IsOptional,
  IsArray,
  ArrayMaxSize,
  ArrayUnique,
  ValidateNested,
} from 'class-validator';
import { Visibility } from '../../generated/prisma/enums';
import { NOT_BLANK_PATTERN, SCENARIO_LIMITS } from '../scenario.constants';
import { QuestionDto } from './question.dto';

export class SaveScenarioDto {
  @IsString()
  @Matches(NOT_BLANK_PATTERN, { message: '$property musty not be blank' })
  @MaxLength(SCENARIO_LIMITS.TITLE_MAX_LENGTH)
  title: string;

  @IsString()
  @Matches(NOT_BLANK_PATTERN, { message: '$property musty not be blank' })
  @MaxLength(SCENARIO_LIMITS.SYNOPSIS_MAX_LENGTH)
  synopsis: string;

  @IsString()
  @Matches(NOT_BLANK_PATTERN, { message: '$property must not be blank' })
  @MaxLength(SCENARIO_LIMITS.MAIN_PROMPT_MAX_LENGTH)
  mainPrompt: string;

  @IsEnum(Visibility)
  visibility: Visibility;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(SCENARIO_LIMITS.QUESTIONS_MAX_COUNT)
  @ArrayUnique((question: QuestionDto) => question.variableName, {
    message: 'each question in $property must have a unique variableName',
  })
  @ValidateNested({ each: true })
  @Type(() => QuestionDto)
  questions?: QuestionDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(SCENARIO_LIMITS.CONTEXTS_MAX_COUNT)
  @IsString({ each: true })
  @Matches(NOT_BLANK_PATTERN, {
    each: true,
    message: 'each value in $property must not be blank',
  })
  @MaxLength(SCENARIO_LIMITS.CONTEXT_MAX_LENGTH, { each: true })
  contexts?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(SCENARIO_LIMITS.TAGS_MAX_COUNT)
  @ArrayUnique(
    (tag: unknown) =>
      typeof tag === 'string' ? tag.trim().toLocaleLowerCase() : tag,
    { message: 'all values in $property must be unique (case-insensitive)' },
  )
  @IsString({ each: true })
  @Matches(NOT_BLANK_PATTERN, {
    each: true,
    message: 'each value in $property must not be blank',
  })
  @MaxLength(SCENARIO_LIMITS.TAG_MAX_LENGTH, { each: true })
  tags?: string[];
}
