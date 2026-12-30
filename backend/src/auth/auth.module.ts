import { Module } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'
import { JwtModule } from '@nestjs/jwt'
import { ThrottlerModule } from '@nestjs/throttler'
import { DatabaseModule } from '../database/database.module'
import { AuthUsersRepository } from './auth-users.repository'
import { jwtOptions } from './auth.config'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { AuthenticationGuard } from './authentication.guard'
import { HrManagerGuard } from './hr-manager.guard'
import { LoginBadRequestFilter } from './login-bad-request.filter'

@Module({
  imports: [
    DatabaseModule,
    JwtModule.registerAsync({ useFactory: jwtOptions }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 5 }]),
  ],
  controllers: [AuthController],
  providers: [
    AuthUsersRepository,
    AuthService,
    { provide: APP_GUARD, useClass: AuthenticationGuard },
    { provide: APP_GUARD, useClass: HrManagerGuard },
    { provide: APP_FILTER, useClass: LoginBadRequestFilter },
  ],
})
export class AuthModule {}
