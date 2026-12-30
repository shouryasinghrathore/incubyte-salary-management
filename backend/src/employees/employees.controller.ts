import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UsePipes, ValidationPipe } from '@nestjs/common'
import { EmployeeDirectoryDto, EmployeeStatusDto } from './dto/employee-directory.dto'
import { CreateEmployeeDto, UpdateEmployeeDto } from './dto/employee-profile.dto'
import { EmployeesService } from './employees.service'

@Controller('employees')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true }))
export class EmployeesController {
  constructor(private readonly employees: EmployeesService) {}

  @Get()
  list(@Query() query: EmployeeDirectoryDto) {
    return this.employees.list(query)
  }

  @Get(':id')
  find(@Param('id', ParseUUIDPipe) id: string) {
    return this.employees.find(id)
  }

  @Post()
  create(@Body() body: CreateEmployeeDto) {
    return this.employees.create(body)
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateEmployeeDto) {
    return this.employees.update(id, body)
  }

  @Patch(':id/status')
  setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() body: EmployeeStatusDto) {
    return this.employees.setStatus(id, body.status)
  }
}
