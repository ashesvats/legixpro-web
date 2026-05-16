import { prisma } from '@/lib/prisma';
import type { EmailTemplateCustomerDataInput, EmailTemplateRenderResult } from '@/lib/email-templates/render';
import { renderEmailTemplateSource } from '@/lib/email-templates/render';

export async function renderStoredEmailTemplate(input: {
  templateId: string;
  customerData: EmailTemplateCustomerDataInput;
}): Promise<EmailTemplateRenderResult | null> {
  const template = await prisma.emailTemplate.findUnique({
    where: {
      id: input.templateId,
    },
    select: {
      subject: true,
      mjml: true,
    },
  });

  if (!template) {
    return null;
  }

  return await renderEmailTemplateSource({
    subject: template.subject,
    mjml: template.mjml,
    customerData: input.customerData,
  });
}