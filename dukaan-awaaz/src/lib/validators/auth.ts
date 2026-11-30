import * as z from 'zod';

export const LANGUAGE_OPTIONS = ['en', 'ta', 'both'] as const;
export type LanguagePreference = (typeof LANGUAGE_OPTIONS)[number];

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Please enter your email address.' })
    .pipe(z.email({ error: 'Please enter a valid email address.' })),
  password: z
    .string()
    .min(1, { error: 'Please enter your password.' }),
});

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, { error: 'Full name must be at least 2 characters.' })
      .max(80, { error: 'Full name must be 80 characters or fewer.' }),
    shopName: z
      .string()
      .trim()
      .min(2, { error: 'Shop name must be at least 2 characters.' })
      .max(100, { error: 'Shop name must be 100 characters or fewer.' }),
    email: z
      .string()
      .trim()
      .min(1, { error: 'Please enter your email address.' })
      .pipe(z.email({ error: 'Please enter a valid email address.' })),
    password: z
      .string()
      .min(8, { error: 'Password must be at least 8 characters long.' })
      .max(72, { error: 'Password must be 72 characters or fewer.' }),
    confirmPassword: z
      .string()
      .min(1, { error: 'Please confirm your password.' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Passwords do not match.',
  });

export const profileOnboardingSchema = z.object({
  shopName: z
    .string()
    .trim()
    .min(2, { error: 'Shop name must be at least 2 characters.' })
    .max(100, { error: 'Shop name must be 100 characters or fewer.' }),
  preferredLanguage: z.enum(LANGUAGE_OPTIONS, {
    error: 'Please select Tamil, English, or Both.',
  }),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ProfileOnboardingInput = z.infer<typeof profileOnboardingSchema>;

export function extractFieldErrors<T extends string>(
  issues: z.core.$ZodIssue[],
): Partial<Record<T, string>> {
  const fieldErrors: Partial<Record<T, string>> = {};

  for (const issue of issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !(key in fieldErrors)) {
      fieldErrors[key as T] = issue.message;
    }
  }

  return fieldErrors;
}

export function sanitizeRedirectPath(nextPath: string | null | undefined): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/';
  }
  return nextPath;
}

