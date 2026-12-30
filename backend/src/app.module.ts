import { Module } from '@nestjs/common'
import { AuthModule } from './auth/auth.module'
import { CountriesModule } from './countries/countries.module'
import { DepartmentsModule } from './departments/departments.module'
import { EmployeesModule } from './employees/employees.module'
import { HealthController } from './health.controller'

@Module({
  imports: [AuthModule, CountriesModule, DepartmentsModule, EmployeesModule],
  controllers: [HealthController],
})
export class AppModule {}
