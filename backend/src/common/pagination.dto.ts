import { Transform } from 'class-transformer'
import { IsInt, Max, Min } from 'class-validator'

const MAX_PAGE_SIZE = 100
const MAX_PAGE = Math.floor(2_147_483_647 / MAX_PAGE_SIZE)

export function parseQueryInteger({ value }: { value: unknown }) {
  return typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value
}

export class PaginationDto {
  @Transform(parseQueryInteger)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE)
  page = 1

  @Transform(parseQueryInteger)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize = 25
}
