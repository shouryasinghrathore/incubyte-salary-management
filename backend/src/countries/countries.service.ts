import { Injectable } from '@nestjs/common'
import { CountriesRepository } from './countries.repository'

@Injectable()
export class CountriesService {
  constructor(private readonly countries: CountriesRepository) {}

  list() {
    return this.countries.list()
  }
}
