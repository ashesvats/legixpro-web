"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Database01Icon } from "@hugeicons/core-free-icons";
import { createTemplate } from "@/app/actions/template_actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DataSourceConfigurationPanel } from "@/components/data-source-configuration";

type StatementTemplateCreateClientProps = {
    initialDataSource: string;
};

function parseLabelsInput(raw: string): string[] {
    const labels = raw
        .split(",")
        .map((label) => label.trim())
        .filter((label) => label.length > 0);

    return [...new Set(labels)];
}

export function StatementTemplateCreateClient({ initialDataSource }: StatementTemplateCreateClientProps) {
    const router = useRouter();
    const [name, setName] = useState("");
    const [labelsInput, setLabelsInput] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isCreating, setIsCreating] = useState(false);

    const labels = useMemo(() => parseLabelsInput(labelsInput), [labelsInput]);

    const createStatementTemplate = async (nextDataSource: string) => {
        setError(null);

        if (!name.trim()) {
            const message = "Statement template name is required.";
            setError(message);
            toast.error("Template not created", { description: message });
            return false;
        }

        if (labels.length === 0) {
            const message = "Add at least one label before creating the statement template.";
            setError(message);
            toast.error("Template not created", { description: message });
            return false;
        }

        setIsCreating(true);
        try {
            const response = await createTemplate({
                name,
                labels,
                dataSource: nextDataSource,
            });

            if (!response.success) {
                setError(response.error);
                toast.error("Template not created", { description: response.error });
                return false;
            }

            toast.success("Statement template created");
            router.push(`/statement-template/${response.data.id}/edit?v=${response.data.version}`);
            return true;
        } finally {
            setIsCreating(false);
        }
    };

    return (
        <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <HugeiconsIcon icon={Database01Icon} />
                    Statement Template Setup
                </div>
                <h1 className="text-2xl font-semibold text-foreground">Create Statement Template</h1>
                <p className="text-sm text-muted-foreground">
                    Define the template metadata, validate its source files, and then create the draft.
                </p>
            </div>

            <Card className="rounded-lg" size="sm">
                <CardHeader className="border-b">
                    <CardTitle>Template Details</CardTitle>
                    <CardDescription>Name and labels classify this statement template before authoring begins.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="statement-template-name">Name</Label>
                        <Input
                            id="statement-template-name"
                            placeholder="ICICI Monthly Statement"
                            value={name}
                            aria-invalid={Boolean(error && !name.trim())}
                            onChange={(event) => setName(event.target.value)}
                        />
                    </div>
                    <div className="flex flex-col gap-2">
                        <Label htmlFor="statement-template-labels">Labels</Label>
                        <Input
                            id="statement-template-labels"
                            placeholder="savings, monthly, retail"
                            value={labelsInput}
                            aria-invalid={Boolean(error && labels.length === 0)}
                            onChange={(event) => setLabelsInput(event.target.value)}
                        />
                        <p className="text-xs text-muted-foreground">Comma-separated labels. Example: monthly, corporate, premium</p>
                    </div>
                </CardContent>
            </Card>

            {error ? (
                <Alert variant="destructive">
                    <AlertTitle>Creation failed</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            ) : null}

            <DataSourceConfigurationPanel
                dataSource={initialDataSource}
                readOnly={false}
                isSaving={isCreating}
                primaryActionLabel="Create Statement Template"
                savingActionLabel="Creating..."
                successMessage="Statement template draft created."
                onSaveConfiguration={createStatementTemplate}
            />
        </div>
    );
}