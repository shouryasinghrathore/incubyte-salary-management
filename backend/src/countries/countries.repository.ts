import { Injectable } from '@nestjs/common'
import { PrismaService } from '../database/prisma.service'

@Injectable()
export class CountriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.country.findMany({
      select: { id: true, name: true, code: true },
      orderBy: { name: 'asc' },
    })
  }
}
