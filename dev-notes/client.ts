export const root = '/api/notes'
export const enabledKey = 'dev-notes.enabled'
export const nameKey = 'dev-notes.name'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T = { id: string }>(path = '', method = 'GET', data?: object, key?: string): Promise<T> {
  const response = await fetch(root + path, {
    method,
    headers: {
      'X-Dev-Notes': '1',
      ...(data && { 'Content-Type': 'application/json' }),
      ...(key && { Authorization: 'Bearer ' + key }),
    },
    body: data && JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  })
  const result = await response.json()
  if (!response.ok) throw new ApiError(result.error, response.status)
  return result
}

export function failure(e: unknown) {
  return e instanceof ApiError ? e.message : '接続できませんでした。通信を確認して再試行してください。'
}
