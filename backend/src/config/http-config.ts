export function readHttpConfig(env: NodeJS.ProcessEnv) {
  const port = Number(env.PORT ?? '3000')
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535')
  }

  if (env.NODE_ENV !== 'production') return { host: '127.0.0.1', port }

  const origin = URL.parse(env.FRONTEND_ORIGIN ?? '')
  if (origin?.protocol !== 'https:' || origin.origin !== env.FRONTEND_ORIGIN) {
    throw new Error('FRONTEND_ORIGIN must be one HTTPS origin without a trailing slash')
  }

  return {
    host: '0.0.0.0',
    port,
    cors: {
      origin: [origin.origin],
      methods: ['GET', 'HEAD', 'POST', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type'],
    },
  }
}
