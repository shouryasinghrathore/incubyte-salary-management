import { Test } from '@nestjs/testing'
import { EmployeeDirectoryDto } from '../src/employees/dto/employee-directory.dto'
import { EmployeesRepository } from '../src/employees/employees.repository'
import { EmployeesService } from '../src/employees/employees.service'
import { Prisma } from '../src/generated/prisma/client'

const id = '7c43e2e1-128d-4182-b0dc-b6ac74681857'
const profile = {
  employeeCode: 'UNIT-001',
  email: 'unit@example.test',
  firstName: 'Ada',
  lastName: 'Moran',
  departmentId: 1,
  countryId: 2,
}
const employee = { id, ...profile, status: 'ACTIVE' }
const repository = { list: jest.fn(), findById: jest.fn(), create: jest.fn(), update: jest.fn() }
let employees: EmployeesService

beforeAll(async () => {
  const module = await Test.createTestingModule({
    providers: [EmployeesService, { provide: EmployeesRepository, useValue: repository }],
  }).compile()
  employees = module.get(EmployeesService)
})

beforeEach(() => {
  jest.resetAllMocks()
})

it('returns the database results and pagination metadata', async () => {
  const query = Object.assign(new EmployeeDirectoryDto(), { page: 2, pageSize: 5, search: 'Ada' })
  repository.list.mockResolvedValue([[employee], 7])

  await expect(employees.list(query)).resolves.toEqual({ items: [employee], total: 7, page: 2, pageSize: 5 })
  expect(repository.list).toHaveBeenCalledWith(query)
})

it('maps a missing employee to 404', async () => {
  repository.findById.mockResolvedValue(null)
  await expect(employees.find(id)).rejects.toMatchObject({ status: 404 })
})

it('rejects an empty update without calling the database', async () => {
  await expect(employees.update(id, { email: undefined })).rejects.toMatchObject({ status: 400 })
  expect(repository.update).not.toHaveBeenCalled()
})

it.each(['INACTIVE', 'ACTIVE'] as const)('sets %s through a status-only update', async (status) => {
  repository.update.mockResolvedValue({ ...employee, status })

  await expect(employees.setStatus(id, status)).resolves.toMatchObject({ id, status })
  expect(repository.update).toHaveBeenCalledWith(id, { status })
})

it.each([['P2002', 409], ['P2003', 400]] as const)('maps database error %s to HTTP %s', async (code, status) => {
  repository.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Synthetic constraint', {
    code, clientVersion: 'test',
  }))

  await expect(employees.create(profile)).rejects.toMatchObject({ status })
})

it('maps a record missing during status update to 404', async () => {
  repository.update.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Synthetic constraint', {
    code: 'P2025', clientVersion: 'test',
  }))

  await expect(employees.setStatus(id, 'INACTIVE')).rejects.toMatchObject({ status: 404 })
})
