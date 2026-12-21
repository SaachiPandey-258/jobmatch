# JobMatch

A personal web app that matches India-based jobs and internships to my resume, explains the match honestly, and helps me close the gaps. It recommends and drafts; it never edits my data without a click, and it never invents resume content.

Built by Saachi Pandey as a portfolio project alongside my job and internship search.

**Demo video:** [Watch on Google Drive](https://drive.google.com/file/d/11rWabOhCdP9K3-9v264PyDv80YbmcVYQ/view?usp=sharing)

**Live app:** https://jobmatch-mno2.vercel.app (sign-ups are closed to protect a free API quota, so the screenshots below show the signed-in views)

## Screenshots

**Weekly agent, paused for approval**

![Weekly job hunt agent waiting for approval](docs/screenshots/agent-approval.png)

**Skills in demand, compared with my profile**

![Skills in demand report](docs/screenshots/skills-in-demand.png)

**Fit score for one job**

<img src="docs/screenshots/fit-panel.png" alt="Fit panel with rubric bars and evidence" width="360">

**Sign-in**

![JobMatch sign-in page](docs/screenshots/sign-in.png)

## What it does

- **Resume onboarding:** upload a PDF, parse it into skills, education, experience and projects, and review before saving.
- **Job search:** filters plus semantic search (find jobs by meaning, not exact words).
- **Fit score per job:** five rubric components scored by an LLM, with the final number computed in code. Shown as bars plus one line of evidence.
- **Chat assistant:** a tool-calling agent that searches jobs, reads my profile, and answers "what should I learn for X?" from real data. Read-only; buttons do the writes.
- **Market gap report:** skills most requested per role family across tracked jobs, and which ones my resume lacks.
- **Role plans:** for each role I want, the skills similar jobs ask for, matching certifications from a hand-checked catalogue, and project ideas to build.
- **Tailored resumes:** selects and rephrases my own bullets for a job, with a deterministic fact check that rejects invented numbers, skills or inflated verbs.
- **Weekly job-hunt agent:** a LangGraph workflow (below) that finds jobs, drafts resumes for strong matches, and waits for my approval before saving anything.

## Architecture

```
Browser (Next.js App Router)
   |
   |-- /api/chat ----------- Gemini function-calling loop (max 5 steps) -- tools --+
   |-- /api/fit ------------ rubric scoring (LLM) + final score in code            |
   |-- /api/roles/* -------- role profile (embeddings + job skills) + project ideas |
   |-- /api/agent/* -------- LangGraph workflow (streamed, human approval)         |
   |                                                                               v
   +-----------------------------------------------------------  Supabase: Postgres + Auth + RLS + pgvector

Ingest (runs on my laptop): public ATS boards -> jobs table -> embeddings -> skill extraction -> job_skills
```

The weekly agent:

```
plan -> search -> score -> (any job >= 5.5/10?) -> tailor -> verify -+
                    |                                  ^   (too many rejected rewrites: retry, max 2)
                    +--------------------------------> find_gaps <---+
                                                          |
                                                       approve   (pauses until I click)
                                                          |
                                                        save -> end
```

Run state is stored in Postgres (a separate `langgraph` schema), so an approval can arrive on a different serverless instance than the run.

## Evaluation

The retrieval and fit labels are mine, written before looking at results, and not edited afterwards. Samples are small, so treat these as indicative, not conclusive.

### Retrieval: keyword vs semantic vs hybrid

9 queries with pooled relevance judgments (top results from all three methods judged together). Six further queries were dropped because my labels for them were unreliable; I did not tune anything on the test set.

| Method | Precision@5 | Recall@10 | MRR | Unjudged in top 10 |
|---|---:|---:|---:|---:|
| Keyword | 0.56 | 0.44 | 0.78 | 0.00 |
| Semantic (gemini-embedding-2, 768 dims) | 0.56 | **0.66** | 0.72 | 0.00 |
| Hybrid (reciprocal rank fusion) | 0.49 | 0.62 | 0.59 | 0.00 |

Semantic search finds more of the relevant jobs (recall@10 0.44 to 0.66) at equal precision@5. Keyword search ranks the first hit slightly better (MRR). Hybrid did not help here, so the chat assistant uses semantic search for vague requests and keyword search for exact terms and filters. Caveat: the keyword baseline only looked at the 60 most recent keyword matches, so it may be understated.

### Fit score

40 jobs labelled by me (26 weak, 8 partial, 3 good, 3 strong).

| Metric | Result |
|---|---|
| Ranking: AUC, strong/good (6) vs weak (26) | **0.92** |
| Spearman correlation with my labels | 0.46 |
| Within one level of my label | 93% |
| Exact band agreement | 63% (an "always weak" guess scores 65%) |
| Run-to-run noise (8 jobs, repeated) | mean 6.3 points, max 19 (out of 100) |

| My label | Jobs | Mean app score | Range |
|---|---:|---:|---:|
| weak | 26 | 19 | 1 to 45 |
| partial | 8 | 22 | 3 to 35 |
| good | 3 | 50 | 35 to 66 |
| strong | 3 | 38 | 35 to 40 |

What this supports: the score ranks good matches above weak ones. What it does not support: the absolute bands. Only one of 40 jobs reached "Good" and none reached "Strong", and my three "strong" labels (senior roles) scored 35 to 40, probably because the rubric penalises seniority and my labels ignored it (not yet confirmed). Scores are noisy by about plus or minus 6 points, so I treat them as a rough sort order, not a verdict.

### Resume fact check

A deterministic checker rejects any rewritten bullet that adds a number not in the source, a skill term not in the source, an inflating verb (led, managed, spearheaded and similar) not in the source, or a claim of years of experience. Rejected rewrites fall back to my original bullet.

Result (`npm run eval:verifier`): **8/8 cases behaved as expected**. The suite accepts two faithful rewrites and rejects six adversarial ones (invented numbers, tools, inflated verbs, and years of experience).

### Chat tool choice

`npm run eval:agent` sends 20 labelled prompts and checks whether the assistant's first tool call is an acceptable one (or no tool when none is needed). It covers the first call of a single turn, not multi-step behaviour. The prompts and expected tools were drafted with AI help.

Result (one run): **14/20 (70%)**. The primary model (`gemini-3.8-flash`) returned a quota error on every prompt, so all 20 answers came from the first fallback, `gemini-3.5-flash-lite`. This number describes the fallback, not the primary model.

All 6 misses called `get_my_profile` first:

| Prompt | Expected first call |
|---|---|
| Find roles where I would work on making AI products safer for users | `semantic_search_jobs` |
| I like a mix of analysis and talking to customers. What jobs are like that? | `semantic_search_jobs` |
| Find jobs similar to a product analyst role at an early-stage startup | `semantic_search_jobs` |
| Which skills am I missing for business analyst roles? | `get_role_gaps` |
| Which certifications would help me get a machine learning engineer job? | `get_role_gaps` |
| Thanks, that helps! | no tool |

The model tends to read my profile before doing anything else. It might still reach the right tool on a later step, but this test does not measure that.

## Design decisions

- **Recommend, never edit.** The chat has read-only tools. Anything that changes data is a button I press.
- **The model does not compute the score.** It rates five rubric components; the weighted final score and the band are computed in code, and results are cached by profile and job-text hash.
- **Tailored resumes never fabricate.** The model only selects and rephrases; employers, titles, dates, education and certifications are copied by code. Each rewrite must cite its source bullet.
- **Certifications are not generated.** They come from a catalogue file I maintain; the model never names one. Project ideas are labelled as ideas to build, not experience.
- **Job text is untrusted.** Job descriptions are treated as data in every prompt.
- **Row-level security** on every table, with explicit grants.
- **Human in the loop.** The weekly agent pauses before saving anything.

## Limitations

- **Thin job supply.** About 350 active India jobs from 9 company boards (Greenhouse, Lever, Ashby). Only about 10 are internships, and all of those are non-technical. This is the app's biggest weakness. I do not scrape LinkedIn, Naukri or Internshala.
- **Small evaluations**, single labeller, and one fit-score weakness described above.
- **The weekly agent reads saved fit scores only** (it does not score new jobs itself yet), and the "agent" is a workflow with branching, a retry loop and approval, not an autonomous system.
- **Free-tier constraints.** Gemini free tier returns occasional 503s and 429s, so calls retry and fall back across three models; some actions take up to a minute.
- **Single user.** Sign-ups are closed on the deployed app.

## Tech stack

Next.js 16 (App Router, TypeScript, Tailwind), Supabase (Postgres, Auth with email and Google, Row Level Security, pgvector), Gemini via `@google/genai` (generation with fallback models, `gemini-embedding-2` embeddings), Zod, LangGraph.js with a Postgres checkpointer, Langfuse tracing (optional), Vercel. Everything runs on free tiers.

## Run locally

```bash
git clone https://github.com/saachipandey-258/jobmatch.git
cd jobmatch
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Required environment variables are listed, without values, in [.env.example](.env.example). `SUPABASE_SERVICE_ROLE_KEY` is for trusted local scripts only. `DATABASE_URL` enables durable LangGraph checkpoints; without it the agent uses in-memory checkpoints. The Gemini model variables have defaults in code and can be left blank.

Database setup: run [docs/schema.sql](docs/schema.sql) in the Supabase SQL editor for a new project. It is a consolidated bootstrap assembled from the migrations and current queries, not a dump of the deployed database. Set the Supabase Auth redirect URLs for local and deployed use separately. The LangGraph checkpointer creates its own `langgraph` schema when the agent first connects with `DATABASE_URL`.

Data and evaluation scripts:

```bash
npm run ingest           # pull jobs from the company boards
npm run embed            # embed new or changed jobs
npm run skills           # extract skills and role family per job
npm run eval:retrieval   # keyword vs semantic vs hybrid
npm run eval:fit         # fit score evaluation (add -- --stability=8 for noise)
npm run eval:verifier    # fact-check adversarial tests
npm run eval:agent       # chat tool-choice evaluation
```

## What I would do next

Live fit scoring inside the agent, more technical internship sources, more labelled jobs (including ones I would actually apply to), a scheduled ingest job, and a fairer keyword baseline for the retrieval comparison.
