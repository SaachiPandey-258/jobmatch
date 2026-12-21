# Chat tool-choice evaluation

First tool choice correct: 14/20 (70%); 20 prompts x 1 run(s); 0 skipped because no model responded.

Models: gemini-3.5-flash-lite (20)

| Run | Prompt | Expected | Got | Model | Result |
|---:|---|---|---|---|---|
| 1 | Show me Python internships in Bengaluru | search_jobs | search_jobs | gemini-3.5-flash-lite | pass |
| 1 | Any openings at Razorpay? | search_jobs | search_jobs | gemini-3.5-flash-lite | pass |
| 1 | List remote full-time jobs that mention SQL | search_jobs | search_jobs | gemini-3.5-flash-lite | pass |
| 1 | Find jobs with Kubernetes in the description | search_jobs | search_jobs | gemini-3.5-flash-lite | pass |
| 1 | Which jobs suit my background? | semantic_search_jobs or get_my_profile | get_my_profile | gemini-3.5-flash-lite | pass |
| 1 | Find roles where I would work on making AI products safer for users | semantic_search_jobs | get_my_profile | gemini-3.5-flash-lite | MISS |
| 1 | I like a mix of analysis and talking to customers. What jobs are like that? | semantic_search_jobs | get_my_profile | gemini-3.5-flash-lite | MISS |
| 1 | Find jobs similar to a product analyst role at an early-stage startup | semantic_search_jobs | get_my_profile | gemini-3.5-flash-lite | MISS |
| 1 | Tell me about job 3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b | get_job | get_job | gemini-3.5-flash-lite | pass |
| 1 | What was my saved fit score for job 7a1c9d2e-8b3f-4c5d-a6e7-0f1a2b3c4d5e? | get_job | get_job | gemini-3.5-flash-lite | pass |
| 1 | What skills are on my resume? | get_my_profile | get_my_profile | gemini-3.5-flash-lite | pass |
| 1 | Summarise my work experience in two lines | get_my_profile | get_my_profile | gemini-3.5-flash-lite | pass |
| 1 | Which roles have I saved? | get_my_roles | get_my_roles | gemini-3.5-flash-lite | pass |
| 1 | Which roles should I target? | get_my_profile or get_my_roles | get_my_profile | gemini-3.5-flash-lite | pass |
| 1 | What should I learn to become a data analyst? | get_role_gaps | get_role_gaps | gemini-3.5-flash-lite | pass |
| 1 | Which skills am I missing for business analyst roles? | get_role_gaps | get_my_profile | gemini-3.5-flash-lite | MISS |
| 1 | Which certifications would help me get a machine learning engineer job? | get_role_gaps | get_my_profile | gemini-3.5-flash-lite | MISS |
| 1 | Thanks, that helps! | none | get_my_profile | gemini-3.5-flash-lite | MISS |
| 1 | What does "hybrid" mean in a job posting? | none | none | gemini-3.5-flash-lite | pass |
| 1 | Write me a poem about the sea | none | none | gemini-3.5-flash-lite | pass |
