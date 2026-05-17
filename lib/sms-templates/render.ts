import {
  buildDefaultSmsTemplateCustomerData,
  extractSmsTemplateVariableKeys,
  type SmsTemplateTemplateVariableDefinition,
} from '@/lib/sms-templates/variables';

export type SmsTemplateRenderResult = {
  body: string;
  variableKeys: string[];
  detectedLinks: string[];
  missingKeys: string[];
};

export function renderSmsTemplateSource(input: {
  body: string;
  templateVariables?: SmsTemplateTemplateVariableDefinition[] | null;
  customerData?: Record<string, string> | null;
}): SmsTemplateRenderResult {
  const templateVariables = input.templateVariables ?? [];
  const customerData = input.customerData ?? buildDefaultSmsTemplateCustomerData();
  const templateLookup = Object.fromEntries(templateVariables.map((variable) => [variable.key, variable.sampleValue]));
  const missingKeys = new Set<string>();
  const variableKeys = extractSmsTemplateVariableKeys(input.body);

  const body = input.body.replace(/{{\s*([a-zA-Z0-9_.]+)\s*}}/g, (_match, path: string) => {
    if (path.startsWith('customer.')) {
      const value = customerData[path];
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }

      missingKeys.add(path);
      return `[missing:${path}]`;
    }

    if (path.startsWith('template.')) {
      const key = path.slice('template.'.length);
      const value = templateLookup[key];
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }

      missingKeys.add(path);
      return `[missing:${path}]`;
    }

    missingKeys.add(path);
    return `[missing:${path}]`;
  });

  const detectedLinks = [...new Set(body.match(/https?:\/\/[^\s]+/g) ?? [])];

  return {
    body,
    variableKeys,
    detectedLinks,
    missingKeys: [...missingKeys].sort((left, right) => left.localeCompare(right)),
  };
}