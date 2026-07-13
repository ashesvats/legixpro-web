import assert from "node:assert/strict";
import {
    getWorkflowBlockingIssues,
    isWorkflowConnectionAllowed,
    migrateWorkflowDefinition,
    type WorkflowDefinition,
    type WorkflowTemplateCatalog,
} from "@/components/workflows/editor/workflow-definition";

const baseCatalog: WorkflowTemplateCatalog = {
    statementTemplates: [
        {
            id: "cstmtpublished00000000000001",
            name: "Published Statement",
            status: "published",
            requiresStatementPeriod: false,
            outputContract: {
                producedOutputTypes: ["statement.rendered"],
                variableKeys: [
                    "customer.uid",
                    "customer.firstName",
                    "customer.fullName",
                    "customer.email",
                    "template.statement_link",
                    "template.statement_period_from",
                    "template.statement_period_to",
                ],
                recipientCapabilities: ["email"],
            },
        },
        {
            id: "cstmtsmsready0000000000002",
            name: "SMS Ready Statement",
            status: "published",
            requiresStatementPeriod: false,
            outputContract: {
                producedOutputTypes: ["statement.rendered"],
                variableKeys: [
                    "customer.uid",
                    "customer.firstName",
                    "customer.fullName",
                    "customer.mobile",
                    "template.statement_link",
                    "template.statement_period_from",
                    "template.statement_period_to",
                ],
                recipientCapabilities: ["mobile"],
            },
        },
    ],
    emailTemplates: [
        {
            id: "cemailtemplate0000000000001",
            name: "Email Template",
            requiredVariableKeys: ["customer.email", "template.statement_link"],
            recipientRequirement: "email",
        },
    ],
    smsTemplates: [
        {
            id: "csmstemplate00000000000001",
            name: "SMS Template",
            requiredVariableKeys: ["customer.mobile", "template.statement_link"],
            recipientRequirement: "mobile",
        },
    ],
    whatsappTemplates: [
        {
            id: "cwhatapptemplate0000000001",
            name: "WhatsApp Template",
            requiredVariableKeys: [],
            recipientRequirement: "whatsapp",
        },
    ],
};

function createDefinition(overrides?: Partial<WorkflowDefinition>): WorkflowDefinition {
    return {
        schemaVersion: 2,
        trigger: {
            type: "schedule",
            cron: "0 0 1 * *",
        },
        inputs: {
            statementPeriod: {
                strategy: "previous_calendar_month",
            },
        },
        nodes: [
            {
                id: "statement_1",
                type: "statement.run_template",
                config: {
                    statementTemplateId: "cstmtpublished00000000000001",
                },
            },
            {
                id: "email_1",
                type: "communication.email",
                config: {
                    communicationTemplateId: "cemailtemplate0000000000001",
                },
            },
        ],
        edges: [
            {
                from: "statement_1",
                to: "email_1",
            },
        ],
        ...overrides,
    };
}

function testMigration() {
    const migrated = migrateWorkflowDefinition({
        schemaVersion: 1,
        trigger: {
            type: "schedule",
            cron: "0 0 1 * *",
        },
        inputs: {
            statementPeriod: {
                strategy: "previous_calendar_month",
            },
        },
        nodes: [
            {
                id: "statement_1",
                type: "statement.run_template",
                config: {
                    statementTemplateId: "cstmtpublished00000000000001",
                },
            },
            {
                id: "comm_email",
                type: "communication.dry_record",
                config: {
                    channel: "email",
                    communicationTemplateId: "cemailtemplate0000000000001",
                },
            },
            {
                id: "comm_unknown",
                type: "communication.dry_record",
                config: {
                    channel: "pager",
                    communicationTemplateId: null,
                },
            },
        ],
        edges: [
            {
                from: "statement_1",
                to: "comm_email",
            },
        ],
    });

    const emailNode = migrated.nodes.find((node) => node.id === "comm_email");
    const unknownNode = migrated.nodes.find((node) => node.id === "comm_unknown");

    assert.equal(migrated.schemaVersion, 2);
    assert.equal(emailNode?.type, "communication.email");
    assert.equal(unknownNode?.type, "communication.whatsapp");
    if (unknownNode?.type === "communication.whatsapp") {
        assert.match(unknownNode.config.migrationIssue ?? "", /Unsupported legacy communication channel/);
    }
}

function testValidEmailFlowPassesPublish() {
    const issues = getWorkflowBlockingIssues(createDefinition(), baseCatalog, "publish");
    assert.equal(issues.length, 0);
}

function testSmsRecipientCapabilityBlocksPublish() {
    const definition = createDefinition({
        nodes: [
            {
                id: "statement_1",
                type: "statement.run_template",
                config: {
                    statementTemplateId: "cstmtpublished00000000000001",
                },
            },
            {
                id: "sms_1",
                type: "communication.sms",
                config: {
                    communicationTemplateId: "csmstemplate00000000000001",
                },
            },
        ],
        edges: [
            {
                from: "statement_1",
                to: "sms_1",
            },
        ],
    });

    const saveIssues = getWorkflowBlockingIssues(definition, baseCatalog, "save");
    const publishIssues = getWorkflowBlockingIssues(definition, baseCatalog, "publish");

    assert.equal(saveIssues.length, 0);
    assert.ok(publishIssues.some((issue) => issue.message.includes("mobile recipient data")));
}

function testWhatsAppBlocksRunAndPublish() {
    const definition = createDefinition({
        nodes: [
            {
                id: "statement_1",
                type: "statement.run_template",
                config: {
                    statementTemplateId: "cstmtpublished00000000000001",
                },
            },
            {
                id: "whatsapp_1",
                type: "communication.whatsapp",
                config: {
                    communicationTemplateId: "cwhatapptemplate0000000001",
                },
            },
        ],
        edges: [
            {
                from: "statement_1",
                to: "whatsapp_1",
            },
        ],
    });

    assert.ok(getWorkflowBlockingIssues(definition, baseCatalog, "publish").length > 0);
    assert.ok(getWorkflowBlockingIssues(definition, baseCatalog, "run").length > 0);
}

function testInvalidEdgeBlocksSave() {
    const definition = createDefinition({
        nodes: [
            {
                id: "statement_1",
                type: "statement.run_template",
                config: {
                    statementTemplateId: "cstmtsmsready0000000000002",
                },
            },
            {
                id: "sms_1",
                type: "communication.sms",
                config: {
                    communicationTemplateId: "csmstemplate00000000000001",
                },
            },
            {
                id: "email_1",
                type: "communication.email",
                config: {
                    communicationTemplateId: "cemailtemplate0000000000001",
                },
            },
        ],
        edges: [
            {
                from: "statement_1",
                to: "sms_1",
            },
            {
                from: "sms_1",
                to: "email_1",
            },
        ],
    });

    const issues = getWorkflowBlockingIssues(definition, baseCatalog, "save");
    assert.ok(issues.some((issue) => issue.message.includes("cannot connect")));
}

function testConnectionRules() {
    const statementNode = createDefinition().nodes.find((node) => node.id === "statement_1");
    const emailNode = createDefinition().nodes.find((node) => node.id === "email_1");
    const smsNode: WorkflowDefinition["nodes"][number] = {
        id: "sms_1",
        type: "communication.sms",
        config: {
            communicationTemplateId: "csmstemplate00000000000001",
        },
    };

    assert.ok(statementNode);
    assert.ok(emailNode);
    if (!statementNode || !emailNode) {
        return;
    }

    assert.equal(isWorkflowConnectionAllowed(statementNode, emailNode), true);
    assert.equal(isWorkflowConnectionAllowed(statementNode, smsNode), true);
    assert.equal(isWorkflowConnectionAllowed(emailNode, smsNode), false);
    assert.equal(isWorkflowConnectionAllowed(emailNode, statementNode), false);
    assert.equal(isWorkflowConnectionAllowed(statementNode, statementNode), false);
}

testMigration();
testValidEmailFlowPassesPublish();
testSmsRecipientCapabilityBlocksPublish();
testWhatsAppBlocksRunAndPublish();
testInvalidEdgeBlocksSave();
testConnectionRules();

console.log("workflow-definition tests passed");
