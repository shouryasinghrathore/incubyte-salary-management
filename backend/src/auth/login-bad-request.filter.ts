import { ArgumentsHost, BadRequestException, Catch } from '@nestjs/common'
import { BaseExceptionFilter } from '@nestjs/core'

@Catch(BadRequestException)
export class LoginBadRequestFilter extends BaseExceptionFilter<BadRequestException> {
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const request = host.switchToHttp().getRequest<{ method: string; path: string }>()
    // The JSON parser can put raw request fragments in its error message.
    if (request.method === 'POST' && /\/auth\/login\/?$/i.test(request.path)) {
      return super.catch(new BadRequestException(), host)
    }
    return super.catch(exception, host)
  }
}
