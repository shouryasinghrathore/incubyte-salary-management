import { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { AppModule } from '../src/app.module'

describe('GET /health', () => {
  let app: INestApplication | undefined

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile()

    app = module.createNestApplication()
    await app.listen(0, '127.0.0.1')
  })

  afterAll(async () => {
    await app?.close()
  })

  it('returns a JSON liveness response', async () => {
    if (!app) throw new Error('Test application did not start')

    const response = await fetch(new URL('/health', await app.getUrl()))

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toMatch(/^application\/json\b/)
    expect(await response.json()).toEqual({ status: 'ok' })
  })
})
