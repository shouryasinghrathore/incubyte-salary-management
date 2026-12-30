import { Transform } from 'class-transformer'
import { IsEnum, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator'
import { parseQueryInteger } from '../common/pagination.dto'
import { MAX_MASTER_DATA_ID } from '../employees/dto/employee-profile.dto'
import { EmployeeStatus } from '../generated/prisma/enums'
import { SALARY_CURRENCIES, type SalaryCurrency } from '../salary/salary-values'

export class CsvExportQueryDto {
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
  currencyCode?: SalaryCurrency
}
