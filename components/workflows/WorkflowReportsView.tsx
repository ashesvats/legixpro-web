import Link from "next/link";
import { format } from "date-fns";
import type { WorkflowListItem, WorkflowReportsPayload } from "@/app/actions/workflow_actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";

type WorkflowReportsViewProps = {
    reports: WorkflowReportsPayload;
    workflows: WorkflowListItem[];
};

function getStatusBadgeVariant(status: "accepted" | "skipped" | "failed") {
    if (status === "accepted") {
        return "default";
    }

    if (status === "skipped") {
        return "secondary";
    }

    return "destructive";
}

export function WorkflowReportsView({ reports, workflows }: WorkflowReportsViewProps) {
    const { filters, rows, runSummaries, summary } = reports;

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="space-y-2">
                    <h1 className="text-2xl font-semibold text-foreground">Workflow Reports</h1>
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        Review test-run delivery analytics for dummy email and SMS processing without sending any real messages.
                    </p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Button variant="outline" asChild>
                        <Link href="/workflows">Back to Workflows</Link>
                    </Button>
                </div>
            </div>

            <Card className="rounded-2xl">
                <CardHeader>
                    <CardTitle>Filters</CardTitle>
                    <CardDescription>
                        Narrow reports by workflow, channel, audit status, test/demo flags, and execution date.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form action="/workflows/reports" className="grid gap-4 lg:grid-cols-3">
                        <label className="grid gap-2 text-sm font-medium text-foreground">
                            Workflow
                            <select
                                name="workflowId"
                                defaultValue={filters.workflowId ?? ""}
                                className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
                            >
                                <option value="">All workflows</option>
                                {workflows.map((workflow) => (
                                    <option key={workflow.id} value={workflow.id}>
                                        {workflow.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="grid gap-2 text-sm font-medium text-foreground">
                            Channel
                            <select name="channel" defaultValue={filters.channel} className="h-11 rounded-xl border border-input bg-background px-3 text-sm">
                                <option value="all">All channels</option>
                                <option value="email">Email</option>
                                <option value="sms">SMS</option>
                            </select>
                        </label>

                        <label className="grid gap-2 text-sm font-medium text-foreground">
                            Status
                            <select name="status" defaultValue={filters.status} className="h-11 rounded-xl border border-input bg-background px-3 text-sm">
                                <option value="all">All statuses</option>
                                <option value="accepted">Accepted</option>
                                <option value="skipped">Skipped</option>
                                <option value="failed">Failed</option>
                            </select>
                        </label>

                        <label className="grid gap-2 text-sm font-medium text-foreground">
                            Test Run
                            <select name="isTestRun" defaultValue={filters.isTestRun} className="h-11 rounded-xl border border-input bg-background px-3 text-sm">
                                <option value="all">All</option>
                                <option value="true">True</option>
                                <option value="false">False</option>
                            </select>
                        </label>

                        <label className="grid gap-2 text-sm font-medium text-foreground">
                            Demo
                            <select name="isDemo" defaultValue={filters.isDemo} className="h-11 rounded-xl border border-input bg-background px-3 text-sm">
                                <option value="all">All</option>
                                <option value="true">True</option>
                                <option value="false">False</option>
                            </select>
                        </label>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <label className="grid gap-2 text-sm font-medium text-foreground">
                                Date From
                                <input
                                    type="date"
                                    name="dateFrom"
                                    defaultValue={filters.dateFrom ?? ""}
                                    className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
                                />
                            </label>
                            <label className="grid gap-2 text-sm font-medium text-foreground">
                                Date To
                                <input
                                    type="date"
                                    name="dateTo"
                                    defaultValue={filters.dateTo ?? ""}
                                    className="h-11 rounded-xl border border-input bg-background px-3 text-sm"
                                />
                            </label>
                        </div>

                        <div className="lg:col-span-3 flex flex-wrap gap-3">
                            <Button type="submit">Apply Filters</Button>
                            <Button variant="outline" asChild>
                                <Link href="/workflows/reports">Reset</Link>
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-6">
                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardDescription>Total Logs</CardDescription>
                        <CardTitle className="text-3xl">{summary.totalLogs}</CardTitle>
                    </CardHeader>
                </Card>
                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardDescription>Unique Customers</CardDescription>
                        <CardTitle className="text-3xl">{summary.totalCustomers}</CardTitle>
                    </CardHeader>
                </Card>
                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardDescription>Email Accepted</CardDescription>
                        <CardTitle className="text-3xl">{summary.emailAccepted}</CardTitle>
                    </CardHeader>
                </Card>
                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardDescription>SMS Accepted</CardDescription>
                        <CardTitle className="text-3xl">{summary.smsAccepted}</CardTitle>
                    </CardHeader>
                </Card>
                <Card className="rounded-2xl border-destructive/30">
                    <CardHeader>
                        <CardDescription>Failed</CardDescription>
                        <CardTitle className="text-3xl text-destructive">{summary.emailFailed + summary.smsFailed}</CardTitle>
                    </CardHeader>
                </Card>
                <Card className="rounded-2xl">
                    <CardHeader>
                        <CardDescription>Skipped</CardDescription>
                        <CardTitle className="text-3xl">{summary.emailSkipped + summary.smsSkipped}</CardTitle>
                    </CardHeader>
                </Card>
            </div>

            <Card className="rounded-2xl">
                <CardHeader>
                    <CardTitle>Run Summaries</CardTitle>
                    <CardDescription>
                        Workflow-level delivery totals grouped by workflow run.
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 lg:grid-cols-2">
                    {runSummaries.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                            No report rows match the current filters yet.
                        </div>
                    ) : runSummaries.map((run) => (
                        <div key={run.workflowRunId} className="rounded-2xl border bg-muted/20 p-5">
                            <div className="flex flex-wrap items-center gap-2">
                                <h3 className="text-base font-semibold text-foreground">{run.workflowName}</h3>
                                <Badge variant="outline">{run.isTestRun ? "Test Run" : "Non-test"}</Badge>
                                {run.isDemo ? <Badge variant="secondary">Demo</Badge> : null}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Run {run.workflowRunId.slice(-8)} • {format(run.startedAt, "MMM d, yyyy h:mm a")}
                            </p>
                            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                                <div className="rounded-xl border bg-background p-3">
                                    <p className="text-muted-foreground">Customers</p>
                                    <p className="text-lg font-semibold">{run.totalCustomers}</p>
                                </div>
                                <div className="rounded-xl border bg-background p-3">
                                    <p className="text-muted-foreground">Log Rows</p>
                                    <p className="text-lg font-semibold">{run.totalLogs}</p>
                                </div>
                                <div className="rounded-xl border bg-background p-3">
                                    <p className="text-muted-foreground">Email</p>
                                    <p className="text-sm font-medium">A {run.emailAccepted} / S {run.emailSkipped} / F {run.emailFailed}</p>
                                </div>
                                <div className="rounded-xl border bg-background p-3">
                                    <p className="text-muted-foreground">SMS</p>
                                    <p className="text-sm font-medium">A {run.smsAccepted} / S {run.smsSkipped} / F {run.smsFailed}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </CardContent>
            </Card>

            <Card className="rounded-2xl">
                <CardHeader>
                    <CardTitle>Delivery Logs</CardTitle>
                    <CardDescription>
                        Recipient-level dummy delivery audit trail for workflow test runs.
                    </CardDescription>
                </CardHeader>
                <CardContent className="px-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>When</TableHead>
                                <TableHead>Workflow</TableHead>
                                <TableHead>Channel</TableHead>
                                <TableHead>Recipient</TableHead>
                                <TableHead>Customer</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Flags</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                                        No workflow delivery logs match the current filters.
                                    </TableCell>
                                </TableRow>
                            ) : rows.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell>{format(row.createdAt, "MMM d, yyyy h:mm a")}</TableCell>
                                    <TableCell>
                                        <div className="flex flex-col">
                                            <span className="font-medium">{row.workflowName}</span>
                                            <span className="text-xs text-muted-foreground">Run {row.workflowRunId.slice(-8)}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="uppercase">{row.channel}</TableCell>
                                    <TableCell>{row.recipient ?? "Missing"}</TableCell>
                                    <TableCell>{row.customerUid}</TableCell>
                                    <TableCell>
                                        <Badge variant={getStatusBadgeVariant(row.status)}>
                                            {row.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-wrap gap-2">
                                            {row.isTestRun ? <Badge variant="outline">Test</Badge> : null}
                                            {row.isDemo ? <Badge variant="secondary">Demo</Badge> : null}
                                            <Badge variant="outline">{row.providerMode}</Badge>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
