import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { QuestionType } from '../../generated/prisma/enums';
import {
  NOT_BLANK_PATTERN,
  SCENARIO_LIMITS,
  VARIABLE_NAME_PATTERN,
} from '../scenario.constants';

export class QuestionDto {
  @IsEnum(QuestionType)
  type: QuestionType;

  @IsString()
  @Matches(NOT_BLANK_PATTERN, { message: '$property must not be blank' })
  @MaxLength(SCENARIO_LIMITS.QUESTION_LABEL_MAX_LENGTH)
  label: string;

  @IsString()
  @MaxLength(SCENARIO_LIMITS.VARIABLE_NAME_MAX_LENGTH)
  @Matches(VARIABLE_NAME_PATTERN, {
    message:
      '$property must start with a lowercase letter and contain only lowercase letters, digits and underscores',
  })
  variableName: string;

  @ValidateIf(
    (question: QuestionDto) => question.type !== QuestionType.FREE_TEXT,
  )
  @IsArray()
  @ArrayMinSize(SCENARIO_LIMITS.OPTIONS_MIN_COUNT)
  @ArrayMaxSize(SCENARIO_LIMITS.OPTIONS_MAX_COUNT)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(NOT_BLANK_PATTERN, {
    each: true,
    message: 'each value in $property must not be blank',
  })
  @MaxLength(SCENARIO_LIMITS.OPTION_LABEL_MAX_LENGTH, { each: true })
  options?: string[];
}
