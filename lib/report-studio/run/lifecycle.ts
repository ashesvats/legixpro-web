import type {
  ReportRunArtifact,
  ReportRunErrorStage,
  ReportManifest,
} from "@/lib/report-studio/contract"

export interface ReportRunLifecycleContext {
  runId: string
  reportId: string
  actorUserId?: string
  requestInput?: unknown
  startedAt: Date
}

export interface PreparedReportRunLifecycleContext extends ReportRunLifecycleContext {
  resolvedData: unknown
  manifest: ReportManifest
  definitionHash: string
}

export interface ReportRunSucceededContext extends PreparedReportRunLifecycleContext {
  artifact: ReportRunArtifact
  warnings: string[]
  completedAt: Date
  durationMs: number
}

export interface ReportRunFailedContext extends ReportRunLifecycleContext {
  resolvedData?: unknown
  manifest?: ReportManifest
  definitionHash?: string
  warnings: string[]
  error: {
    stage: ReportRunErrorStage
    code: string
    message: string
    details?: unknown
  }
  completedAt: Date
  durationMs: number
}

/** Extension point for audit, notification, metrics, or delivery behavior. */
export interface ReportRunHook {
  name: string
  /** Critical hook failures change the execution outcome. */
  critical: boolean
  onRunStarted?(context: ReportRunLifecycleContext): Promise<void>
  onRunSucceeded?(context: ReportRunSucceededContext): Promise<void>
  onRunFailed?(context: ReportRunFailedContext): Promise<void>
}
