import { Module } from '@nestjs/common'
import { DatabaseModule } from '../database/database.module'
import { CountriesController } from './countries.controller'
import { CountriesRepository } from './countries.repository'
import { CountriesService } from './countries.service'

@Module({
  imports: [DatabaseModule],
  controllers: [CountriesController],
  providers: [CountriesRepository, CountriesService],
})
export class CountriesModule {}
