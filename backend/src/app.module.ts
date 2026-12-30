import { Module } from '@nestjs/common'
import { AnalyticsModule } from './analytics/analytics.module'
import { AuthModule } from './auth/auth.module'
import { CountriesModule } from './countries/countries.module'
import { CsvModule } from './csv/csv.module'
import { DepartmentsModule } from './departments/departments.module'
import { EmployeesModule } from './employees/employees.module'
import { HealthController } from './health.controller'
import { SalaryModule } from './salary/salary.module'

@Module({
  imports: [AuthModule, CountriesModule, DepartmentsModule, EmployeesModule, SalaryModule, AnalyticsModule, CsvModule],
  controllers: [HealthController],
})
export class AppModule {}
