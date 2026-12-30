import type { INestApplication } from '@nestjs/common'
import { Test } from '@nestjs/testing'
import { randomBytes } from 'node:crypto'
import { AppModule } from '../src/app.module'
import { readHttpConfig } from '../src/config/http-config'

const frontend = 'https://salary-demo-web.onrender.com'
const production = { NODE_ENV: 'production', PORT: '10000', FRONTEND_ORIGIN: frontend }

it('keeps local loopback and same-origin defaults and uses the platform port in production', () => {
  expect(readHttpConfig({})).toEqual({ host: '127.0.0.1', port: 3000 })
  expect(readHttpConfig(production)).toMatchObject({ host: '0.0.0.0', port: 10000 })
  expect(() => readHttpConfig({ PORT: '65536' })).toThrow('PORT')
})

it.each([undefined, '*', 'http://demo.example.test', `${frontend}/`, `${frontend}/analytics`,
  `${frontend}?x=y`, `https://user@${new URL(frontend).host}`])('rejects an invalid production origin %s', (origin) => {
  expect(() => readHttpConfig({ ...production, FRONTEND_ORIGIN: origin })).toThrow('FRONTEND_ORIGIN')
})

describe('production CORS over HTTP', () => {
  let app: INestApplication
  let baseUrl: string

  beforeAll(async () => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      DATABASE_URL: 'postgresql://127.0.0.1:1/unused',
      JWT_SECRET: randomBytes(32).toString('hex'),
    })
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile()
    app = module.createNestApplication()
    app.enableCors(readHttpConfig(production).cors)
    await app.listen(0, '127.0.0.1')
    baseUrl = await app.getUrl()
  })

  afterAll(async () => {
    await app?.close()
    jest.restoreAllMocks()
  })

  it('allows the frontend to preflight employee edits with bearer auth and JSON', async () => {
    const response = await fetch(`${baseUrl}/employees/example`, {
      method: 'OPTIONS',
      headers: { Origin: frontend, 'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'authorization, content-type' },
    })
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(frontend)
    expect(response.headers.get('access-control-allow-methods')).toContain('PATCH')
    expect(response.headers.get('access-control-allow-headers')?.toLowerCase()).toBe('authorization,content-type')
    expect(response.headers.has('access-control-allow-credentials')).toBe(false)
  })

  it('omits CORS permission for other origins and preserves authentication for the allowed origin', async () => {
    const denied = await fetch(`${baseUrl}/health`, { headers: { Origin: `${frontend}.example.test` } })
    expect(denied.status).toBe(200)
    expect(denied.headers.has('access-control-allow-origin')).toBe(false)

    const protectedResponse = await fetch(`${baseUrl}/employees`, { headers: { Origin: frontend } })
    expect(protectedResponse.status).toBe(401)
    expect(protectedResponse.headers.get('access-control-allow-origin')).toBe(frontend)
  })
})
