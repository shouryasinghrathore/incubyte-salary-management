import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { UserRole } from '../generated/prisma/enums'
import { AuthenticatedRequest, isPublicRoute } from './route-access'

@Injectable()
export class HrManagerGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    if (isPublicRoute(this.reflector, context)) return true

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    if (request.auth?.role !== UserRole.HR_MANAGER) throw new ForbiddenException()
    return true
  }
}
