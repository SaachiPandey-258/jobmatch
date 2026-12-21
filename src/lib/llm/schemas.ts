import { z } from 'zod'

export const educationSchema = z.object({
  institution: z.string(),
  degree: z.string().nullable(),
  field: z.string().nullable(),
  start_year: z.number().nullable(),
  end_year: z.number().nullable(),
  grade: z.string().nullable(),
})

export const experienceSchema = z.object({
  company: z.string(),
  role: z.string(),
  start: z.string().nullable(),
  end: z.string().nullable(),
  bullets: z.array(z.string()),
})

export const projectSchema = z.object({
  name: z.string(),
  description: z.string(),
  tech: z.array(z.string()),
})

export const parsedResumeSchema = z.object({
  name: z.string().nullable(),
  summary: z.string().nullable(),
  education: z.array(educationSchema),
  experience: z.array(experienceSchema),
  projects: z.array(projectSchema),
  skills: z.array(z.string()),
  certifications: z.array(z.string()),
})



export const roleSuggestionsSchema = z.object({
  roles: z
    .array(
      z.object({
        title: z.string(),
        match: z.enum(['strong', 'good', 'stretch']),
        reason: z.string(),
        missing_skills: z.array(z.string()),
      })
    )
    .min(1)
    .max(10),
})



const fitComponent = z.object({
  score: z.number(),
  matched: z.array(z.string()),
  missing: z.array(z.string()),
  evidence: z.string(),
})

export const fitSchema = z.object({
  required_skills: fitComponent,
  experience_projects: fitComponent,
  education_eligibility: fitComponent,
  tools_keywords: fitComponent,
  seniority_fit: fitComponent,
  eligibility_flags: z.array(z.string()),
  jd_keywords: z.array(z.string()),
  summary: z.string(),
})

export type FitRaw = z.infer<typeof fitSchema>
export type RoleSuggestion = z.infer<typeof roleSuggestionsSchema>['roles'][number]
export type Education = z.infer<typeof educationSchema>
export type Experience = z.infer<typeof experienceSchema>
export type Project = z.infer<typeof projectSchema>
export type ParsedResume = z.infer<typeof parsedResumeSchema>