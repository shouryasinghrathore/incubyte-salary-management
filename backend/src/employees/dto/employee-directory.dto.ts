import { Transform } from 'class-transformer'
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator'
import { EmployeeStatus } from '../../generated/prisma/enums'
import { MAX_MASTER_DATA_ID, trimString } from './employee-profile.dto'

const SORT_FIELDS = ['employeeCode', 'firstName', 'lastName', 'email', 'status', 'createdAt'] as const
const SORT_DIRECTIONS = ['asc', 'desc'] as const
const MAX_PAGE_SIZE = 100
const MAX_PAGE = Math.floor(MAX_MASTER_DATA_ID / MAX_PAGE_SIZE)

function parseQueryInteger({ value }: { value: unknown }) {
  return typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
}

export class EmployeeDirectoryDto {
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

  @Transform(parseQueryInteger)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE)
  page = 1

  @Transform(parseQueryInteger)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize = 25

  @IsIn(SORT_FIELDS)
  sortBy: typeof SORT_FIELDS[number] = 'employeeCode'

  @IsIn(SORT_DIRECTIONS)
  sortOrder: typeof SORT_DIRECTIONS[number] = 'asc'
}

export class EmployeeStatusDto {
  @IsEnum(EmployeeStatus)
  status!: EmployeeStatus
}
