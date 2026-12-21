import { z } from 'zod'

export const tailorSchema = z.object({
  summary: z.string(),
  skills: z.array(z.string()),
  experience: z.array(
    z.object({
      source: z.number().int(),
      bullets: z.array(z.object({ source_bullet: z.number().int(), text: z.string() })),
    })
  ),
  projects: z.array(z.object({ source: z.number().int(), text: z.string() })),
  jd_keywords: z.array(z.string()),
})

export type TailorRaw = z.infer<typeof tailorSchema>