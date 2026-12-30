import { Controller, Get, Query, UsePipes, ValidationPipe } from '@nestjs/common'
import { AnalyticsQueryDto } from './analytics-query.dto'
import { AnalyticsService } from './analytics.service'

@Controller('analytics')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true }))
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('summary')
  summary(@Query() query: AnalyticsQueryDto) {
    return this.analytics.summary(query)
  }

  @Get('by-department')
  byDepartment(@Query() query: AnalyticsQueryDto) {
    return this.analytics.breakdown('department', query)
  }

  @Get('by-country')
  byCountry(@Query() query: AnalyticsQueryDto) {
    return this.analytics.breakdown('country', query)
  }
}
