import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { randomBytes } from 'node:crypto'
import { AppModule } from '../src/app.module'

describe('GET /health', () => {
  let app: INestApplication | undefined

  beforeAll(async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      DATABASE_URL: 'postgresql://127.0.0.1:1/unused',
      JWT_SECRET: randomBytes(32).toString('hex'),
      JWT_ACCESS_TTL_SECONDS: '900',
    })
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = module.createNestApplication()
    await app.listen(0, '127.0.0.1')
  })

  afterAll(async () => {
    await app?.close()
    jest.restoreAllMocks()
  })

  it('returns a JSON liveness response', async () => {
    if (!app) throw new Error('Test application did not start')

    const response = await fetch(new URL('/health', await app.getUrl()))

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toMatch(/^application\/json\b/)
    expect(await response.json()).toEqual({ status: 'ok' })
  })
})
