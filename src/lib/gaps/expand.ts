const SYNONYMS: [RegExp, string][] = [
  [/\bml\b|scikit|sklearn|xgboost|tensorflow|pytorch|keras|random forest|neural network/i, 'machine learning'],
  [/pgvector|supabase|postgres/i, 'postgresql'],
  [/\brag\b|gemini|openai|langchain|\bllms?\b|large language/i, 'llm'],
]

export function expand(text: string) {
  const extra = SYNONYMS.filter(([re]) => re.test(text)).map(([, s]) => s)
  return extra.length ? `${text}\nAlso evidenced: ${extra.join(', ')}` : text
}