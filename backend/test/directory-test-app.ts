import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import { randomBytes } from 'node:crypto'
import { AppModule } from '../src/app.module'
import { PrismaService } from '../src/database/prisma.service'

export const testHrUserId = '1688325a-2a85-4c8b-bf6d-6699b1d2aa01'

export async function startDirectoryTestApp(databaseUrl: string, prisma?: object) {
  const key = randomBytes(32).toString('hex')
  jest.replaceProperty(process, 'env', {
    ...process.env,
    DATABASE_URL: databaseUrl,
    JWT_SECRET: key,
    JWT_ACCESS_TTL_SECONDS: '600',
  })

  const builder = Test.createTestingModule({ imports: [AppModule] })
  if (prisma) builder.overrideProvider(PrismaService).useValue(prisma)
  const module = await builder.compile()
  const app = module.createNestApplication()
  await app.listen(0, '127.0.0.1')

  const jwt = new JwtService({
    secret: Buffer.from(key, 'hex'),
    signOptions: { algorithm: 'HS256', issuer: 'salary-management', audience: 'salary-management-api', expiresIn: 600 },
  })
  const sign = (role: string, userId = testHrUserId) => jwt.sign({
    sub: userId, role, tokenUse: 'access',
  })
  const hrToken = sign('HR_MANAGER')
  const baseUrl = await app.getUrl()

  return {
    app,
    hrToken,
    sign,
    otherToken: sign('EMPLOYEE'),
    request(path: string, { token = hrToken, method = 'GET', body }: {
      token?: string
      method?: string
      body?: unknown
    } = {}) {
      const headers = new Headers()
      if (token) headers.set('authorization', `Bearer ${token}`)
      if (body !== undefined) headers.set('content-type', 'application/json')
      return fetch(new URL(path, baseUrl), { method, headers, body: JSON.stringify(body) })
    },
  }
}
