import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module'
import { SalaryController } from './salary.controller'
import { SalaryRepository } from './salary.repository'
import { SalaryService } from './salary.service'

@Module({
  imports: [DatabaseModule],
  controllers: [SalaryController],
  providers: [SalaryRepository, SalaryService],
})
export class SalaryModule {}
