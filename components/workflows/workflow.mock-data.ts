import type {
  WorkflowChannel,
  WorkflowDraft,
  WorkflowFieldOption,
  WorkflowLibraryItem,
  WorkflowTemplateOption,
} from "@/components/workflows/workflow.types";

export const FALLBACK_WORKFLOW_TEMPLATES: WorkflowTemplateOption[] = [
  {
    id: "workflow-template-monthly-statement",
    name: "Monthly Retail Statement",
    labels: ["retail", "monthly"],
    status: "published",
  },
  {
    id: "workflow-template-premium-summary",
    name: "Premium Account Summary",
    labels: ["premium", "portfolio"],
    status: "published",
  },
  {
    id: "workflow-template-loan-collections",
    name: "Collections Follow-up Statement",
    labels: ["collections", "risk"],
    status: "draft",
  },
];

export const WORKFLOW_MASTER_FIELDS: WorkflowFieldOption[] = [
  {
    path: "master.customer_id",
    label: "Customer ID",
    description: "Unique customer identifier used for one recipient per master row.",
  },
  {
    path: "master.account_number",
    label: "Account Number",
    description: "Useful when one workflow run is anchored to a single account.",
  },
  {
    path: "master.segment",
    label: "Segment",
    description: "Customer segment or business tier.",
  },
  {
    path: "master.status",
    label: "Status",
    description: "Operational status, for example active or dormant.",
  },
  {
    path: "master.send_statement",
    label: "Send Statement Flag",
    description: "Boolean opt-in flag from the master dataset.",
  },
  {
    path: "master.email",
    label: "Email Address",
    description: "Primary email destination.",
    channels: ["email"],
  },
  {
    path: "master.phone",
    label: "Phone Number",
    description: "Primary SMS destination.",
    channels: ["sms"],
  },
  {
    path: "master.whatsapp_number",
    label: "WhatsApp Number",
    description: "Primary WhatsApp destination.",
    channels: ["whatsapp"],
  },
  {
    path: "master.preferred_name",
    label: "Preferred Name",
    description: "Display name for message personalization.",
  },
];

export const WORKFLOW_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "Europe/London",
  "America/New_York",
  "Asia/Dubai",
];

export const WORKFLOW_CHANNEL_TEMPLATES: Record<WorkflowChannel, Array<{ id: string; label: string }>> = {
  email: [
    { id: "email-template-monthly-summary", label: "Monthly Statement Email" },
    { id: "email-template-payment-reminder", label: "Payment Reminder Email" },
  ],
  whatsapp: [
    { id: "whatsapp-template-summary-link", label: "Statement Link Push" },
    { id: "whatsapp-template-balance-alert", label: "Balance Snapshot Prompt" },
  ],
  sms: [
    { id: "sms-template-mini-summary", label: "Short Balance Summary" },
    { id: "sms-template-payment-alert", label: "Payment Due Nudge" },
  ],
};

export function getWorkflowTemplateOptions(
  templates: WorkflowTemplateOption[],
): WorkflowTemplateOption[] {
  return templates.length > 0 ? templates : FALLBACK_WORKFLOW_TEMPLATES;
}

export function createWorkflowDraft(templates: WorkflowTemplateOption[]): WorkflowDraft {
  const templateOptions = getWorkflowTemplateOptions(templates);
  const selectedTemplateId = templateOptions[0]?.id ?? "";

  return {
    name: "Monthly retail statement dispatch",
    description:
      "Compile the published statement once per eligible customer and prepare channel-specific delivery placeholders.",
    status: "draft",
    selectedTemplateId,
    runMode: "scheduled",
    recurrence: "monthly",
    timezone: "Asia/Kolkata",
    startDate: "2026-05-20",
    endDate: "",
    recipientKeyPath: "master.customer_id",
    filters: [
      {
        id: "filter-send-statement",
        field: "master.send_statement",
        operator: "equals",
        value: "true",
      },
      {
        id: "filter-status",
        field: "master.status",
        operator: "equals",
        value: "active",
      },
    ],
    channelTargets: {
      email: "master.email",
      whatsapp: "master.whatsapp_number",
      sms: "master.phone",
    },
    channelTemplateIds: {
      email: "email-template-monthly-summary",
      whatsapp: "whatsapp-template-summary-link",
      sms: "sms-template-mini-summary",
    },
    channelEnabled: {
      email: true,
      whatsapp: true,
      sms: false,
    },
  };
}

export function buildWorkflowLibrary(templates: WorkflowTemplateOption[]): WorkflowLibraryItem[] {
  const templateOptions = getWorkflowTemplateOptions(templates);
  const primaryTemplateId = templateOptions[0]?.id ?? "";
  const secondaryTemplateId = templateOptions[1]?.id ?? primaryTemplateId;

  return [
    {
      id: "workflow-retail-monthly",
      name: "Retail monthly statements",
      description: "Scheduled distribution for active retail customers with email and WhatsApp placeholders.",
      status: "active",
      templateId: primaryTemplateId,
      scheduleSummary: "Scheduled monthly on the 1st at 08:30 Asia/Kolkata",
      nextRun: "1 Jun 2026, 08:30 AM IST",
      lastRun: "1 May 2026, 08:31 AM IST",
      audienceEstimate: 1248,
      enabledChannels: ["email", "whatsapp"],
      recipientKeyPath: "master.customer_id",
      filters: [
        { id: "retail-send", field: "master.send_statement", operator: "equals", value: "true" },
        { id: "retail-status", field: "master.status", operator: "equals", value: "active" },
      ],
      runMode: "scheduled",
      recurrence: "monthly",
      timezone: "Asia/Kolkata",
      startDate: "2026-05-20",
      endDate: "",
      channelTargets: {
        email: "master.email",
        whatsapp: "master.whatsapp_number",
        sms: "master.phone",
      },
      channelTemplateIds: {
        email: "email-template-monthly-summary",
        whatsapp: "whatsapp-template-summary-link",
        sms: "sms-template-mini-summary",
      },
      channelEnabled: {
        email: true,
        whatsapp: true,
        sms: false,
      },
      recentRuns: [
        { id: "run-retail-1", label: "May cycle", startedAt: "1 May 2026, 08:31 AM IST", status: "completed", recipients: 1217 },
        { id: "run-retail-2", label: "Apr cycle", startedAt: "1 Apr 2026, 08:29 AM IST", status: "partial", recipients: 1194 },
        { id: "run-retail-3", label: "Mar cycle", startedAt: "1 Mar 2026, 08:30 AM IST", status: "completed", recipients: 1189 },
      ],
      deliveryStats: [
        { channel: "email", delivered: 1176, queued: 32, failed: 9 },
        { channel: "whatsapp", delivered: 1112, queued: 61, failed: 44 },
        { channel: "sms", delivered: 0, queued: 0, failed: 0 },
      ],
    },
    {
      id: "workflow-premium-manual",
      name: "Premium account concierge send",
      description: "Manual workflow used by operations before a high-value portfolio review goes out.",
      status: "paused",
      templateId: secondaryTemplateId,
      scheduleSummary: "Manual only with operator-triggered review",
      nextRun: "On demand",
      lastRun: "14 May 2026, 04:45 PM GST",
      audienceEstimate: 164,
      enabledChannels: ["email", "sms"],
      recipientKeyPath: "master.account_number",
      filters: [
        { id: "premium-segment", field: "master.segment", operator: "equals", value: "premium" },
        { id: "premium-email", field: "master.email", operator: "is_not_empty", value: "" },
      ],
      runMode: "manual",
      recurrence: "weekly",
      timezone: "Asia/Dubai",
      startDate: "2026-05-18",
      endDate: "",
      channelTargets: {
        email: "master.email",
        whatsapp: "master.whatsapp_number",
        sms: "master.phone",
      },
      channelTemplateIds: {
        email: "email-template-payment-reminder",
        whatsapp: "whatsapp-template-balance-alert",
        sms: "sms-template-payment-alert",
      },
      channelEnabled: {
        email: true,
        whatsapp: false,
        sms: true,
      },
      recentRuns: [
        { id: "run-premium-1", label: "Portfolio review", startedAt: "14 May 2026, 04:45 PM GST", status: "completed", recipients: 152 },
        { id: "run-premium-2", label: "Quarter close", startedAt: "30 Apr 2026, 11:15 AM GST", status: "queued", recipients: 164 },
        { id: "run-premium-3", label: "Collections follow-up", startedAt: "18 Apr 2026, 02:05 PM GST", status: "completed", recipients: 149 },
      ],
      deliveryStats: [
        { channel: "email", delivered: 146, queued: 3, failed: 3 },
        { channel: "whatsapp", delivered: 0, queued: 0, failed: 0 },
        { channel: "sms", delivered: 138, queued: 10, failed: 4 },
      ],
    },
  ];
}