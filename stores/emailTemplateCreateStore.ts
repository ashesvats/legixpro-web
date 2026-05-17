import { create } from 'zustand';
import type {
    EmailTemplatePreviewCustomer,
    EmailTemplatePreviewState,
    EmailTemplateTemplateVariableDraft,
} from '@/components/email-templates/email-template-create.types';

type EmailTemplateCreateStoreInit = {
    templateId: string | null;
    name: string;
    subject: string;
    mjml: string;
    templateVariables: EmailTemplateTemplateVariableDraft[];
    selectedCustomer: EmailTemplatePreviewCustomer;
    preview: EmailTemplatePreviewState;
};

type EmailTemplateCreateStoreState = EmailTemplateCreateStoreInit & {
    activeTab: 'designer' | 'template-variables' | 'preview';
    error: string | null;
    initialize: (payload: EmailTemplateCreateStoreInit) => void;
    setName: (name: string) => void;
    setSubject: (subject: string) => void;
    setMjml: (mjml: string) => void;
    setTemplateVariables: (templateVariables: EmailTemplateTemplateVariableDraft[]) => void;
    setSelectedCustomer: (customer: EmailTemplatePreviewCustomer) => void;
    setPreview: (preview: EmailTemplatePreviewState) => void;
    setActiveTab: (activeTab: 'designer' | 'template-variables' | 'preview') => void;
    setError: (error: string | null) => void;
};

const emptyPreviewCustomer: EmailTemplatePreviewCustomer = {
    id: 'sample-customer-id',
    uid: 'CUST-100245',
    firstName: 'Aarav',
    lastName: 'Sharma',
    fullName: 'Aarav Sharma',
    mobile: '+91 98765 43210',
    whatsapp: '+91 98765 43210',
    email: 'aarav@example.com',
    whatsappOpted: false,
    mobileOpted: true,
    emailOpted: true,
    deliveryOpted: true,
    source: 'monthly-import',
    createdAt: '2026-05-17T10:30:00.000Z',
    updatedAt: '2026-05-17T10:45:00.000Z',
    metadata: {},
    labels: [],
};

const initialState: EmailTemplateCreateStoreInit & Pick<EmailTemplateCreateStoreState, 'activeTab' | 'error'> = {
    templateId: null,
    name: '',
    subject: '',
    mjml: '',
    templateVariables: [],
    selectedCustomer: emptyPreviewCustomer,
    preview: {
        subject: '',
        html: '',
        variableKeys: [],
    },
    activeTab: 'designer',
    error: null,
};

export const useEmailTemplateCreateStore = create<EmailTemplateCreateStoreState>((set) => ({
    ...initialState,
    initialize: (payload) => set({ ...initialState, ...payload }),
    setName: (name) => set({ name }),
    setSubject: (subject) => set({ subject }),
    setMjml: (mjml) => set({ mjml }),
    setTemplateVariables: (templateVariables) => set({ templateVariables }),
    setSelectedCustomer: (selectedCustomer) => set({ selectedCustomer }),
    setPreview: (preview) => set({ preview }),
    setActiveTab: (activeTab) => set({ activeTab }),
    setError: (error) => set({ error }),
}));
