import 'reflect-metadata'
import { NestFactory } from '@nestjs/core'
import { AppModule } from './app.module'
import { readHttpConfig } from './config/http-config'
import { loadLocalEnv } from './config/local-env'

async function bootstrap() {
  loadLocalEnv()
  const { host, port, cors } = readHttpConfig(process.env)
  const app = await NestFactory.create(AppModule)
  if (cors) app.enableCors(cors)
  app.enableShutdownHooks()
  await app.listen(port, host)
}

void bootstrap().catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
