'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Role } from '@mechtools/shared';
import { useAuth } from '@/lib/auth-context';
import { roleHome } from '@/lib/nav';
import { Button } from '@/components/ui/button';
import { Input, Label, FieldError } from '@/components/ui/input';
import { errorMessage, isValidPhone } from '@/lib/utils';
import { ThemeToggle } from '@/components/theme-toggle';
import { BrandPanel } from '@/components/shared/brand-panel';

export default function CustomerLoginPage() {
  const { user, loading, requestOtp, verifyOtp } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const otpInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!loading && user) router.replace(roleHome(user.role as Role));
  }, [user, loading, router]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setInterval(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resendIn]);

  useEffect(() => {
    if (step === 'otp') otpInputRef.current?.focus();
  }, [step]);

  async function sendOtp() {
    if (!isValidPhone(phone)) {
      setError('Enter a valid phone number (10-15 digits)');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await requestOtp(phone.trim());
      setStep('otp');
      setResendIn(30);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function onSubmitPhone(e: FormEvent) {
    e.preventDefault();
    await sendOtp();
  }

  async function onSubmitOtp(e: FormEvent) {
    e.preventDefault();
    if (otp.trim().length < 4) {
      setError('Enter the OTP sent to your phone');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const sessionUser = await verifyOtp(phone.trim(), otp.trim());
      router.replace(roleHome(sessionUser.role as Role));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <BrandPanel tagline="Track your orders and place new ones, anytime." />
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="mb-8 flex items-center justify-between lg:justify-end">
          <span className="text-lg font-semibold lg:hidden">MECHTOOLS</span>
          <ThemeToggle />
        </div>
        <div className="mx-auto w-full max-w-sm">
          <h1 className="text-2xl font-semibold tracking-tight">Customer portal</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {step === 'phone'
              ? 'Enter your registered phone number to receive a one-time code.'
              : `Enter the OTP sent to ${phone}.`}
          </p>

          {step === 'phone' ? (
            <form onSubmit={onSubmitPhone} className="mt-8 space-y-4" noValidate>
              <div>
                <Label htmlFor="phone">Phone number</Label>
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+919876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              {error && (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              )}
              <Button type="submit" className="w-full" size="lg" loading={submitting}>
                Send OTP
              </Button>
            </form>
          ) : (
            <form onSubmit={onSubmitOtp} className="mt-8 space-y-4" noValidate>
              <div>
                <Label htmlFor="otp">One-time code</Label>
                <Input
                  ref={otpInputRef}
                  id="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  maxLength={8}
                />
                <FieldError />
              </div>
              {error && (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              )}
              <Button type="submit" className="w-full" size="lg" loading={submitting}>
                Verify &amp; sign in
              </Button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setStep('phone');
                    setOtp('');
                    setError(null);
                  }}
                >
                  &larr; Change phone number
                </button>
                <button
                  type="button"
                  disabled={resendIn > 0}
                  className="font-medium text-primary hover:underline disabled:pointer-events-none disabled:text-muted-foreground"
                  onClick={sendOtp}
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 rounded-md border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
            <p className="mb-1 font-medium text-foreground">Demo customer</p>
            <p>Phone: +919876543210</p>
            <p>OTP is printed to the backend server log (mock WhatsApp mode).</p>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Staff member?{' '}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Sign in to the dashboard
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
