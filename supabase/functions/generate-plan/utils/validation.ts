import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

export const GeneratePlanSchema = z.object({
  goal_title: z.string().min(3).max(200),
  goal_description: z.string().optional(),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format YYYY-MM-DD"),
  available_days: z.array(z.string()).min(1),
  language: z.enum(['en', 'fr']).default('en'),
  preferences: z.object({
      max_minutes_per_day: z.number().default(60),
      intensity: z.enum(['light', 'normal', 'intense']).default('normal'),
  }).optional(),
  // RevenueCat user ID passed from client for verification
  rc_app_user_id: z.string().optional(), 
});

export type GeneratePlanRequest = z.infer<typeof GeneratePlanSchema>;
