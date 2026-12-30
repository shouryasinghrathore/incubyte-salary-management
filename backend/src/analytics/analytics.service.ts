import { Injectable } from '@nestjs/common'
import { formatDate, utcToday } from '../salary/salary-values'
import { AnalyticsQueryDto } from './analytics-query.dto'
import { AnalyticsRepository, type Breakdown } from './analytics.repository'

@Injectable()
export class AnalyticsService {
  constructor(private readonly analytics: AnalyticsRepository) {}

  async summary(filters: AnalyticsQueryDto) {
    const asOf = formatDate(utcToday())
    const [row] = await this.analytics.aggregate('summary', asOf, filters)
    const { employeeCount = 0, salariedCount = 0, unsalariedCount = 0, byCurrency = [] } = row ?? {}
    return { asOf, employeeCount, salariedCount, unsalariedCount, byCurrency }
  }

  async breakdown(dimension: Breakdown, filters: AnalyticsQueryDto) {
    const asOf = formatDate(utcToday())
    const items = await this.analytics.aggregate(dimension, asOf, filters)
    return { asOf, items }
  }
}
