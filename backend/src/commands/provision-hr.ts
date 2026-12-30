import 'reflect-metadata'
import { isEmail, length } from 'class-validator'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { AuthUsersRepository } from '../auth/auth-users.repository'
import { hashPassword, MAX_PASSWORD_LENGTH, MIN_PROVISIONED_PASSWORD_LENGTH } from '../auth/password'
import { normalizeEmail } from '../common/normalize-email'
import { loadLocalEnv } from '../config/local-env'
import { PrismaService } from '../database/prisma.service'
import { Prisma } from '../generated/prisma/client'

async function provision() {
  const { values } = parseArgs({
    options: { email: { type: 'string' }, name: { type: 'string' } },
    strict: true,
  })
  const name = values.name?.trim() ?? ''
  const email = normalizeEmail(values.email ?? '')
  if (!length(name, 1, 100) || !isEmail(email) || email.length > 254) {
    console.error('Provide a valid --email and --name (1 to 100 characters).')
    process.exitCode = 1
    return
  }

  if (process.stdin.isTTY) {
    console.error('Pass the password via standard input from a hidden prompt.')
    process.exitCode = 1
    return
  }

  const password = readFileSync(0, 'utf8').replace(/\r?\n$/, '')
  if (/\r|\n|\0/.test(password) || !length(password, MIN_PROVISIONED_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH)) {
    console.error(`Provide one password line with ${MIN_PROVISIONED_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters.`)
    process.exitCode = 1
    return
  }

  loadLocalEnv()
  const prisma = new PrismaService()
  try {
    const users = new AuthUsersRepository(prisma)
    await users.createHrManager({ email, name, passwordHash: await hashPassword(password) })
    console.info('HR manager provisioned.')
  } finally {
    await prisma.$disconnect()
  }
}

void provision().catch((error: unknown) => {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    console.error('An account already exists for that email.')
  } else {
    console.error('HR provisioning failed. Check the command arguments and database configuration.')
  }
  process.exitCode = 1
})
