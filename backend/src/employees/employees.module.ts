import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module'
import { EmployeesController } from './employees.controller'
import { EmployeesRepository } from './employees.repository'
import { EmployeesService } from './employees.service'

@Module({
  imports: [DatabaseModule],
  controllers: [EmployeesController],
  providers: [EmployeesRepository, EmployeesService],
})
export class EmployeesModule {}
