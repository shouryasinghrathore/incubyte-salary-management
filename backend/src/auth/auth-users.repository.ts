import { Injectable } from '@nestjs/common'
import { PrismaService } from '../database/prisma.service'
import { UserRole } from '../generated/prisma/enums'

@Injectable()
export class AuthUsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true, passwordHash: true },
    })
  }

  async createHrManager(data: { name: string; email: string; passwordHash: string }) {
    await this.prisma.user.create({
      data: { ...data, role: UserRole.HR_MANAGER },
      select: { id: true },
    })
  }
}
