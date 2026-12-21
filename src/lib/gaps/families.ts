export const FAMILIES = [
  { id: 'software_engineering', label: 'Software engineering' },
  { id: 'data_ml', label: 'Data and ML' },
  { id: 'security', label: 'Security' },
  { id: 'product', label: 'Product' },
  { id: 'design', label: 'Design' },
  { id: 'marketing_growth', label: 'Marketing and growth' },
  { id: 'sales_bd', label: 'Sales and business development' },
  { id: 'finance', label: 'Finance' },
  { id: 'operations', label: 'Operations' },
  { id: 'hr_legal', label: 'HR and legal' },
  { id: 'other', label: 'Other' },
] as const

export const FAMILY_IDS: string[] = FAMILIES.map((f) => f.id)