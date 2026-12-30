import { IsIn, IsString } from 'class-validator'
import { SALARY_CURRENCIES, type SalaryCurrency } from './salary-values'

export class AppendSalaryDto {
  @IsString()
  amount!: string

  @IsIn(SALARY_CURRENCIES)
  currencyCode!: SalaryCurrency

  @IsString()
  effectiveFrom!: string
}
