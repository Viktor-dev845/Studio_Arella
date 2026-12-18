'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, ArrowLeft } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/components/ui/ToastProvider';

export default function AdminLoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { login, completeTwoFactorLogin, logout, loadFromStorage } = useAuthStore();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState('');

  // If already signed in as admin, go straight to /admin
  useEffect(() => {
    loadFromStorage();
    try {
      const token = localStorage.getItem('token');
      const stored = localStorage.getItem('user');
      if (token && stored) {
        const parsed = JSON.parse(stored);
        if (parsed?.role === 'admin') {
          router.replace('/admin');
        }
      }
    } catch {
      // Ignore invalid local storage
    }
  }, [loadFromStorage, router]);

  const enforceAdminAndRedirect = (signedInUser: any) => {
    if (signedInUser?.role === 'admin') {
      toast('Welcome back to Studio Arella Admin', 'success');
      router.push('/admin');
    } else {
      logout();
      toast('Access denied: Administrator privileges are required.', 'error');
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast('Please enter your admin email address', 'error');
      return;
    }
    if (!password) {
      toast('Please enter your password', 'error');
      return;
    }

    setLoading(true);
    try {
      const result = await login(email.trim(), password);
      if ('requires_2fa' in result && result.requires_2fa) {
        setPendingToken(result.pending_token);
        setLoading(false);
        return;
      }
      enforceAdminAndRedirect(result);
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Invalid admin credentials', 'error');
      setLoading(false);
    }
  };

  const handleVerify2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (twoFactorCode.trim().length !== 6 || !pendingToken) {
      toast('Enter the 6-digit code from your authenticator app', 'error');
      return;
    }

    setLoading(true);
    try {
      const verifiedUser = await completeTwoFactorLogin(pendingToken, twoFactorCode.trim());
      enforceAdminAndRedirect(verifiedUser);
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Incorrect verification code', 'error');
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#F1F4FA] text-[#06152B] flex flex-col justify-between p-5 sm:p-8"
      style={{ fontFamily: "'DM Sans', sans-serif" }}
    >
      {/* Top Minimal Header */}
      <div className="w-full max-w-[1160px] mx-auto flex items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#0A0A0A] flex items-center justify-center p-1.5 shadow-sm">
            <img src="/logo-white.png" alt="Studio Arella" className="w-full h-full object-contain" />
          </div>
          <div className="flex flex-col">
            <span className="text-[15px] font-bold tracking-tight text-[#06152B] leading-tight">
              Studio Arella
            </span>
            <span className="text-[11px] font-medium text-[#788B9A]">
              Admin Console
            </span>
          </div>
        </Link>

        <Link
          href="/auth/login"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#788B9A] hover:text-[#06152B] transition-colors"
        >
          <ArrowLeft size={14} />
          <span>User Sign In</span>
        </Link>
      </div>

      {/* Centered Admin Login Card */}
      <div className="w-full max-w-[440px] mx-auto my-10">
        <div className="bg-white rounded-[16px] border border-[rgba(162,161,168,0.18)] shadow-[0_12px_36px_rgba(6,21,43,0.06)] p-7 sm:p-9">
          {/* Admin Badge */}
          <div className="flex items-center justify-between mb-6">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[rgba(254,215,87,0.22)] text-[#9A7409] text-[11px] font-bold uppercase tracking-[0.08em]">
              <ShieldCheck size={13} />
              Restricted Access
            </span>
            <span className="text-[11.5px] font-medium text-[#788B9A]">
              Internal Portal
            </span>
          </div>

          <h1 className="text-[24px] font-bold text-[#06152B] tracking-[-0.015em] mb-1.5">
            {pendingToken ? 'Two-Factor Verification' : 'Admin Sign In'}
          </h1>
          <p className="text-[14px] text-[#788B9A] leading-relaxed mb-7">
            {pendingToken
              ? 'Enter the 6-digit security code from your authenticator app to unlock the console.'
              : 'Sign in with your administrator credentials to manage campaigns, bookings, revenue, and editorial.'}
          </p>

          {!pendingToken ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#06152B] mb-1.5">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#788B9A] pointer-events-none"
                  />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@studioarella.com"
                    className="w-full h-[48px] pl-10 pr-4 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[10px] text-[14px] text-[#06152B] placeholder:text-[#788B9A]/60 outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[13px] font-medium text-[#06152B]">
                    Password
                  </label>
                  <Link
                    href="/auth/forgot-password"
                    className="text-[12px] font-medium text-[#788B9A] hover:text-[#D4AF37] transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#788B9A] pointer-events-none"
                  />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-[48px] pl-10 pr-11 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[10px] text-[14px] text-[#06152B] placeholder:text-[#788B9A]/60 outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((prev) => !prev)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#788B9A] hover:text-[#06152B] cursor-pointer"
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-[48px] mt-2 bg-[#FED757] hover:bg-[#fecb2e] disabled:opacity-60 rounded-[8px] text-[15px] font-semibold text-[#06152B] transition-colors cursor-pointer shadow-sm"
              >
                {loading ? 'Verifying...' : 'Sign In to Admin'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerify2FA} className="space-y-4">
              <div>
                <label className="block text-[13px] font-medium text-[#06152B] mb-1.5">
                  6-Digit Authenticator Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  autoFocus
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="000000"
                  className="w-full h-[52px] px-4 text-center tracking-[0.4em] text-[20px] font-bold bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[10px] text-[#06152B] outline-none transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-[48px] bg-[#FED757] hover:bg-[#fecb2e] disabled:opacity-60 rounded-[8px] text-[15px] font-semibold text-[#06152B] transition-colors cursor-pointer"
              >
                {loading ? 'Verifying...' : 'Verify & Enter Console'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingToken(null);
                  setTwoFactorCode('');
                }}
                className="w-full h-[40px] text-[13px] font-medium text-[#788B9A] hover:text-[#06152B] transition-colors cursor-pointer"
              >
                Back to sign in
              </button>
            </form>
          )}

          <div className="mt-6 pt-5 border-t border-[#F0F0F0] text-center">
            <p className="text-[12px] text-[#788B9A]">
              Only authorized Studio Arella administrators can access this console.
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Footer */}
      <div className="w-full max-w-[1160px] mx-auto text-center text-[12px] text-[#788B9A]">
        &copy; {new Date().getFullYear()} Studio Arella &middot; Bems Group
      </div>
    </div>
  );
}
