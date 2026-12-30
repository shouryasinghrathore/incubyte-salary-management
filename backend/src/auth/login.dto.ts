import { Transform } from 'class-transformer'
import { IsEmail, IsString, Length, MaxLength } from 'class-validator'
import { normalizeEmail } from '../common/normalize-email'
import { MAX_PASSWORD_LENGTH } from './password'

export class LoginDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? normalizeEmail(value) : value)
  @IsEmail()
  @MaxLength(254)
  email!: string

  @IsString()
  @Length(1, MAX_PASSWORD_LENGTH)
  password!: string
}
