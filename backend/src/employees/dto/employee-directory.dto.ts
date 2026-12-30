import { Transform } from 'class-transformer'
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator'
import { PaginationDto, parseQueryInteger } from '../../common/pagination.dto'
import { EmployeeStatus } from '../../generated/prisma/enums'
import { SALARY_CURRENCIES, type SalaryCurrency } from '../../salary/salary-values'
import { MAX_MASTER_DATA_ID, trimString } from './employee-profile.dto'

const SORT_FIELDS = ['employeeCode', 'firstName', 'lastName', 'email', 'status', 'createdAt'] as const
const SORT_DIRECTIONS = ['asc', 'desc'] as const
export class EmployeeDirectoryDto extends PaginationDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(100)
  @Matches(/^\P{Cc}*$/u)
  search?: string

  @IsOptional()
  @Transform(parseQueryInteger)
  @IsInt()
  @Min(1)
  @Max(MAX_MASTER_DATA_ID)
  departmentId?: number

  @IsOptional()
  @Transform(parseQueryInteger)
  @IsInt()
  @Min(1)
  @Max(MAX_MASTER_DATA_ID)
  countryId?: number

  @IsOptional()
  @IsEnum(EmployeeStatus)
  status?: EmployeeStatus

  @IsOptional()
  @IsIn(SALARY_CURRENCIES)
  salaryCurrency?: SalaryCurrency

  @IsOptional()
  @IsString()
  minSalary?: string

  @IsOptional()
  @IsString()
  maxSalary?: string

  @IsIn(SORT_FIELDS)
  sortBy: typeof SORT_FIELDS[number] = 'employeeCode'

  @IsIn(SORT_DIRECTIONS)
  sortOrder: typeof SORT_DIRECTIONS[number] = 'asc'
}

export class EmployeeStatusDto {
  @IsEnum(EmployeeStatus)
  status!: EmployeeStatus
}
