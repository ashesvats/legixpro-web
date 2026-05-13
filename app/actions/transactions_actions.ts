'use server';

import { z } from "zod";
import { ForbiddenError, requireAccessPolicy } from "@/lib/auth";
import { ACCESS_POLICIES } from "@/lib/rbac/policies";

const transferSchema = z.object({
  fromAccountId: z.string().trim().min(1),
  toAccountId: z.string().trim().min(1),
  amount: z.coerce.number().positive(),
  note: z.string().trim().max(255).optional(),
});

export type TransferMoneyResponse =
  | { success: true }
  | { success: false; error: string };

export async function transferMoney(formData: FormData): Promise<TransferMoneyResponse> {
  const parsed = transferSchema.safeParse({
    fromAccountId: formData.get("fromAccountId"),
    toAccountId: formData.get("toAccountId"),
    amount: formData.get("amount"),
    note: formData.get("note"),
  });

  if (!parsed.success) {
    return { success: false, error: "Invalid transfer request" };
  }

  try {
    const session = await requireAccessPolicy(ACCESS_POLICIES.actions.transferMoney);

    console.info("Transfer initiated by user", {
      userId: session.user.id,
      email: session.user.email,
    });

    return { success: true };
  } catch (error) {
    if (error instanceof ForbiddenError) {
      return { success: false, error: "Forbidden" };
    }

    throw error;
  }
}
