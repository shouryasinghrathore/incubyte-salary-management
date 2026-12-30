import { Transform } from 'class-transformer'
import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator'
import { parseQueryInteger } from '../common/pagination.dto'
import { MAX_MASTER_DATA_ID } from '../employees/dto/employee-profile.dto'
import { SALARY_CURRENCIES, type SalaryCurrency } from '../salary/salary-values'

function parseQueryBoolean({ value }: { value: unknown }) {
  if (value === 'true') return true
  if (value === 'false') return false
  return value
}

export class AnalyticsQueryDto {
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
  @IsIn(SALARY_CURRENCIES)
  currencyCode?: SalaryCurrency

  @Transform(parseQueryBoolean)
  @IsBoolean()
  includeInactive = false
}
