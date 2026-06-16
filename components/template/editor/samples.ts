import { buildSampleStatementData } from '@/config/template-fields';

export const blankTemplate = `<Page id="statement-page-1" size="A4" margin="20mm">
  <Section title="Statement Template">
    <Text style="text-base">Start building your statement layout here.</Text>
  </Section>
</Page>`;

export const sampleTemplate = `<Page id="statement-page-1" size="A4" margin="20mm">
  <Header>
    <Row justify="space-between" align="start">
      <Column gap="1">
        <Text style="text-2xl font-bold text-primary">Demo Bank</Text>
        <Text style="text-sm text-muted">Your Trusted Banking Partner</Text>
      </Column>
      <Column align="end" gap="1">
        <Text style="text-sm font-semibold">Demo Bank Ltd.</Text>
        <Text style="text-xs text-muted">123 Finance Street, Mumbai 400001</Text>
        <Text style="text-xs text-muted">Phone: +91-22-12345678</Text>
        <Text style="text-xs text-muted">Email: support@demobank.com</Text>
      </Column>
    </Row>
    <Divider />
  </Header>

  <Section title="Account Statement" align="center">
    <Text style="text-sm text-muted">April 2025 – March 2026</Text>
  </Section>

  <Section title="Customer Information">
    <Grid cols="2" gap="3">
      <Field label="Customer UID" path="customer.uid" />
      <Field label="Full Name" path="customer.fullName" />
      <Field label="Email" path="customer.email" />
      <Field label="Mobile" path="customer.mobile" />
    </Grid>
  </Section>

  <Section title="Transaction Details">
    <Table source="transactions">
      <Column header="Date" path="transactionDate" format="date" width="90" />
      <Column header="Description" path="description" />
      <Column header="Reference No." path="referenceNumber" />
    </Table>
  </Section>

  <Footer>
    <Divider />
    <Row justify="space-between" align="end">
      <Text style="text-xs text-muted">This is a system generated statement and does not require signature.</Text>
      <Text style="text-xs text-muted">Page 1 of 1</Text>
    </Row>
  </Footer>
</Page>`;

export const sampleData = buildSampleStatementData();
