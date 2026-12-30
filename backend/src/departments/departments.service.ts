import { Injectable } from '@nestjs/common'
import { DepartmentsRepository } from './departments.repository'

@Injectable()
export class DepartmentsService {
  constructor(private readonly departments: DepartmentsRepository) {}

  list() {
    return this.departments.list()
  }
}
