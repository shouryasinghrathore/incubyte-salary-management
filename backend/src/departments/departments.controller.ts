import { Controller, Get } from '@nestjs/common'
import { DepartmentsService } from './departments.service'

@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  @Get()
  list() {
    return this.departments.list()
  }
}
