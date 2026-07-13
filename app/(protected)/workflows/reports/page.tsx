import { getWorkflowReportData, listWorkflows } from "@/app/actions/workflow_actions";
import { AppHeader } from "@/components/shared/AppHeader";
import { WorkflowReportsView } from "@/components/workflows/WorkflowReportsView";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

type WorkflowReportsPageProps = {
    searchParams: Promise<{
        workflowId?: string;
        channel?: string;
        status?: string;
        isTestRun?: string;
        isDemo?: string;
        dateFrom?: string;
        dateTo?: string;
    }>;
};

function emptyToUndefined(value?: string) {
    if (!value) {
        return undefined;
    }

    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

export default async function WorkflowReportsPage({ searchParams }: WorkflowReportsPageProps) {
    const session = await requireAccessPolicy(ACCESS_POLICIES.pages.workflows);
    const query = await searchParams;

    const [workflows, reportResponse] = await Promise.all([
        listWorkflows(),
        getWorkflowReportData({
            workflowId: emptyToUndefined(query.workflowId),
            channel: emptyToUndefined(query.channel),
            status: emptyToUndefined(query.status),
            isTestRun: emptyToUndefined(query.isTestRun),
            isDemo: emptyToUndefined(query.isDemo),
            dateFrom: emptyToUndefined(query.dateFrom),
            dateTo: emptyToUndefined(query.dateTo),
        }),
    ]);

    return (
        <div className="min-h-screen bg-background">
            <AppHeader session={session} />
            <main className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8">
                <WorkflowReportsView
                    workflows={workflows}
                    reports={reportResponse.success ? reportResponse.data : {
                        filters: {
                            workflowId: undefined,
                            channel: "all",
                            status: "all",
                            isTestRun: "all",
                            isDemo: "all",
                            dateFrom: undefined,
                            dateTo: undefined,
                        },
                        rows: [],
                        runSummaries: [],
                        summary: {
                            totalLogs: 0,
                            totalCustomers: 0,
                            emailAccepted: 0,
                            emailSkipped: 0,
                            emailFailed: 0,
                            smsAccepted: 0,
                            smsSkipped: 0,
                            smsFailed: 0,
                        },
                    }}
                />
            </main>
        </div>
    );
}
