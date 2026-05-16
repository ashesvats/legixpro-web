export type WorkflowStatus = "draft" | "active" | "paused" | "archived";

export type WorkflowRunMode = "manual" | "scheduled";

export type WorkflowRecurrence = "daily" | "weekly" | "monthly";

export type WorkflowChannel = "email" | "whatsapp" | "sms";

export type WorkflowFilterOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "is_empty"
  | "is_not_empty";

export type WorkflowTemplateOption = {
  id: string;
  name: string;
  labels: string[];
  status: string;
};

export type WorkflowFieldOption = {
  path: string;
  label: string;
  description: string;
  channels?: WorkflowChannel[];
};

export type WorkflowFilter = {
  id: string;
  field: string;
  operator: WorkflowFilterOperator;
  value: string;
};

export type WorkflowRecentRun = {
  id: string;
  label: string;
  startedAt: string;
  status: "completed" | "partial" | "queued";
  recipients: number;
};

export type WorkflowDeliveryStat = {
  channel: WorkflowChannel;
  delivered: number;
  queued: number;
  failed: number;
};

export type WorkflowLibraryItem = {
  id: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  templateId: string;
  scheduleSummary: string;
  nextRun: string;
  lastRun: string;
  audienceEstimate: number;
  enabledChannels: WorkflowChannel[];
  recipientKeyPath: string;
  filters: WorkflowFilter[];
  runMode: WorkflowRunMode;
  recurrence: WorkflowRecurrence;
  timezone: string;
  startDate: string;
  endDate: string;
  channelTargets: Record<WorkflowChannel, string>;
  channelTemplateIds: Record<WorkflowChannel, string>;
  channelEnabled: Record<WorkflowChannel, boolean>;
  recentRuns: WorkflowRecentRun[];
  deliveryStats: WorkflowDeliveryStat[];
};

export type WorkflowDraft = {
  name: string;
  description: string;
  status: WorkflowStatus;
  selectedTemplateId: string;
  runMode: WorkflowRunMode;
  recurrence: WorkflowRecurrence;
  timezone: string;
  startDate: string;
  endDate: string;
  recipientKeyPath: string;
  filters: WorkflowFilter[];
  channelTargets: Record<WorkflowChannel, string>;
  channelTemplateIds: Record<WorkflowChannel, string>;
  channelEnabled: Record<WorkflowChannel, boolean>;
};