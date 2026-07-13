import { z } from "zod";

export const workflowTriggerSchema = z.object({
    type: z.literal("schedule"),
    cron: z.string().trim().min(1),
});

export const workflowInputSchema = z.object({
    statementPeriod: z.object({
        strategy: z.enum([
            "previous_calendar_month",
            "previous_calendar_quarter",
            "previous_calendar_week",
            "current_calendar_month",
            "custom_range",
        ]),
    }),
});

const workflowMigrationIssueSchema = z.string().trim().min(1).optional();

export const statementRunTemplateNodeSchema = z.object({
    id: z.string().min(1),
    type: z.literal("statement.run_template"),
    config: z.object({
        statementTemplateId: z.string().cuid().nullable(),
    }),
});

export const communicationEmailNodeSchema = z.object({
    id: z.string().min(1),
    type: z.literal("communication.email"),
    config: z.object({
        communicationTemplateId: z.string().cuid().nullable(),
        migrationIssue: workflowMigrationIssueSchema,
    }),
});

export const communicationSmsNodeSchema = z.object({
    id: z.string().min(1),
    type: z.literal("communication.sms"),
    config: z.object({
        communicationTemplateId: z.string().cuid().nullable(),
        migrationIssue: workflowMigrationIssueSchema,
    }),
});

export const communicationWhatsAppNodeSchema = z.object({
    id: z.string().min(1),
    type: z.literal("communication.whatsapp"),
    config: z.object({
        communicationTemplateId: z.string().cuid().nullable().optional(),
        migrationIssue: workflowMigrationIssueSchema,
    }),
});

export const workflowNodeSchema = z.discriminatedUnion("type", [
    statementRunTemplateNodeSchema,
    communicationEmailNodeSchema,
    communicationSmsNodeSchema,
    communicationWhatsAppNodeSchema,
]);

export const workflowEdgeSchema = z.object({
    from: z.string().min(1),
    to: z.string().min(1),
});

export const workflowDefinitionSchema = z.object({
    schemaVersion: z.literal(2),
    trigger: workflowTriggerSchema,
    inputs: workflowInputSchema,
    nodes: z.array(workflowNodeSchema),
    edges: z.array(workflowEdgeSchema),
});

export const workflowEditorStateSchema = z.object({
    viewport: z.object({
        x: z.number(),
        y: z.number(),
        zoom: z.number().positive(),
    }),
    nodeLayout: z.record(
        z.string(),
        z.object({
            x: z.number(),
            y: z.number(),
        }),
    ),
});

const legacyCommunicationDryRecordNodeSchema = z.object({
    id: z.string().min(1),
    type: z.literal("communication.dry_record"),
    config: z.object({
        channel: z.string().trim().min(1),
        communicationTemplateId: z.string().min(1).nullable(),
    }),
});

const legacyWorkflowNodeSchema = z.discriminatedUnion("type", [
    statementRunTemplateNodeSchema,
    legacyCommunicationDryRecordNodeSchema,
]);

const legacyWorkflowDefinitionSchema = z.object({
    schemaVersion: z.literal(1),
    trigger: workflowTriggerSchema,
    inputs: workflowInputSchema,
    nodes: z.array(legacyWorkflowNodeSchema),
    edges: z.array(workflowEdgeSchema),
});

export type WorkflowDefinition = z.infer<typeof workflowDefinitionSchema>;
export type WorkflowNode = WorkflowDefinition["nodes"][number];
export type WorkflowNodeType = WorkflowNode["type"];
export type WorkflowEditorState = z.infer<typeof workflowEditorStateSchema>;
export type WorkflowValidationPhase = "save" | "publish" | "run";
export type WorkflowNodeAvailability = "active" | "coming_soon";
export type WorkflowNodeOutputType =
    | "statement.rendered"
    | "communication.email.dry_result"
    | "communication.sms.dry_result";
export type WorkflowRecipientRequirement = "email" | "mobile" | "whatsapp";
export type WorkflowCommunicationChannel = "email" | "sms" | "whatsapp";

export type WorkflowValidationIssue = {
    severity: "error" | "warning";
    path: string;
    message: string;
    blocks: WorkflowValidationPhase[];
};

export type WorkflowStatementOutputContract = {
    producedOutputTypes: readonly ["statement.rendered"];
    variableKeys: string[];
    recipientCapabilities: WorkflowRecipientRequirement[];
};

export type WorkflowStatementTemplateCatalogEntry = {
    id: string;
    name: string;
    status: "draft" | "pending_approval" | "published" | "archived";
    requiresStatementPeriod: boolean;
    outputContract: WorkflowStatementOutputContract;
};

export type WorkflowCommunicationTemplateCatalogEntry = {
    id: string;
    name: string;
    requiredVariableKeys: string[];
    recipientRequirement: WorkflowRecipientRequirement;
};

export type WorkflowTemplateCatalog = {
    statementTemplates: WorkflowStatementTemplateCatalogEntry[];
    emailTemplates: WorkflowCommunicationTemplateCatalogEntry[];
    smsTemplates: WorkflowCommunicationTemplateCatalogEntry[];
    whatsappTemplates: WorkflowCommunicationTemplateCatalogEntry[];
};

export type WorkflowNodeRegistryEntry = {
    type: WorkflowNodeType;
    label: string;
    shortLabel: string;
    description: string;
    inputTypes: WorkflowNodeOutputType[];
    outputTypes: WorkflowNodeOutputType[];
    availability: WorkflowNodeAvailability;
};

export const workflowNodeRegistry: Record<WorkflowNodeType, WorkflowNodeRegistryEntry> = {
    "statement.run_template": {
        type: "statement.run_template",
        label: "Statement Template",
        shortLabel: "Statement",
        description: "Execute a statement template and emit normalized statement output for downstream nodes.",
        inputTypes: [],
        outputTypes: ["statement.rendered"],
        availability: "active",
    },
    "communication.email": {
        type: "communication.email",
        label: "Email",
        shortLabel: "Email",
        description: "Render a dummy email communication from normalized statement output.",
        inputTypes: ["statement.rendered"],
        outputTypes: ["communication.email.dry_result"],
        availability: "active",
    },
    "communication.sms": {
        type: "communication.sms",
        label: "SMS",
        shortLabel: "SMS",
        description: "Render a dummy SMS communication from normalized statement output.",
        inputTypes: ["statement.rendered"],
        outputTypes: ["communication.sms.dry_result"],
        availability: "active",
    },
    "communication.whatsapp": {
        type: "communication.whatsapp",
        label: "WhatsApp",
        shortLabel: "WhatsApp",
        description: "Reserved for the future WhatsApp delivery path and currently not executable.",
        inputTypes: ["statement.rendered"],
        outputTypes: [],
        availability: "coming_soon",
    },
};

const defaultNodeLayouts: Record<WorkflowNodeType, { x: number; y: number }> = {
    "statement.run_template": { x: 80, y: 140 },
    "communication.email": { x: 420, y: 140 },
    "communication.sms": { x: 420, y: 280 },
    "communication.whatsapp": { x: 420, y: 420 },
};

const workflowNodeDefaults: Record<WorkflowNodeType, WorkflowNode["config"]> = {
    "statement.run_template": {
        statementTemplateId: null,
    },
    "communication.email": {
        communicationTemplateId: null,
    },
    "communication.sms": {
        communicationTemplateId: null,
    },
    "communication.whatsapp": {},
};

function toSortedUnique(values: Iterable<string>) {
    return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function getCommunicationTemplateCatalog(
    nodeType: Extract<WorkflowNodeType, "communication.email" | "communication.sms" | "communication.whatsapp">,
    catalog: WorkflowTemplateCatalog,
) {
    if (nodeType === "communication.email") {
        return catalog.emailTemplates;
    }

    if (nodeType === "communication.sms") {
        return catalog.smsTemplates;
    }

    return catalog.whatsappTemplates;
}

function getIncomingEdges(definition: WorkflowDefinition, nodeId: string) {
    return definition.edges.filter((edge) => edge.to === nodeId);
}

function getIncomingNodes(definition: WorkflowDefinition, nodeId: string) {
    return getIncomingEdges(definition, nodeId)
        .map((edge) => definition.nodes.find((node) => node.id === edge.from))
        .filter(Boolean) as WorkflowNode[];
}

function getIncomingCount(definition: WorkflowDefinition, nodeId: string) {
    return getIncomingEdges(definition, nodeId).length;
}

function getStatementTemplateEntry(
    node: Extract<WorkflowNode, { type: "statement.run_template" }>,
    catalog: WorkflowTemplateCatalog,
) {
    return node.config.statementTemplateId
        ? catalog.statementTemplates.find((entry) => entry.id === node.config.statementTemplateId) ?? null
        : null;
}

function getNodeOutputContract(
    node: WorkflowNode,
    definition: WorkflowDefinition,
    catalog: WorkflowTemplateCatalog,
): WorkflowStatementOutputContract | null {
    if (node.type !== "statement.run_template") {
        return null;
    }

    const template = getStatementTemplateEntry(node, catalog);
    if (!template) {
        return null;
    }

    return template.outputContract;
}

export function getWorkflowNodeDisplayLabel(node: WorkflowNode) {
    return workflowNodeRegistry[node.type].label;
}

export function getWorkflowNodeShortLabel(type: WorkflowNodeType) {
    return workflowNodeRegistry[type].shortLabel;
}

export function getWorkflowNodeDescription(node: WorkflowNode) {
    return workflowNodeRegistry[node.type].description;
}

export function isCommunicationWorkflowNode(
    node: WorkflowNode,
): node is Extract<WorkflowNode, { type: "communication.email" | "communication.sms" | "communication.whatsapp" }> {
    return node.type.startsWith("communication.");
}

export function getWorkflowNodeChannel(node: Extract<WorkflowNode, { type: "communication.email" | "communication.sms" | "communication.whatsapp" }>) {
    if (node.type === "communication.email") {
        return "email";
    }

    if (node.type === "communication.sms") {
        return "sms";
    }

    return "whatsapp";
}

export function getWorkflowNodeRegistryEntry(type: WorkflowNodeType) {
    return workflowNodeRegistry[type];
}

export function getDefaultWorkflowNodeConfig(type: WorkflowNodeType) {
    return workflowNodeDefaults[type];
}

export function isWorkflowConnectionAllowed(
    fromNode: WorkflowNode,
    toNode: WorkflowNode,
) {
    if (fromNode.id === toNode.id) {
        return false;
    }

    if (isCommunicationWorkflowNode(fromNode)) {
        return false;
    }

    if (toNode.type === "statement.run_template") {
        return false;
    }

    const fromEntry = workflowNodeRegistry[fromNode.type];
    const toEntry = workflowNodeRegistry[toNode.type];
    return fromEntry.outputTypes.some((outputType) => toEntry.inputTypes.includes(outputType));
}

export function createDefaultWorkflowDefinition(): WorkflowDefinition {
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
                    statementTemplateId: null,
                },
            },
            {
                id: "email_1",
                type: "communication.email",
                config: {
                    communicationTemplateId: null,
                },
            },
            {
                id: "sms_1",
                type: "communication.sms",
                config: {
                    communicationTemplateId: null,
                },
            },
        ],
        edges: [
            {
                from: "statement_1",
                to: "email_1",
            },
            {
                from: "statement_1",
                to: "sms_1",
            },
        ],
    };
}

export function createDefaultWorkflowEditorState(definition: WorkflowDefinition = createDefaultWorkflowDefinition()): WorkflowEditorState {
    const nodeLayout = Object.fromEntries(
        definition.nodes.map((node, index) => {
            const defaults = defaultNodeLayouts[node.type];
            return [
                node.id,
                {
                    x: defaults.x,
                    y: defaults.y + index * 24,
                },
            ];
        }),
    );

    return {
        viewport: {
            x: 0,
            y: 0,
            zoom: 1,
        },
        nodeLayout,
    };
}

export function parseWorkflowDefinition(input: unknown) {
    return workflowDefinitionSchema.safeParse(input);
}

export function parseWorkflowEditorState(input: unknown) {
    return workflowEditorStateSchema.safeParse(input);
}

function migrateLegacyWorkflowDefinition(input: z.infer<typeof legacyWorkflowDefinitionSchema>): WorkflowDefinition {
    return {
        schemaVersion: 2,
        trigger: input.trigger,
        inputs: input.inputs,
        nodes: input.nodes.map((node) => {
            if (node.type === "statement.run_template") {
                return node;
            }

            if (node.config.channel === "email") {
                return {
                    id: node.id,
                    type: "communication.email" as const,
                    config: {
                        communicationTemplateId: node.config.communicationTemplateId,
                    },
                };
            }

            if (node.config.channel === "sms") {
                return {
                    id: node.id,
                    type: "communication.sms" as const,
                    config: {
                        communicationTemplateId: node.config.communicationTemplateId,
                    },
                };
            }

            if (node.config.channel === "whatsapp") {
                return {
                    id: node.id,
                    type: "communication.whatsapp" as const,
                    config: {
                        communicationTemplateId: node.config.communicationTemplateId,
                    },
                };
            }

            return {
                id: node.id,
                type: "communication.whatsapp" as const,
                config: {
                    communicationTemplateId: node.config.communicationTemplateId,
                    migrationIssue: `Unsupported legacy communication channel "${node.config.channel}".`,
                },
            };
        }),
        edges: input.edges,
    };
}

export function migrateWorkflowDefinition(input: unknown) {
    const parsed = workflowDefinitionSchema.safeParse(input);
    if (parsed.success) {
        return parsed.data;
    }

    const legacyParsed = legacyWorkflowDefinitionSchema.safeParse(input);
    if (legacyParsed.success) {
        return migrateLegacyWorkflowDefinition(legacyParsed.data);
    }

    return createDefaultWorkflowDefinition();
}

export function migrateWorkflowEditorState(input: unknown, definition: WorkflowDefinition) {
    const parsed = workflowEditorStateSchema.safeParse(input);
    if (!parsed.success) {
        return createDefaultWorkflowEditorState(definition);
    }

    const defaultState = createDefaultWorkflowEditorState(definition);
    return {
        viewport: parsed.data.viewport,
        nodeLayout: {
            ...defaultState.nodeLayout,
            ...parsed.data.nodeLayout,
        },
    };
}

export function createNodeId(type: WorkflowNodeType, existingNodes: WorkflowNode[]) {
    const prefix = type === "statement.run_template"
        ? "statement"
        : type === "communication.email"
            ? "email"
            : type === "communication.sms"
                ? "sms"
                : "whatsapp";
    let index = existingNodes.filter((node) => node.type === type).length + 1;
    let candidate = `${prefix}_${index}`;

    while (existingNodes.some((node) => node.id === candidate)) {
        index += 1;
        candidate = `${prefix}_${index}`;
    }

    return candidate;
}

function issue(
    severity: WorkflowValidationIssue["severity"],
    path: string,
    message: string,
    blocks: WorkflowValidationPhase[],
): WorkflowValidationIssue {
    return {
        severity,
        path,
        message,
        blocks,
    };
}

function validateStatementNode(
    definition: WorkflowDefinition,
    node: Extract<WorkflowNode, { type: "statement.run_template" }>,
    catalog: WorkflowTemplateCatalog,
): WorkflowValidationIssue[] {
    const issues: WorkflowValidationIssue[] = [];

    if (!node.config.statementTemplateId) {
        issues.push(issue(
            "error",
            `nodes.${node.id}.config.statementTemplateId`,
            "Select a published statement template.",
            ["save", "publish", "run"],
        ));
        return issues;
    }

    const template = catalog.statementTemplates.find((entry) => entry.id === node.config.statementTemplateId);
    if (!template) {
        issues.push(issue(
            "error",
            `nodes.${node.id}.config.statementTemplateId`,
            "The selected statement template no longer exists.",
            ["save", "publish", "run"],
        ));
        return issues;
    }

    if (template.status !== "published") {
        issues.push(issue(
            "error",
            `nodes.${node.id}.config.statementTemplateId`,
            "Workflow nodes can reference published statement templates only.",
            ["save", "publish", "run"],
        ));
    }

    if (template.requiresStatementPeriod && definition.inputs.statementPeriod.strategy === "custom_range") {
        issues.push(issue(
            "error",
            "inputs.statementPeriod.strategy",
            "Custom range is not executable yet for statement templates that require a statement period.",
            ["save", "publish", "run"],
        ));
    }

    return issues;
}

function validateCommunicationNode(
    definition: WorkflowDefinition,
    node: Extract<WorkflowNode, { type: "communication.email" | "communication.sms" | "communication.whatsapp" }>,
    catalog: WorkflowTemplateCatalog,
): WorkflowValidationIssue[] {
    const issues: WorkflowValidationIssue[] = [];
    const channel = getWorkflowNodeChannel(node);
    const registryEntry = workflowNodeRegistry[node.type];
    const templateOptions = getCommunicationTemplateCatalog(node.type, catalog);
    const incomingNodes = getIncomingNodes(definition, node.id);

    if (node.config.migrationIssue) {
        issues.push(issue(
            "error",
            `nodes.${node.id}.config.migrationIssue`,
            node.config.migrationIssue,
            ["save", "publish", "run"],
        ));
    }

    if (getIncomingCount(definition, node.id) === 0) {
        issues.push(issue(
            "error",
            `nodes.${node.id}`,
            `${registryEntry.label} nodes need an upstream statement output.`,
            ["save", "publish", "run"],
        ));
    }

    if (registryEntry.availability === "coming_soon") {
        issues.push(issue(
            "warning",
            `nodes.${node.id}`,
            "WhatsApp is marked coming soon and cannot be published or executed yet.",
            ["publish", "run"],
        ));
    }

    if (registryEntry.availability !== "coming_soon" && !node.config.communicationTemplateId) {
        issues.push(issue(
            "error",
            `nodes.${node.id}.config.communicationTemplateId`,
            `Select a ${channel} communication template.`,
            ["save", "publish", "run"],
        ));
        return issues;
    }

    if (!node.config.communicationTemplateId) {
        return issues;
    }

    const template = templateOptions.find((entry) => entry.id === node.config.communicationTemplateId);
    if (!template) {
        issues.push(issue(
            "error",
            `nodes.${node.id}.config.communicationTemplateId`,
            "The selected communication template no longer exists.",
            ["save", "publish", "run"],
        ));
        return issues;
    }

    const statementInputs = incomingNodes
        .map((incomingNode) => getNodeOutputContract(incomingNode, definition, catalog))
        .filter(Boolean) as WorkflowStatementOutputContract[];

    if (statementInputs.length === 0) {
        return issues;
    }

    const availableVariableKeys = toSortedUnique(statementInputs.flatMap((contract) => contract.variableKeys));
    const availableRecipientCapabilities = new Set(statementInputs.flatMap((contract) => contract.recipientCapabilities));
    const missingVariableKeys = template.requiredVariableKeys.filter((key) => !availableVariableKeys.includes(key));

    if (missingVariableKeys.length > 0) {
        issues.push(issue(
            "error",
            `nodes.${node.id}.config.communicationTemplateId`,
            `The selected ${channel} template requires unsupported variables: ${missingVariableKeys.join(", ")}.`,
            ["publish", "run"],
        ));
    }

    if (!availableRecipientCapabilities.has(template.recipientRequirement)) {
        const requirementLabel = template.recipientRequirement === "email"
            ? "email"
            : template.recipientRequirement === "mobile"
                ? "mobile"
                : "WhatsApp";
        issues.push(issue(
            "error",
            `nodes.${node.id}.recipientRequirement`,
            `The upstream statement output does not expose ${requirementLabel} recipient data required by this ${channel} template.`,
            ["publish", "run"],
        ));
    }

    return issues;
}

export function validateWorkflowDefinition(definition: WorkflowDefinition, catalog: WorkflowTemplateCatalog): WorkflowValidationIssue[] {
    const issues: WorkflowValidationIssue[] = [];
    const nodeIds = new Set<string>();

    for (const node of definition.nodes) {
        if (nodeIds.has(node.id)) {
            issues.push(issue(
                "error",
                `nodes.${node.id}`,
                `Duplicate node id "${node.id}".`,
                ["save", "publish", "run"],
            ));
            continue;
        }

        nodeIds.add(node.id);

        if (node.type === "statement.run_template") {
            issues.push(...validateStatementNode(definition, node, catalog));
            continue;
        }

        issues.push(...validateCommunicationNode(definition, node, catalog));
    }

    for (const edge of definition.edges) {
        const fromNode = definition.nodes.find((node) => node.id === edge.from);
        const toNode = definition.nodes.find((node) => node.id === edge.to);

        if (!fromNode || !toNode) {
            issues.push(issue(
                "error",
                `edges.${edge.from}-${edge.to}`,
                "Every edge must reference existing nodes.",
                ["save", "publish", "run"],
            ));
            continue;
        }

        if (fromNode.id === toNode.id) {
            issues.push(issue(
                "error",
                `edges.${edge.from}-${edge.to}`,
                "Self-referencing edges are not supported.",
                ["save", "publish", "run"],
            ));
            continue;
        }

        const sharesCompatibleType = isWorkflowConnectionAllowed(fromNode, toNode);
        const fromEntry = workflowNodeRegistry[fromNode.type];
        const toEntry = workflowNodeRegistry[toNode.type];

        if (!sharesCompatibleType) {
            issues.push(issue(
                "error",
                `edges.${edge.from}-${edge.to}`,
                `${fromEntry.label} cannot connect to ${toEntry.label}.`,
                ["save", "publish", "run"],
            ));
        }
    }

    const roots = definition.nodes.filter((node) => getIncomingCount(definition, node.id) === 0);
    if (roots.length === 0) {
        issues.push(issue(
            "error",
            "graph",
            "Add at least one root node to make the workflow executable.",
            ["save", "publish", "run"],
        ));
    }

    if (roots.some((node) => node.type !== "statement.run_template")) {
        issues.push(issue(
            "error",
            "graph",
            "Workflows must start from a statement template node.",
            ["save", "publish", "run"],
        ));
    }

    if (!definition.nodes.some((node) => node.type === "statement.run_template")) {
        issues.push(issue(
            "error",
            "nodes",
            "Add at least one statement template node.",
            ["save", "publish", "run"],
        ));
    }

    if (definition.inputs.statementPeriod.strategy === "custom_range") {
        issues.push(issue(
            "warning",
            "inputs.statementPeriod.strategy",
            "Custom range is reserved for future runtime inputs. Published workflows should prefer calendar strategies.",
            [],
        ));
    }

    return issues;
}

export function getWorkflowBlockingIssues(
    definition: WorkflowDefinition,
    catalog: WorkflowTemplateCatalog,
    phase: WorkflowValidationPhase,
) {
    return validateWorkflowDefinition(definition, catalog).filter((item) => item.blocks.includes(phase));
}

export function planWorkflowExecution(definition: WorkflowDefinition) {
    const adjacency = new Map<string, string[]>();
    const incomingCounts = new Map<string, number>();

    for (const node of definition.nodes) {
        adjacency.set(node.id, []);
        incomingCounts.set(node.id, 0);
    }

    for (const edge of definition.edges) {
        adjacency.get(edge.from)?.push(edge.to);
        incomingCounts.set(edge.to, (incomingCounts.get(edge.to) ?? 0) + 1);
    }

    const queue = definition.nodes
        .filter((node) => (incomingCounts.get(node.id) ?? 0) === 0)
        .map((node) => node.id);
    const orderedNodeIds: string[] = [];

    while (queue.length > 0) {
        const current = queue.shift();
        if (!current) {
            continue;
        }

        orderedNodeIds.push(current);
        for (const childId of adjacency.get(current) ?? []) {
            const nextCount = (incomingCounts.get(childId) ?? 0) - 1;
            incomingCounts.set(childId, nextCount);
            if (nextCount === 0) {
                queue.push(childId);
            }
        }
    }

    const hasCycle = orderedNodeIds.length !== definition.nodes.length;
    return {
        hasCycle,
        nodeOrder: orderedNodeIds
            .map((nodeId) => definition.nodes.find((node) => node.id === nodeId))
            .filter(Boolean) as WorkflowNode[],
    };
}

export { workflowNodeDefaults };
