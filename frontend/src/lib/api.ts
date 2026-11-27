import type {
  AnalysisResult,
  Application,
  ApplicationInput,
  Resume,
  Stats,
  Status,
} from './types'

const API_BASE = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')
const WORKSPACE_STORAGE_KEY = 'aplicocv_workspace_id'

export class ApiError extends Error {
  readonly code: string
  readonly status: number

  constructor(code: string, status: number, message?: string) {
    super(message ?? code)
    this.code = code
    this.status = status
  }
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

export function getWorkspaceId(): string {
  let id = localStorage.getItem(WORKSPACE_STORAGE_KEY)
  if (!id) {
    id = generateUuid()
    localStorage.setItem(WORKSPACE_STORAGE_KEY, id)
  }
  return id
}

interface RequestOptions {
  method?: string
  json?: unknown
  form?: FormData
  workspace?: boolean
  skipInit?: boolean
}

let workspaceInitPromise: Promise<void> | null = null

async function ensureWorkspaceReady(): Promise<void> {
  if (!workspaceInitPromise) {
    workspaceInitPromise = rawRequest<{ reset: boolean; applications: number }>('/workspace/init', {
      method: 'POST',
      workspace: true,
      skipInit: true,
    })
      .then(() => undefined)
      .catch((err) => {
        workspaceInitPromise = null
        throw err
      })
  }
  return workspaceInitPromise
}

async function rawRequest<T>(
  path: string,
  { method = 'GET', json, form, workspace = true }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {}
  if (json !== undefined) headers['Content-Type'] = 'application/json'
  if (workspace) headers['X-Workspace-Id'] = getWorkspaceId()

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
    })
  } catch {
    throw new ApiError('network_error', 0)
  }

  if (!response.ok) {
    let code = response.status === 422 ? 'validation_error' : 'unknown_error'
    let message: string | undefined
    try {
      const body = await response.json()
      if (body?.error?.code) {
        code = body.error.code
        message = body.error.message
      }
    } catch {
      /* respuesta sin JSON */
    }
    throw new ApiError(code, response.status, message)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const needsWorkspace = options.workspace ?? true
  if (needsWorkspace && !options.skipInit) {
    await ensureWorkspaceReady()
  }
  return rawRequest<T>(path, options)
}

export const api = {
  analyze: (form: FormData) =>
    request<AnalysisResult>('/analyze', { method: 'POST', form, workspace: false }),

  listApplications: () => request<Application[]>('/applications'),
  createApplication: (input: ApplicationInput) =>
    request<Application>('/applications', { method: 'POST', json: input }),
  updateApplication: (id: string, input: Partial<ApplicationInput>) =>
    request<Application>(`/applications/${id}`, { method: 'PATCH', json: input }),
  moveApplication: (id: string, status: Status, positionIndex: number) =>
    request<Application[]>(`/applications/${id}/move`, {
      method: 'POST',
      json: { status, position_index: positionIndex },
    }),
  deleteApplication: (id: string) => request<void>(`/applications/${id}`, { method: 'DELETE' }),
  analyzeApplication: (id: string, resumeId: string) =>
    request<AnalysisResult>(`/applications/${id}/analyze`, {
      method: 'POST',
      json: { resume_id: resumeId },
    }),
  latestAnalysis: (id: string) => request<AnalysisResult | null>(`/applications/${id}/analysis`),

  listResumes: () => request<Resume[]>('/resumes'),
  uploadResume: (form: FormData) => request<Resume>('/resumes', { method: 'POST', form }),
  deleteResume: (id: string) => request<void>(`/resumes/${id}`, { method: 'DELETE' }),

  stats: () => request<Stats>('/stats'),
  resetWorkspace: () =>
    request<{ reset: boolean; applications: number }>('/workspace/reset', {
      method: 'POST',
      skipInit: true,
    }),
  clearWorkspace: () =>
    request<{ reset: boolean; applications: number }>('/workspace/clear', {
      method: 'POST',
      skipInit: true,
    }),
}
