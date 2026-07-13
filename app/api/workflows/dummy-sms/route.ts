import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";
import { recordDummySmsDelivery } from "@/lib/workflows/dummy-delivery";

export async function POST(request: Request): Promise<NextResponse> {
    await requireAccessPolicy(ACCESS_POLICIES.actions.workflowsWrite);

    try {
        const body = await request.json();
        const response = await recordDummySmsDelivery(body);
        return NextResponse.json(response, { status: 200 });
    } catch (error) {
        if (error instanceof ZodError) {
            return NextResponse.json({
                error: error.issues[0]?.message ?? "Invalid dummy SMS request.",
            }, { status: 400 });
        }

        return NextResponse.json({
            error: error instanceof Error ? error.message : "Dummy SMS processing failed.",
        }, { status: 500 });
    }
}
