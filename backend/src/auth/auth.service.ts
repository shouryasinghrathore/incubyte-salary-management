import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { verify } from 'argon2'
import { randomBytes } from 'node:crypto'
import { UserRole } from '../generated/prisma/enums'
import { AuthUsersRepository } from './auth-users.repository'
import { accessTokenLifetime } from './auth.config'
import { LoginDto } from './login.dto'
import { hashPassword } from './password'

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash!: string
  private readonly expiresIn = accessTokenLifetime()

  constructor(
    private readonly users: AuthUsersRepository,
    private readonly jwt: JwtService,
  ) {}

  async onModuleInit() {
    this.dummyHash = await hashPassword(randomBytes(32))
  }

  async login({ email, password }: LoginDto) {
    const user = await this.users.findByEmail(email)
    const passwordMatches = await verify(user?.passwordHash ?? this.dummyHash, password).catch(() => false)

    if (!passwordMatches || user?.role !== UserRole.HR_MANAGER) {
      throw new UnauthorizedException('Invalid email or password')
    }

    const accessToken = await this.jwt.signAsync({ sub: user.id, role: user.role, tokenUse: 'access' })
    return { accessToken, tokenType: 'Bearer', expiresIn: this.expiresIn }
  }
}
