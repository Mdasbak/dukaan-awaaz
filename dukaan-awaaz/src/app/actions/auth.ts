'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import * as z from 'zod';
import { createClient, getAuthenticatedUser } from '@/lib/supabase/server';
import {
  extractFieldErrors,
  loginSchema,
  profileOnboardingSchema,
  sanitizeRedirectPath,
  signupSchema,
  type LanguagePreference,
} from '@/lib/validators/auth';

export type LoginActionState = {
  error?: string;
  fieldErrors?: Partial<Record<'email' | 'password', string>>;
};

export type SignupActionState = {
  status: 'idle' | 'error' | 'confirmation_required';
  error?: string;
  email?: string;
  alreadyRegisteredHint?: boolean;
  fieldErrors?: Partial<
    Record<'fullName' | 'shopName' | 'email' | 'password' | 'confirmPassword', string>
  >;
};

export type ResendActionState = {
  status: 'idle' | 'sent' | 'error';
  message?: string;
};

export type ProfileActionState = {
  status: 'idle' | 'saved' | 'error';
  message?: string;
  shopName?: string;
  preferredLanguage?: LanguagePreference;
  fieldErrors?: Partial<Record<'shopName' | 'preferredLanguage', string>>;
};

async function getRequestOrigin(): Promise<string> {
  const headerStore = await headers();
  const originHeader = headerStore.get('origin');
  if (originHeader) {
    return originHeader.replace(/\/$/, '');
  }

  const forwardedHost = headerStore.get('x-forwarded-host');
  const host = forwardedHost || headerStore.get('host') || 'localhost:3000';
  const proto =
    headerStore.get('x-forwarded-proto') ||
    (host.startsWith('localhost') || host.startsWith('127.0.0.1')
      ? 'http'
      : 'https');

  return `${proto}://${host}`;
}

export async function loginAction(
  _prevState: LoginActionState,
  formData: FormData,
): Promise<LoginActionState> {
  const raw = {
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
  };
  const nextPath = sanitizeRedirectPath(
    String(formData.get('next') ?? '/'),
  );

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    const message =
      error.message.toLowerCase().includes('email not confirmed')
        ? 'Please confirm your email address using the link sent to your inbox before signing in.'
        : 'Invalid email or password. Please check your credentials and try again.';
    return { error: message };
  }

  redirect(nextPath);
}

export async function signupAction(
  _prevState: SignupActionState,
  formData: FormData,
): Promise<SignupActionState> {
  const raw = {
    fullName: String(formData.get('fullName') ?? ''),
    shopName: String(formData.get('shopName') ?? ''),
    email: String(formData.get('email') ?? ''),
    password: String(formData.get('password') ?? ''),
    confirmPassword: String(formData.get('confirmPassword') ?? ''),
  };

  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: 'error',
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const origin = await getRequestOrigin();
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        shop_name: parsed.data.shopName,
      },
      emailRedirectTo: `${origin}/auth/callback?next=/`,
    },
  });

  if (error) {
    return {
      status: 'error',
      error: error.message || 'Unable to create your account right now. Please try again.',
    };
  }

  // Only treat the user as authenticated if Supabase issued an active session.
  if (data.session) {
    redirect('/');
  }

  const alreadyRegisteredHint =
    Array.isArray(data.user?.identities) && data.user.identities.length === 0;

  return {
    status: 'confirmation_required',
    email: parsed.data.email,
    alreadyRegisteredHint,
  };
}

export async function resendConfirmationAction(
  _prevState: ResendActionState,
  formData: FormData,
): Promise<ResendActionState> {
  const email = String(formData.get('email') ?? '').trim();
  const parsed = z.email({ error: 'Invalid email address.' }).safeParse(email);

  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please provide a valid email address.',
    };
  }

  const origin = await getRequestOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: parsed.data,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/`,
    },
  });

  if (error) {
    return {
      status: 'error',
      message: 'Could not resend the confirmation email right now. Please wait a moment and try again.',
    };
  }

  return {
    status: 'sent',
    message: 'Verification email sent again. Please check your inbox and spam folder.',
  };
}

export async function saveProfilePreferencesAction(
  _prevState: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  const user = await getAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  const raw = {
    shopName: String(formData.get('shopName') ?? ''),
    preferredLanguage: String(formData.get('preferredLanguage') ?? ''),
  };

  const parsed = profileOnboardingSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      status: 'error',
      fieldErrors: extractFieldErrors(parsed.error.issues),
    };
  }

  const supabase = await createClient();

  const { data: existingProfile, error: lookupError } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();

  if (lookupError) {
    return {
      status: 'error',
      message: 'Could not verify your shop profile. Please try again.',
    };
  }

  if (existingProfile) {
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        shop_name: parsed.data.shopName,
        preferred_language: parsed.data.preferredLanguage,
      })
      .eq('id', user.id);

    if (updateError) {
      return {
        status: 'error',
        message: 'Failed to save your shop profile. Please try again.',
      };
    }
  } else {
    const { error: insertError } = await supabase.from('profiles').insert({
      id: user.id,
      shop_name: parsed.data.shopName,
      preferred_language: parsed.data.preferredLanguage,
    });

    if (insertError) {
      return {
        status: 'error',
        message: 'Failed to create your shop profile. Please try again.',
      };
    }
  }

  revalidatePath('/');
  revalidatePath('/settings');

  return {
    status: 'saved',
    message: 'Shop profile and language preferences saved.',
    shopName: parsed.data.shopName,
    preferredLanguage: parsed.data.preferredLanguage,
  };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}

