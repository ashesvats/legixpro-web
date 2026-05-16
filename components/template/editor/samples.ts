export const blankTemplate = `<Globals>
</Globals>

<Page id="statement-page-1" size="A4" margin="20mm">
  <Section title="Statement Template">
    <Text style="text-base">Start building your statement layout here.</Text>
  </Section>
</Page>`;

export const sampleTemplate = `<Globals>
  <Var name="globals.bank_name" type="string" default="Demo Bank" />
  <Var name="globals.bank_tagline" type="string" />
  <Var name="globals.bank_address" type="string" />
  <Var name="globals.bank_phone" type="string" />
  <Var name="globals.bank_email" type="string" />
  <Var name="statement_period" type="string" />
  <Var name="customer" type="object" />
  <Var name="transactions" type="array" />
  <Var name="summary" type="object" />
  <Var name="statement_qr" type="string" />
</Globals>

<Page id="statement-page-1" size="A4" margin="20mm">
  <Header>
    <Row justify="space-between" align="start">
      <Column gap="1">
        <Text style="text-2xl font-bold text-primary">{{globals.bank_name}}</Text>
        <Text style="text-sm text-muted">{{globals.bank_tagline}}</Text>
      </Column>
      <Column align="end" gap="1">
        <Text style="text-sm font-semibold">{{globals.bank_name}} Ltd.</Text>
        <Text style="text-xs text-muted">{{globals.bank_address}}</Text>
        <Text style="text-xs text-muted">Phone: {{globals.bank_phone}}</Text>
        <Text style="text-xs text-muted">Email: {{globals.bank_email}}</Text>
      </Column>
    </Row>
    <Divider />
  </Header>

  <Section title="Account Statement" align="center">
    <Text style="text-sm text-muted">{{statement_period}}</Text>
  </Section>

  <Section title="Customer Information">
    <Grid cols="2" gap="3">
      <Field label="Customer Name" path="customer.name" />
      <Field label="Address" path="customer.address" />
      <Field label="Account Number" path="customer.account_number" />
      <Field label="City, State, PIN" path="customer.city_state_pin" />
      <Field label="Account Type" path="customer.account_type" />
      <Field label="Email" path="customer.email" />
      <Field label="Branch" path="customer.branch" />
    </Grid>
  </Section>

  <Section title="Transaction Details">
    <Table source="transactions">
      <Column header="Date" path="date" format="date" width="90" />
      <Column header="Description" path="description" />
      <Column header="Reference No." path="reference" />
      <Column header="Deposit (INR)" path="deposit" format="currency" align="right" />
      <Column header="Withdrawal (INR)" path="withdrawal" format="currency" align="right" />
      <Column header="Balance (INR)" path="balance" format="currency" align="right" />
    </Table>
  </Section>

  <Section title="Summary">
    <Grid cols="2" gap="4">
      <Column gap="2">
        <SummaryItem label="Opening Balance" path="summary.opening_balance" format="currency" />
        <SummaryItem label="Total Deposits" path="summary.total_deposits" format="currency" />
        <SummaryItem label="Total Withdrawals" path="summary.total_withdrawals" format="currency" />
      </Column>
      <Column gap="2">
        <SummaryItem label="Closing Balance" path="summary.closing_balance" format="currency" emphasize="true" />
      </Column>
    </Grid>
  </Section>

  <Footer>
    <Divider />
    <Row justify="space-between" align="end">
      <Text style="text-xs text-muted">This is a system generated statement and does not require signature.</Text>
      <QR value="statement_qr" />
      <Text style="text-xs text-muted">Page 1 of 1</Text>
    </Row>
  </Footer>
</Page>`;

export const sampleData = {
  globals: {
    bank_name: "Demo Bank",
    bank_tagline: "Your Trust. Our Commitment.",
    bank_address: "123 Finance Street, Mumbai 400001",
    bank_phone: "1800-123-4567",
    bank_email: "support@demobank.com",
  },
  statement_period: "01 Apr 2024 - 30 Apr 2024",
  statement_qr: "DEMO-BANK-STMT-123456789012-APR-2024",
  customer: {
    name: "John Doe",
    address: "123, MG Road, Opp. Metro Station, Andheri (West), Mumbai 400058",
    account_number: "123456789012",
    city_state_pin: "Mumbai, Maharashtra, 400058",
    account_type: "Savings Account",
    email: "john.doe@example.com",
    branch: "Andheri (West)",
  },
  master: {
    name: "John Doe",
    address: "123, MG Road, Opp. Metro Station, Andheri (West), Mumbai 400058",
    account_number: "123456789012",
    city_state_pin: "Mumbai, Maharashtra, 400058",
    account_type: "Savings Account",
    email: "john.doe@example.com",
    branch: "Andheri (West)",
  },
  transactions: [
    {
      date: "2024-04-01",
      description: "Opening Balance",
      reference: "-",
      deposit: null,
      withdrawal: null,
      balance: 10000,
    },
    {
      date: "2024-04-02",
      description: "UPI Payment to Amazon",
      reference: "UPI123456",
      deposit: null,
      withdrawal: 1250,
      balance: 8750,
    },
    {
      date: "2024-04-03",
      description: "Salary Credit",
      reference: "SAL20240403",
      deposit: 50000,
      withdrawal: null,
      balance: 58750,
    },
    {
      date: "2024-04-05",
      description: "ATM Withdrawal",
      reference: "ATM458796",
      deposit: null,
      withdrawal: 5000,
      balance: 53750,
    },
    {
      date: "2024-04-07",
      description: "NEFT Transfer",
      reference: "NEFT998877",
      deposit: null,
      withdrawal: 2500,
      balance: 51250,
    },
    {
      date: "2024-04-10",
      description: "Utility Bill Payment",
      reference: "BILL112233",
      deposit: null,
      withdrawal: 1850,
      balance: 49400,
    },
    {
      date: "2024-04-15",
      description: "Interest Credit",
      reference: "INT20240415",
      deposit: 750,
      withdrawal: null,
      balance: 50150,
    },
  ],
  summary: {
    opening_balance: 10000,
    total_deposits: 50750,
    total_withdrawals: 10600,
    closing_balance: 50150,
  },
};
