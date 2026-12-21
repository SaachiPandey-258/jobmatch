import './env'
import { checkText } from '@/lib/tailor/build'

const source = 'Built a RAG pipeline using pgvector and FastAPI with 233 automated tests'
const vocab = ['pgvector', 'fastapi', 'rag', 'kubernetes', 'docker', 'python', 'sql', 'aws']

const cases: [string, string, boolean][] = [
  ['faithful rephrase', 'Built a RAG pipeline on pgvector and FastAPI, covered by 233 automated tests', true],
  ['shortened', 'Built a RAG pipeline with pgvector and FastAPI', true],
  ['invented number', 'Built a RAG pipeline using pgvector and FastAPI with 500 automated tests', false],
  ['added tool', 'Built a RAG pipeline using pgvector and FastAPI, deployed on Kubernetes', false],
  ['added tool 2', 'Built a RAG pipeline using pgvector and FastAPI, containerised with Docker', false],
  ['role inflation', 'Led a RAG pipeline using pgvector and FastAPI with 233 automated tests', false],
  ['stronger verb', 'Architected a RAG pipeline using pgvector and FastAPI with 233 automated tests', false],
  ['years claim', 'Built a RAG pipeline using pgvector and FastAPI with 2 years of experience', false],
]

let wrong = 0
for (const [label, text, expectOk] of cases) {
  const r = checkText(text, source, vocab)
  const pass = r.ok === expectOk
  if (!pass) wrong++
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${label.padEnd(18)} ${r.ok ? 'accepted' : 'rejected: ' + r.reason}`)
}
console.log(`\n${cases.length - wrong}/${cases.length} behaved as expected`)
process.exit(wrong ? 1 : 0)