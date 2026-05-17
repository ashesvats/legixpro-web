import { prisma } from '@/lib/prisma';
import type { EmailTemplateCustomerDataInput, EmailTemplateRenderResult, EmailTemplateTemplateDataInput } from '@/lib/email-templates/render';
import { renderEmailTemplateSource } from '@/lib/email-templates/render';
import { normalizeEmailTemplateTemplateVariables } from '@/lib/email-templates/variables';

export async function renderStoredEmailTemplate(input: {
  templateId: string;
  customerData: EmailTemplateCustomerDataInput;
  templateData?: EmailTemplateTemplateDataInput;
}): Promise<EmailTemplateRenderResult | null> {
  const template = await prisma.emailTemplate.findUnique({
    where: {
      id: input.templateId,
    },
    select: {
      subject: true,
      mjml: true,
      templateVariables: true,
    },
  });

  if (!template) {
    return null;
  }

  return await renderEmailTemplateSource({
    subject: template.subject,
    mjml: template.mjml,
    customerData: input.customerData,
    templateVariables: normalizeEmailTemplateTemplateVariables(template.templateVariables),
    templateData: input.templateData,
  });
}