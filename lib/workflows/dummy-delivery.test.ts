import assert from "node:assert/strict";
import {
    aggregateWorkflowReportRows,
    dummyDeliveryResponseSchema,
    dummyEmailDeliveryRequestSchema,
    dummySmsDeliveryRequestSchema,
} from "@/lib/workflows/dummy-delivery";

function testEmailSchema() {
    const parsed = dummyEmailDeliveryRequestSchema.parse({
        workflowId: "cm1234567890123456789012",
        workflowRunId: "cm1234567890123456789013",
        workflowRunStepId: "cm1234567890123456789014",
        communicationRunId: "cm1234567890123456789015",
        channel: "email",
        templateId: "cm1234567890123456789016",
        customerId: "cm1234567890123456789017",
        customerUid: "CUST-001",
        recipient: "customer@example.com",
        isTestRun: true,
        isDemo: false,
        statementPeriod: {
            from: "2026-06-01",
            to: "2026-06-30",
        },
        artifactFileNodeId: "cm1234567890123456789018",
        statementLink: "/files/file_1/download",
        subject: "Statement ready",
        html: "<p>Hello</p>",
    });

    assert.equal(parsed.channel, "email");
    assert.equal(parsed.subject, "Statement ready");
}

function testSmsSchema() {
    const parsed = dummySmsDeliveryRequestSchema.parse({
        workflowId: "cm2234567890123456789012",
        workflowRunId: "cm2234567890123456789013",
        workflowRunStepId: "cm2234567890123456789014",
        communicationRunId: "cm2234567890123456789015",
        channel: "sms",
        templateId: "cm2234567890123456789016",
        customerId: "cm2234567890123456789017",
        customerUid: "CUST-002",
        recipient: "+15555550123",
        isTestRun: true,
        isDemo: true,
        statementPeriod: {
            from: "2026-06-01",
            to: "2026-06-30",
        },
        artifactFileNodeId: "cm2234567890123456789018",
        statementLink: "/files/file_2/download",
        body: "Your statement is ready",
    });

    assert.equal(parsed.channel, "sms");
    assert.equal(parsed.isDemo, true);
}

function testAggregateWorkflowReportRows() {
    const createdAt = new Date("2026-06-17T10:00:00.000Z");
    const { summary, runSummaries } = aggregateWorkflowReportRows([
        {
            id: "email-log-1",
            channel: "email",
            workflowId: "wf_1",
            workflowName: "Monthly Statements",
            workflowRunId: "run_1",
            workflowRunStepId: "step_1",
            communicationRunId: "comm_1",
            templateId: "tmpl_1",
            customerId: "cust_1",
            customerUid: "CUST-1",
            recipient: "one@example.com",
            status: "accepted",
            isTestRun: true,
            isDemo: false,
            providerMode: "DUMMY",
            createdAt,
        },
        {
            id: "sms-log-1",
            channel: "sms",
            workflowId: "wf_1",
            workflowName: "Monthly Statements",
            workflowRunId: "run_1",
            workflowRunStepId: "step_2",
            communicationRunId: "comm_2",
            templateId: "tmpl_2",
            customerId: "cust_1",
            customerUid: "CUST-1",
            recipient: "+15555550123",
            status: "skipped",
            isTestRun: true,
            isDemo: false,
            providerMode: "DUMMY",
            createdAt: new Date("2026-06-17T10:01:00.000Z"),
        },
        {
            id: "sms-log-2",
            channel: "sms",
            workflowId: "wf_2",
            workflowName: "Quarterly Statements",
            workflowRunId: "run_2",
            workflowRunStepId: "step_3",
            communicationRunId: "comm_3",
            templateId: "tmpl_3",
            customerId: "cust_2",
            customerUid: "CUST-2",
            recipient: "+15555550124",
            status: "failed",
            isTestRun: true,
            isDemo: true,
            providerMode: "DUMMY",
            createdAt: new Date("2026-06-17T11:00:00.000Z"),
        },
    ]);

    assert.deepEqual(summary, {
        totalLogs: 3,
        totalCustomers: 2,
        emailAccepted: 1,
        emailSkipped: 0,
        emailFailed: 0,
        smsAccepted: 0,
        smsSkipped: 1,
        smsFailed: 1,
    });
    assert.equal(runSummaries.length, 2);
    assert.equal(runSummaries[0]?.workflowRunId, "run_2");
    assert.equal(runSummaries[1]?.totalCustomers, 1);
}

function testResponseSchema() {
    const parsed = dummyDeliveryResponseSchema.parse({
        accepted: true,
        status: "ACCEPTED",
        providerMessage: "Dummy delivery accepted. No live provider was contacted.",
        providerReference: "EML-ABC123-CUST01",
        logId: "cm3234567890123456789012",
        loggedAt: "2026-06-17T12:00:00.000Z",
    });

    assert.equal(parsed.accepted, true);
}

testEmailSchema();
testSmsSchema();
testAggregateWorkflowReportRows();
testResponseSchema();
