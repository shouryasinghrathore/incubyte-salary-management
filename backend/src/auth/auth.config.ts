import { JwtModuleOptions } from '@nestjs/jwt'

export function accessTokenLifetime() {
  const rawTtl = process.env.JWT_ACCESS_TTL_SECONDS ?? '900'
  const expiresIn = Number(rawTtl)
  if (!/^\d+$/.test(rawTtl) || expiresIn < 60 || expiresIn > 900) {
    throw new Error('JWT_ACCESS_TTL_SECONDS must be an integer between 60 and 900')
  }
  return expiresIn
}

export function jwtOptions(): JwtModuleOptions {
  const key = process.env.JWT_SECRET
  if (!key || !/^[a-f0-9]{64}$/i.test(key)) {
    throw new Error('JWT_SECRET must contain 64 hex characters from 32 random bytes')
  }

  const expiresIn = accessTokenLifetime()
  const issuer = 'salary-management'
  const audience = 'salary-management-api'

  return {
    secret: Buffer.from(key, 'hex'),
    signOptions: { algorithm: 'HS256', issuer, audience, expiresIn },
    verifyOptions: { algorithms: ['HS256'], issuer, audience, maxAge: expiresIn },
  }
}
