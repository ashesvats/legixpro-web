import type { EmailTemplateCustomerDataInput } from '@/lib/email-templates/render';
import type { EmailTemplateTemplateVariableDefinition } from '@/lib/email-templates/variables';

export type EmailTemplatePreviewState = {
    subject: string;
    html: string;
    variableKeys: string[];
};

export type EmailTemplatePreviewCustomer = EmailTemplateCustomerDataInput & {
    id: string;
    uid: string;
    fullName: string;
    email: string | null;
};

export type EmailTemplateTemplateVariableDraft = EmailTemplateTemplateVariableDefinition;
