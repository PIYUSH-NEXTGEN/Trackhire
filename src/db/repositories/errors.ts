export type RepositoryErrorCode =
  | 'NOT_FOUND'
  | 'DUPLICATE_COMPANY'
  | 'COMPANY_HAS_DEPENDENTS'
  | 'MISSING_REFERENCE'
  | 'INVALID_URL'
  | 'DUPLICATE_LINK'

export class RepositoryError extends Error {
  readonly code: RepositoryErrorCode

  constructor(code: RepositoryErrorCode, message: string) {
    super(message)
    this.name = 'RepositoryError'
    this.code = code
  }
}
