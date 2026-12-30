import { Injectable } from '@nestjs/common'
import { PrismaService } from '../database/prisma.service'
import { Prisma } from '../generated/prisma/client'
import { EmployeeStatus } from '../generated/prisma/enums'
import { EmployeeDirectoryDto } from './dto/employee-directory.dto'
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee-profile.dto'

const employeeFields = {
  id: true,
  employeeCode: true,
  firstName: true,
  lastName: true,
  email: true,
  status: true,
  departmentId: true,
  countryId: true,
  createdAt: true,
  updatedAt: true,
  department: { select: { id: true, name: true } },
  country: { select: { id: true, name: true, code: true } },
} satisfies Prisma.EmployeeSelect

@Injectable()
export class EmployeesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list({ search, departmentId, countryId, status, page, pageSize, sortBy, sortOrder }: EmployeeDirectoryDto) {
    const words = search ? search.split(/\s+/u) : []
    const where: Prisma.EmployeeWhereInput = {
      departmentId,
      countryId,
      status,
      AND: words.map((word) => {
        const filter = { contains: word.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' } as const
        return { OR: [{ employeeCode: filter }, { firstName: filter }, { lastName: filter }, { email: filter }] }
      }),
    }

    return this.prisma.$transaction([
      this.prisma.employee.findMany({
        where,
        select: employeeFields,
        orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.employee.count({ where }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead })
  }

  findById(id: string) {
    return this.prisma.employee.findUnique({ where: { id }, select: employeeFields })
  }

  create(profile: CreateEmployeeDto) {
    return this.prisma.employee.create({ data: { ...profile }, select: employeeFields })
  }

  update(id: string, changes: UpdateEmployeeDto | { status: EmployeeStatus }) {
    return this.prisma.employee.update({ where: { id }, data: { ...changes }, select: employeeFields })
  }
}
