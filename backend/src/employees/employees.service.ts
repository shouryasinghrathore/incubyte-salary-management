import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '../generated/prisma/client'
import { EmployeeStatus } from '../generated/prisma/enums'
import { EmployeeDirectoryDto } from './dto/employee-directory.dto'
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee-profile.dto'
import { EmployeesRepository } from './employees.repository'

@Injectable()
export class EmployeesService {
  constructor(private readonly employees: EmployeesRepository) {}

  async list(query: EmployeeDirectoryDto) {
    const [items, total] = await this.employees.list(query)
    return { items, total, page: query.page, pageSize: query.pageSize }
  }

  async find(id: string) {
    const employee = await this.employees.findById(id)
    if (!employee) throw new NotFoundException('Employee not found')
    return employee
  }

  create(profile: CreateEmployeeDto) {
    return this.write(() => this.employees.create(profile))
  }

  async update(id: string, changes: UpdateEmployeeDto) {
    if (Object.values(changes).every((value) => value === undefined)) {
      throw new BadRequestException('Provide at least one employee field to update')
    }
    return this.write(() => this.employees.update(id, changes))
  }

  setStatus(id: string, status: EmployeeStatus) {
    return this.write(() => this.employees.update(id, { status }))
  }

  private async write<T>(operation: () => Promise<T>) {
    try {
      return await operation()
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        switch (error.code) {
          case 'P2002':
            throw new ConflictException('Employee code or email already exists')
          case 'P2003':
            throw new BadRequestException('Department or country does not exist')
          case 'P2025':
            throw new NotFoundException('Employee not found')
        }
      }
      throw error
    }
  }
}
