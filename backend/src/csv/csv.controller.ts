import {
  Controller, Get, Header, HttpCode, Post, Query, Req, StreamableFile, UsePipes, ValidationPipe,
} from '@nestjs/common'
import type { IncomingMessage } from 'node:http'
import type { AuthenticatedRequest } from '../auth/route-access'
import { CsvExportQueryDto } from './csv-export-query.dto'
import { readCsvUpload } from './csv-file'
import { CsvService } from './csv.service'

@Controller('csv')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true }))
export class CsvController {
  constructor(private readonly csv: CsvService) {}

  @Post('import/preview')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async preview(@Req() request: IncomingMessage) {
    return this.csv.preview(await readCsvUpload(request))
  }

  @Post('import/commit')
  @Header('Cache-Control', 'no-store')
  async commit(@Req() request: IncomingMessage & AuthenticatedRequest) {
    return this.csv.commit(await readCsvUpload(request), request.auth!.userId)
  }

  @Get('export')
  @Header('Cache-Control', 'no-store')
  async export(@Query() query: CsvExportQueryDto) {
    const content = await this.csv.export(query)
    return new StreamableFile(Buffer.from(content, 'utf8'), {
      type: 'text/csv; charset=utf-8',
      disposition: 'attachment; filename="compensation.csv"',
    })
  }
}
