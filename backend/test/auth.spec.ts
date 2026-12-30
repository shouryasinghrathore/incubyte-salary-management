import { Controller, Get, INestApplication } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Test } from '@nestjs/testing'
import { argon2id, hash } from 'argon2'
import { randomBytes } from 'node:crypto'
import { AppModule } from '../src/app.module'
import { AuthUsersRepository } from '../src/auth/auth-users.repository'

@Controller('test-protected')
class ProtectedController {
  @Get()
  get() {
    return { allowed: true }
  }
}

const email = 'manager@example.test'
const password = randomBytes(24).toString('hex')
const userId = '0a83121e-1bf3-4c5c-b27e-276507cf2da8'
const jwtSecret = randomBytes(32).toString('hex')
const claims = { sub: userId, role: 'HR_MANAGER', tokenUse: 'access' }
const jwt = new JwtService({
  secret: Buffer.from(jwtSecret, 'hex'),
  signOptions: { algorithm: 'HS256', issuer: 'salary-management', audience: 'salary-management-api' },
})
const findByEmail = jest.fn()

async function startApp() {
  const module = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [ProtectedController],
  })
    .overrideProvider(AuthUsersRepository)
    .useValue({ findByEmail })
    .compile()
  const app = module.createNestApplication()
  await app.listen(0, '127.0.0.1')
  return app
}

async function request(app: INestApplication, path: string, options?: RequestInit) {
  return fetch(new URL(path, await app.getUrl()), options)
}

function login(app: INestApplication, body: object) {
  return request(app, '/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

function bearer(token: string) {
  return { headers: { authorization: `Bearer ${token}` } }
}

let app: INestApplication
let passwordHash: string

beforeAll(async () => {
  jest.replaceProperty(process, 'env', {
    ...process.env,
    DATABASE_URL: 'postgresql://127.0.0.1:1/unused',
    JWT_SECRET: jwtSecret,
    JWT_ACCESS_TTL_SECONDS: '600',
  })
  passwordHash = await hash(password, { type: argon2id, memoryCost: 19 * 1024, timeCost: 2, parallelism: 1 })
  findByEmail.mockImplementation(async (candidate: string) =>
    candidate === email ? { id: userId, role: 'HR_MANAGER', passwordHash } : null,
  )
  app = await startApp()
})

afterAll(async () => {
  await app?.close()
  jest.restoreAllMocks()
})

it('logs in with a normalized email and issues a short-lived token that opens protected routes', async () => {
  const response = await login(app, { email: '  Manager@Example.Test ', password })

  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('no-store')
  const body = await response.json() as { accessToken: string; expiresIn: number; tokenType: string }
  expect(body).toEqual({ accessToken: expect.any(String), expiresIn: 600, tokenType: 'Bearer' })
  const payload = await jwt.verifyAsync<{ iat: number; exp: number }>(body.accessToken, {
    algorithms: ['HS256'], issuer: 'salary-management', audience: 'salary-management-api',
  })
  expect(payload).toMatchObject(claims)
  expect(payload.exp - payload.iat).toBe(600)
  expect(payload).not.toHaveProperty('passwordHash')
  expect(findByEmail).toHaveBeenCalledWith(email)
  expect((await request(app, '/test-protected', bearer(body.accessToken))).status).toBe(200)
})

it('prevents HTTP storage of protected responses for both authorized and denied callers', async () => {
  const token = await jwt.signAsync(claims, { expiresIn: 600 })
  const allowed = await request(app, '/test-protected', bearer(token))
  const denied = await request(app, '/test-protected')

  expect(allowed.status).toBe(200)
  expect(denied.status).toBe(401)
  expect(allowed.headers.get('cache-control')).toBe('no-store')
  expect(denied.headers.get('cache-control')).toBe('no-store')
})

it('returns the same generic response for unknown email and wrong password', async () => {
  const unknown = await login(app, { email: 'unknown@example.test', password })
  const wrong = await login(app, { email, password: 'wrong-password' })

  expect(unknown.status).toBe(401)
  expect(wrong.status).toBe(401)
  const error = await wrong.json()
  expect(error).toEqual(expect.objectContaining({ message: 'Invalid email or password', statusCode: 401 }))
  expect(await unknown.json()).toEqual(error)
  expect(JSON.stringify(error)).not.toContain(passwordHash)
})

it.each([
  { email: 'invalid-email', password },
  { email, password, role: 'HR_MANAGER' },
])('rejects invalid login payload %# before looking up credentials', async (body) => {
  findByEmail.mockClear()
  const response = await login(app, body)

  expect(response.status).toBe(400)
  expect(await response.text()).not.toContain(password)
  expect(findByEmail).not.toHaveBeenCalled()
})

it('does not echo malformed JSON containing credentials', async () => {
  const submittedPassword = 'XYZZY'
  const response = await request(app, '/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: `{"password":${submittedPassword}}`,
  })

  expect(response.status).toBe(400)
  expect(await response.text()).not.toContain(submittedPassword)
})

it('keeps the explicit health route public and denies unmarked routes without credentials', async () => {
  expect((await request(app, '/health')).status).toBe(200)
  expect((await request(app, '/test-protected')).status).toBe(401)
})

it.each([
  ['malformed', async (): Promise<string> => 'not-a-token'],
  ['expired', () => jwt.signAsync(claims, { expiresIn: -60 })],
  ['without expiration', () => jwt.signAsync(claims)],
  ['wrong signature', () => jwt.signAsync(claims, { expiresIn: 600, secret: Buffer.alloc(32, 3) })],
  ['wrong algorithm', () => jwt.signAsync(claims, { expiresIn: 600, algorithm: 'HS384' })],
  ['wrong audience', () => jwt.signAsync(claims, { expiresIn: 600, audience: 'other-api' })],
  ['wrong issuer', () => jwt.signAsync(claims, { expiresIn: 600, issuer: 'other-issuer' })],
  ['wrong token purpose', () => jwt.signAsync({ ...claims, tokenUse: 'other' }, { expiresIn: 600 })],
] as const)('rejects a %s token', async (_label, makeToken) => {
  const response = await request(app, '/test-protected', bearer(await makeToken()))

  expect(response.status).toBe(401)
})

it('denies a correctly signed token without the HR_MANAGER role', async () => {
  const token = await jwt.signAsync({ ...claims, role: 'EMPLOYEE' }, { expiresIn: 600 })

  expect((await request(app, '/test-protected', bearer(token))).status).toBe(403)
})

it('rate limits repeated login attempts without throttling health', async () => {
  const freshApp = await startApp()
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await login(freshApp, { email, password: 'wrong-password' })
      expect(response.status).toBe(401)
      await response.text()
    }

    findByEmail.mockClear()
    const blocked = await request(freshApp, '/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.1' },
      body: JSON.stringify({ email, password }),
    })
    expect(blocked.status).toBe(429)
    expect(blocked.headers.has('retry-after')).toBe(true)
    expect(findByEmail).not.toHaveBeenCalled()
    expect((await request(freshApp, '/health')).status).toBe(200)
  } finally {
    await freshApp.close()
  }
})
