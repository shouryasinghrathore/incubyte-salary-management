import { ExecutionContext, SetMetadata } from '@nestjs/common'
import { Reflector } from '@nestjs/core'

const PUBLIC_ROUTE = Symbol('public route')

export const Public = () => SetMetadata(PUBLIC_ROUTE, true)

export function isPublicRoute(reflector: Reflector, context: ExecutionContext) {
  return reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, [context.getHandler(), context.getClass()]) === true
}

export type AuthenticatedRequest = {
  headers: { authorization?: string }
  auth?: { userId: string; role?: string }
}
