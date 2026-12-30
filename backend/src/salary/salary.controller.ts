import {
  Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UsePipes, ValidationPipe,
} from '@nestjs/common'
import type { AuthenticatedRequest } from '../auth/route-access'
import { PaginationDto } from '../common/pagination.dto'
import { AppendSalaryDto } from './salary.dto'
import { SalaryService } from './salary.service'

@Controller('employees/:id/salary')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true }))
export class SalaryController {
  constructor(private readonly salaries: SalaryService) {}

  @Post()
  append(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AppendSalaryDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.salaries.append(id, body, request.auth!.userId)
  }

  @Get()
  history(@Param('id', ParseUUIDPipe) id: string, @Query() pagination: PaginationDto) {
    return this.salaries.history(id, pagination)
  }

  @Get('current')
  current(@Param('id', ParseUUIDPipe) id: string) {
    return this.salaries.current(id)
  }
}
