'use client';

import { TemplateEditor } from '@/components/template-editor';
import type { Template } from '@/components/template-editor';
import { nanoid } from 'nanoid';

// ─── Mock bank statement template ────────────────────────────────────────────

const TEMPLATE_ID = 'tmpl_demo_bank_stmt';
const PAGE_ID = 'page_001';

function makeId(prefix: string) {
    return `${prefix}_${nanoid(6)}`;
}

const now = new Date().toISOString();

const mockTemplate: Template = {
    id: TEMPLATE_ID,
    name: 'Demo Bank Statement',
    description: 'A sample bank account statement template',
    type: 'bank_statement',
    status: 'draft',
    currentVersion: '1.2',
    versionNumber: 2,
    createdAt: now,
    updatedAt: now,
    versionHistory: [],
    approval: undefined,
    globalVariables: [
        { key: 'bank_name', label: 'Bank Name', type: 'text', defaultValue: 'Demo Bank Ltd.', description: 'Official bank name' },
        { key: 'bank_address', label: 'Bank Address', type: 'text', defaultValue: '123 Finance Street, Mumbai 400001', description: '' },
        { key: 'bank_phone', label: 'Bank Phone', type: 'text', defaultValue: 'Phone: 1800-123-4567', description: '' },
        { key: 'bank_email', label: 'Bank Email', type: 'text', defaultValue: 'Email: support@demobank.com', description: '' },
        { key: 'footer_text', label: 'Footer Text', type: 'text', defaultValue: 'Thank you for banking with us.', description: '' },
    ],
    transforms: [],
    pages: [
        {
            id: PAGE_ID,
            name: 'Page 1',
            order: 0,
            margins: { top: 32, right: 40, bottom: 32, left: 40 },
            components: [
                // ── Header row: Logo + Bank info ──
                {
                    id: makeId('cmp'),
                    type: 'row',
                    order: 0,
                    styles: [],
                    props: { gap: '12px', align: 'start', justify: 'between' },
                    children: [
                        {
                            id: makeId('cmp'),
                            type: 'column',
                            order: 0,
                            styles: [],
                            props: { span: 4 },
                            children: [
                                {
                                    id: makeId('cmp'),
                                    type: 'image',
                                    order: 0,
                                    styles: [],
                                    props: { width: '60px', height: '60px', alt: 'Bank Logo', objectFit: 'contain' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'text',
                                    order: 1,
                                    styles: [],
                                    props: { content: 'Demo Bank', fontSize: '20px', fontWeight: 'bold', color: '#1a3a6b' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'text',
                                    order: 2,
                                    styles: [],
                                    props: { content: 'Your Trust. Our Commitment.', fontSize: '11px', color: '#1a6b3a', italic: true },
                                },
                            ],
                        },
                        {
                            id: makeId('cmp'),
                            type: 'column',
                            order: 1,
                            styles: [],
                            props: { span: 5 },
                            children: [
                                {
                                    id: makeId('cmp'),
                                    type: 'text',
                                    order: 0,
                                    styles: [],
                                    props: { content: '{{bank_name}}', align: 'right', fontWeight: 'semibold', fontSize: '12px' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'text',
                                    order: 1,
                                    styles: [],
                                    props: { content: '{{bank_address}}', align: 'right', fontSize: '11px', color: '#555' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'text',
                                    order: 2,
                                    styles: [],
                                    props: { content: '{{bank_phone}}', align: 'right', fontSize: '11px', color: '#555' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'text',
                                    order: 3,
                                    styles: [],
                                    props: { content: '{{bank_email}}', align: 'right', fontSize: '11px', color: '#555' },
                                },
                            ],
                        },
                    ],
                },
                // ── Divider ──
                {
                    id: makeId('cmp'),
                    type: 'divider',
                    order: 1,
                    styles: [],
                    props: { thickness: 2, color: '#1a3a6b', style: 'solid', margin: '8px 0' },
                },
                // ── Account Statement title ──
                {
                    id: makeId('cmp'),
                    type: 'text',
                    order: 2,
                    styles: [],
                    props: { content: 'ACCOUNT STATEMENT', align: 'center', fontSize: '16px', fontWeight: 'bold', color: '#1a3a6b' },
                },
                {
                    id: makeId('cmp'),
                    type: 'text',
                    order: 3,
                    styles: [],
                    props: { content: '{{statement_period}}', align: 'center', fontSize: '11px', color: '#2563eb' },
                },
                // ── Customer Information section ──
                {
                    id: makeId('cmp'),
                    type: 'section',
                    order: 4,
                    styles: [],
                    props: { label: 'CUSTOMER INFORMATION', labelColor: '#2563eb', bordered: true, padding: '10px' },
                    children: [
                        {
                            id: makeId('cmp'),
                            type: 'grid',
                            order: 0,
                            styles: [],
                            props: { columns: 2, gap: '8px' },
                            children: [
                                {
                                    id: makeId('cmp'),
                                    type: 'field',
                                    order: 0,
                                    styles: [],
                                    props: { label: 'Customer Name', fieldKey: 'customer_name', inline: true, labelWidth: '110px' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'field',
                                    order: 1,
                                    styles: [],
                                    props: { label: 'Address', fieldKey: 'customer_address', inline: true, labelWidth: '60px' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'field',
                                    order: 2,
                                    styles: [],
                                    props: { label: 'Account Number', fieldKey: 'account_number', inline: true, labelWidth: '110px' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'field',
                                    order: 3,
                                    styles: [],
                                    props: { label: 'City, State, PIN', fieldKey: 'customer_city_state', inline: true, labelWidth: '60px' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'field',
                                    order: 4,
                                    styles: [],
                                    props: { label: 'Account Type', fieldKey: 'account_type', inline: true, labelWidth: '110px' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'field',
                                    order: 5,
                                    styles: [],
                                    props: { label: 'Email', fieldKey: 'customer_email', inline: true, labelWidth: '60px' },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'field',
                                    order: 6,
                                    styles: [],
                                    props: { label: 'Branch', fieldKey: 'branch_name', inline: true, labelWidth: '110px' },
                                },
                            ],
                        },
                    ],
                },
                // ── Transaction Details section ──
                {
                    id: makeId('cmp'),
                    type: 'section',
                    order: 5,
                    styles: [],
                    props: { label: 'TRANSACTION DETAILS', labelColor: '#2563eb', bordered: true, padding: '10px' },
                    children: [
                        {
                            id: makeId('cmp'),
                            type: 'table',
                            order: 0,
                            styles: [],
                            props: {
                                dataSourceKey: 'transactions',
                                showHeader: true,
                                bordered: true,
                                striped: false,
                                compact: false,
                                columns: [
                                    { key: 'txn_date', label: 'Date', width: '80px' },
                                    { key: 'txn_description', label: 'Description' },
                                    { key: 'txn_reference', label: 'Reference No.', width: '90px' },
                                    { key: 'txn_deposit', label: 'Deposit (₹)', width: '80px', align: 'right' },
                                    { key: 'txn_withdrawal', label: 'Withdrawal (₹)', width: '90px', align: 'right' },
                                    { key: 'txn_balance', label: 'Balance (₹)', width: '80px', align: 'right' },
                                ],
                            },
                        },
                    ],
                },
                // ── Summary section ──
                {
                    id: makeId('cmp'),
                    type: 'section',
                    order: 6,
                    styles: [],
                    props: { label: 'SUMMARY', labelColor: '#2563eb', bordered: true, padding: '10px' },
                    children: [
                        {
                            id: makeId('cmp'),
                            type: 'row',
                            order: 0,
                            styles: [],
                            props: { gap: '16px', align: 'start' },
                            children: [
                                {
                                    id: makeId('cmp'),
                                    type: 'summary',
                                    order: 0,
                                    styles: [],
                                    props: {
                                        bordered: false,
                                        items: [
                                            { label: 'Opening Balance', fieldKey: 'opening_balance' },
                                            { label: 'Total Deposits', fieldKey: 'total_deposits' },
                                            { label: 'Total Withdrawals', fieldKey: 'total_withdrawals' },
                                        ],
                                    },
                                },
                                {
                                    id: makeId('cmp'),
                                    type: 'summary',
                                    order: 1,
                                    styles: [],
                                    props: {
                                        bordered: true,
                                        items: [
                                            { label: 'Closing Balance', fieldKey: 'closing_balance', highlight: true, bold: true },
                                        ],
                                    },
                                },
                            ],
                        },
                    ],
                },
                // ── Footer ──
                {
                    id: makeId('cmp'),
                    type: 'spacer',
                    order: 7,
                    styles: [],
                    props: { height: '16px' },
                },
                {
                    id: makeId('cmp'),
                    type: 'divider',
                    order: 8,
                    styles: [],
                    props: { thickness: 1, color: '#e5e7eb', style: 'solid' },
                },
                {
                    id: makeId('cmp'),
                    type: 'row',
                    order: 9,
                    styles: [],
                    props: { gap: '8px', justify: 'between', align: 'center' },
                    children: [
                        {
                            id: makeId('cmp'),
                            type: 'text',
                            order: 0,
                            styles: [],
                            props: { content: '{{footer_text}}\nThis is a system generated statement and does not require signature.', fontSize: '10px', color: '#888' },
                        },
                        {
                            id: makeId('cmp'),
                            type: 'text',
                            order: 1,
                            styles: [],
                            props: { content: 'Page {{page_number}} of {{total_pages}}', fontSize: '10px', color: '#888', align: 'right' },
                        },
                    ],
                },
            ],
        },
    ],
};

// ─── Mock runtime data ────────────────────────────────────────────────────────

const mockData: Record<string, unknown> = {
    statement_period: 'Statement Period: 01 Apr 2026 – 30 Apr 2026',
    customer_name: 'Ramesh Kumar',
    customer_address: '42 MG Road, Bengaluru',
    account_number: '****-****-4523',
    customer_city_state: 'Bengaluru, KA, 560001',
    account_type: 'Savings Account',
    customer_email: 'ramesh@example.com',
    branch_name: 'Bengaluru Main Branch',
    opening_balance: '₹12,500.00',
    total_deposits: '₹45,200.00',
    total_withdrawals: '₹38,000.00',
    closing_balance: '₹19,700.00',
    page_number: '1',
    total_pages: '2',
    transactions: [
        { txn_date: '01 Apr', txn_description: 'Opening Balance', txn_reference: '-', txn_deposit: '', txn_withdrawal: '', txn_balance: '12,500.00' },
        { txn_date: '03 Apr', txn_description: 'NEFT from Employer', txn_reference: 'NEFT20240403', txn_deposit: '40,000.00', txn_withdrawal: '', txn_balance: '52,500.00' },
        { txn_date: '10 Apr', txn_description: 'EMI Auto-debit', txn_reference: 'EMI2024APR', txn_deposit: '', txn_withdrawal: '25,000.00', txn_balance: '27,500.00' },
        { txn_date: '15 Apr', txn_description: 'UPI - Grocery', txn_reference: 'UPI0415001', txn_deposit: '', txn_withdrawal: '3,000.00', txn_balance: '24,500.00' },
        { txn_date: '20 Apr', txn_description: 'Salary Credit', txn_reference: 'SAL0420', txn_deposit: '5,200.00', txn_withdrawal: '', txn_balance: '29,700.00' },
        { txn_date: '28 Apr', txn_description: 'UPI - Utility Bill', txn_reference: 'UPI0428003', txn_deposit: '', txn_withdrawal: '10,000.00', txn_balance: '19,700.00' },
    ],
};

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function TemplatePage() {
    return (
        <TemplateEditor
            initialTemplate={mockTemplate}
            data={mockData}
            onSave={(t) => console.log('Template saved:', t.id, t.currentVersion)}
            onPreview={(t) => console.log('Preview:', t.id)}
        />
    );
}
