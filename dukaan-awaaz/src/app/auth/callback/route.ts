import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { sanitizeRedirectPath } from '@/lib/validators/auth';

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

function buildRedirectUrl(request: NextRequest, path: string): string {
  const { origin } = request.nextUrl;
  const forwardedHost = request.headers.get('x-forwarded-host');

  if (process.env.NODE_ENV === 'development' || !forwardedHost) {
    return `${origin}${path}`;
  }

  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
  return `${forwardedProto}://${forwardedHost}${path}`;
}

/**
 * Auth callback route handler for Supabase email confirmation and PKCE code exchange.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code')?.trim() ?? '';
  const tokenHash = searchParams.get('token_hash')?.trim() ?? '';
  const typeParam = searchParams.get('type')?.trim() ?? '';
  const nextPath = sanitizeRedirectPath(searchParams.get('next'));
  const callbackError = searchParams.get('error');

  if (callbackError) {
    return NextResponse.redirect(
      buildRedirectUrl(request, '/login?error=confirmation_failed'),
    );
  }

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        return NextResponse.redirect(buildRedirectUrl(request, nextPath));
      }
    }
  } else if (tokenHash && VALID_OTP_TYPES.has(typeParam as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam as EmailOtpType,
    });

    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        return NextResponse.redirect(buildRedirectUrl(request, nextPath));
      }
    }
  }

  return NextResponse.redirect(
    buildRedirectUrl(request, '/login?error=confirmation_failed'),
  );
}

