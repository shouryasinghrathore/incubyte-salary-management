import { startDirectoryTestApp } from './directory-test-app'

const header = 'employeeCode,firstName,lastName,email,department,countryCode,amount,currencyCode,effectiveFrom'
const row = 'CSV-01,Ada,Lovelace,ada@example.test,Engineering,US,12.01,USD,2024-02-29'
const preview = '/csv/import/preview'
const prisma = { $queryRaw: jest.fn(), $transaction: jest.fn() }
let api: Awaited<ReturnType<typeof startDirectoryTestApp>>
let baseUrl: string

beforeAll(async () => {
  api = await startDirectoryTestApp('postgresql://127.0.0.1:1/unused', prisma)
  baseUrl = await api.app.getUrl()
})

afterAll(async () => {
  await api?.app.close()
  jest.restoreAllMocks()
})

function upload(body: BodyInit, path = preview, token = api.hrToken, contentType = 'text/csv') {
  return fetch(new URL(path, baseUrl), {
    method: 'POST', body, headers: { authorization: token ? `Bearer ${token}` : '', 'content-type': contentType },
  })
}

it.each([preview, '/csv/import/commit'])('protects POST %s', async (path) => {
  expect((await upload(header, path, '')).status).toBe(401)
  expect((await upload(header, path, api.otherToken)).status).toBe(403)
})

it('protects export and rejects invalid export filters before querying', async () => {
  expect((await api.request('/csv/export', { token: '' })).status).toBe(401)
  expect((await api.request('/csv/export', { token: api.otherToken })).status).toBe(403)
  expect((await api.request('/csv/export?currencyCode=CAD')).status).toBe(400)
  expect((await api.request('/csv/export?departmentId=1&departmentId=2')).status).toBe(400)
  expect(prisma.$queryRaw).not.toHaveBeenCalled()
})

it('rejects non-CSV uploads before validation', async () => {
  expect((await upload(header, preview, api.hrToken, 'text/plain')).status).toBe(415)
})

it.each([
  ['wrong,header', 1],
  [header, 2],
  [`${header}\n${row}\n"unclosed`, 3],
])('returns sanitized row errors for malformed CSV %#', async (csv, rowNumber) => {
  const response = await upload(csv)
  expect(response.status).toBe(400)
  expect(await response.json()).toMatchObject({ errors: [{ row: rowNumber, field: 'csv' }] })
})

it('rejects invalid UTF-8', async () => {
  const response = await upload(Uint8Array.of(0xff, 0xff))
  expect(response.status).toBe(400)
  expect(await response.json()).toMatchObject({ errors: [{ row: 1, field: 'csv' }] })
})

it('rejects both oversized declared and chunked uploads', async () => {
  const bytes = new Uint8Array(10_000_001).fill(65)
  expect((await upload(bytes)).status).toBe(413)

  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.subarray(0, 6 * 1024 * 1024))
      controller.enqueue(bytes.subarray(6 * 1024 * 1024))
      controller.close()
    },
  })
  const options: RequestInit & { duplex: 'half' } = {
    method: 'POST', duplex: 'half', body: stream,
    headers: { authorization: `Bearer ${api.hrToken}`, 'content-type': 'text/csv' },
  }
  expect((await fetch(new URL(preview, baseUrl), options)).status).toBe(413)
})

it('rejects files with more than 10,000 data records', async () => {
  expect((await upload(`${header}\n${`${row}\n`.repeat(10_001)}`)).status).toBe(413)
  expect(prisma.$transaction).not.toHaveBeenCalled()
})
