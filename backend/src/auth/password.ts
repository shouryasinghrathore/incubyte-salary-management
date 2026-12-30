import { argon2id, hash } from 'argon2'

export const MAX_PASSWORD_LENGTH = 128
export const MIN_PROVISIONED_PASSWORD_LENGTH = 15

export function hashPassword(password: string | Buffer) {
  return hash(password, {
    type: argon2id,
    memoryCost: 19 * 1024,
    timeCost: 2,
    parallelism: 1,
  })
}
