import { applyDecorators } from '@nestjs/common'
import { Transform } from 'class-transformer'
import { IsEmail, IsInt, IsString, Length, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator'
import { normalizeEmail } from '../../common/normalize-email'

export const MAX_MASTER_DATA_ID = 2_147_483_647

export function trimString({ value }: { value: unknown }) {
  return typeof value === 'string' ? value.trim() : value
}

function EmployeeText(max: number) {
  return applyDecorators(Transform(trimString), IsString(), Length(1, max), Matches(/^\P{Cc}+$/u))
}

function EmployeeEmail() {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) => typeof value === 'string' ? normalizeEmail(value) : value),
    IsEmail(),
    MaxLength(254),
  )
}

function MasterDataId() {
  return applyDecorators(IsInt(), Min(1), Max(MAX_MASTER_DATA_ID))
}

function Omissible() {
  // Explicit nulls must still reach the field validators.
  return ValidateIf((_object, value: unknown) => value !== undefined)
}

export class EmployeeIdentityDto {
  @EmployeeText(64)
  employeeCode!: string

  @EmployeeText(100)
  firstName!: string

  @EmployeeText(100)
  lastName!: string

  @EmployeeEmail()
  email!: string
}

export class CreateEmployeeDto extends EmployeeIdentityDto {
  @MasterDataId()
  departmentId!: number

  @MasterDataId()
  countryId!: number
}

export class UpdateEmployeeDto {
  @Omissible()
  @EmployeeText(64)
  employeeCode?: string

  @Omissible()
  @EmployeeText(100)
  firstName?: string

  @Omissible()
  @EmployeeText(100)
  lastName?: string

  @Omissible()
  @EmployeeEmail()
  email?: string

  @Omissible()
  @MasterDataId()
  departmentId?: number

  @Omissible()
  @MasterDataId()
  countryId?: number
}
