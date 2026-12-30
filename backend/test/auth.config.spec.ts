import { randomBytes } from 'node:crypto'
import { jwtOptions } from '../src/auth/auth.config'

beforeEach(() => {
  const env: NodeJS.ProcessEnv = { ...process.env, JWT_SECRET: randomBytes(32).toString('hex') }
  delete env.JWT_ACCESS_TTL_SECONDS
  jest.replaceProperty(process, 'env', env)
})

afterEach(() => {
  jest.restoreAllMocks()
})

it('requires a configured signing key', () => {
  delete process.env.JWT_SECRET
  expect(jwtOptions).toThrow('JWT_SECRET')
})

it('rejects an invalid signing key without reflecting it', () => {
  process.env.JWT_SECRET = 'invalid-test-key'
  expect(jwtOptions).toThrow('JWT_SECRET must contain 64 hex characters')
  expect(jwtOptions).not.toThrow('invalid-test-key')
})

it.each(['59', '901', '1e2', '600.5'])('rejects an invalid token lifetime of %s', (ttl) => {
  process.env.JWT_ACCESS_TTL_SECONDS = ttl
  expect(jwtOptions).toThrow('JWT_ACCESS_TTL_SECONDS')
})

it('uses a fifteen-minute lifetime by default', () => {
  expect(jwtOptions().signOptions?.expiresIn).toBe(900)
})
