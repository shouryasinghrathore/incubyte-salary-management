import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { JwtService } from '@nestjs/jwt'
import { isUUID } from 'class-validator'
import type { ServerResponse } from 'node:http'
import { AuthenticatedRequest, isPublicRoute } from './route-access'

@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext) {
    if (isPublicRoute(this.reflector, context)) return true

    const http = context.switchToHttp()
    http.getResponse<ServerResponse>().setHeader('Cache-Control', 'no-store')
    const request = http.getRequest<AuthenticatedRequest>()
    const match = request.headers.authorization?.match(/^Bearer (\S+)$/i)
    if (!match) throw new UnauthorizedException()

    let payload: Record<string, unknown>
    try {
      payload = await this.jwt.verifyAsync<Record<string, unknown>>(match[1])
    } catch {
      throw new UnauthorizedException()
    }

    if (
      !payload || typeof payload !== 'object' ||
      typeof payload.sub !== 'string' || !isUUID(payload.sub) ||
      payload.tokenUse !== 'access' ||
      typeof payload.iat !== 'number' || !Number.isInteger(payload.iat) ||
      payload.iat > Math.floor(Date.now() / 1000) ||
      typeof payload.exp !== 'number' || !Number.isInteger(payload.exp) ||
      payload.exp <= payload.iat
    ) {
      throw new UnauthorizedException()
    }

    request.auth = { userId: payload.sub, role: typeof payload.role === 'string' ? payload.role : undefined }
    return true
  }
}
