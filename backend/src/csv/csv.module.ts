import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module'
import { CsvController } from './csv.controller'
import { CsvRepository } from './csv.repository'
import { CsvService } from './csv.service'

@Module({
  imports: [DatabaseModule],
  controllers: [CsvController],
  providers: [CsvRepository, CsvService],
})
export class CsvModule {}
