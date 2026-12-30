import { execFileSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import process from 'node:process'

const project = `salary-test-${randomUUID()}`
const env = {
  ...process.env,
  POSTGRES_DB: 'salary_test',
  POSTGRES_USER: 'salary_test',
  POSTGRES_PASSWORD: randomBytes(24).toString('hex'),
  POSTGRES_PORT: '0',
}

const compose = ['compose', '-f', '../compose.yaml', '--env-file', '../.env.example', '-p', project]

try {
  execFileSync('docker', [...compose, 'up', '-d', '--wait', '--wait-timeout', '60'], {
    env,
    stdio: 'inherit',
  })

  const address = execFileSync('docker', [...compose, 'port', 'postgres', '5432'], {
    env,
    encoding: 'utf8',
  }).trim()
  const url = `postgresql://${env.POSTGRES_USER}:${env.POSTGRES_PASSWORD}@${address}/${env.POSTGRES_DB}`
  const databaseEnv = { ...env, DATABASE_URL: url, TEST_DATABASE_URL: url }

  execFileSync('npm', ['run', 'db:deploy'], { env: databaseEnv, stdio: 'inherit' })
  execFileSync(
    process.execPath,
    ['--experimental-vm-modules', 'node_modules/jest/bin/jest.js', '--runInBand', '--testMatch', '**/test/**/*.integration.ts'],
    { env: databaseEnv, stdio: 'inherit' },
  )
} catch {
  process.exitCode = 1
} finally {
  execFileSync('docker', [...compose, 'down', '--volumes'], { env, stdio: 'inherit' })
}
