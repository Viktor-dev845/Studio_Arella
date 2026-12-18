'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/components/ui/ToastProvider';
import { AnimatedButton } from '@/components/ui/Animations';
import { theme } from '@/lib/theme';

const F = "'Quicksand', sans-serif";

export default function AdminLoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { login, completeTwoFactorLogin, logout, loadFromStorage } = useAuthStore();

  const [form, setForm] = useState({ email: '', password: '' });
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

  const inputStyle: React.CSSProperties = {
    width: '100%',
    height: 48,
    padding: '0 16px',
    background: '#FFFFFF',
    border: '1px solid #8692A6',
    borderRadius: 6,
    fontSize: 14,
    fontFamily: 'inherit',
    color: '#494949',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'all 0.2s',
    fontWeight: 400,
  };

  const onFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.style.borderColor = '#D4AF37';
    e.target.style.boxShadow = '0px 4px 10px 3px rgba(0, 0, 0, 0.11)';
  };

  const onBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    e.target.style.borderColor = '#8692A6';
    e.target.style.boxShadow = 'none';
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 14,
    fontWeight: 400,
    color: '#696F79',
    display: 'block',
    marginBottom: 6,
  };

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
    if (!form.email.trim()) {
      toast('Please enter your admin email', 'error');
      return;
    }
    if (!form.password) {
      toast('Please enter your password', 'error');
      return;
    }

    setLoading(true);
    try {
      const result = await login(form.email.trim(), form.password);
      if ('requires_2fa' in result && result.requires_2fa) {
        setPendingToken(result.pending_token);
        setLoading(false);
        return;
      }
      enforceAdminAndRedirect(result);
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Incorrect email or password', 'error');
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
      toast(err?.response?.data?.message || 'Incorrect code. Please try again.', 'error');
      setLoading(false);
    }
  };

  return (
    <div
      className="flex"
      style={{ fontFamily: F, minHeight: '100vh', background: theme.color.surface }}
    >
      {/* ── Left panel (Studio Image + Gold Multiply Overlay — matches /auth/login) ── */}
      <div
        className="hidden lg:flex flex-col justify-center"
        style={{ flex: '1 1 50%', maxWidth: '50%', position: 'relative', overflow: 'hidden' }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'url("/signup-bg.jpg")',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            zIndex: 0,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: '#705F1C',
            opacity: 0.85,
            mixBlendMode: 'multiply',
            zIndex: 1,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(92, 77, 21, 0.7)',
            zIndex: 2,
          }}
        />

        <div
          style={{
            position: 'relative',
            zIndex: 3,
            padding: '0 10%',
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            justifyContent: 'center',
          }}
        >
          <div style={{ position: 'absolute', top: 60, left: '10%' }}>
            <Link href="/">
              <img
                src="/logo-white.png"
                alt="Studio Arella Logo"
                style={{ height: 60, objectFit: 'contain' }}
              />
            </Link>
          </div>

          <div
            style={{
              color: '#D4AF37',
              fontSize: 60,
              fontFamily: 'serif',
              fontWeight: 900,
              lineHeight: 0.5,
              marginBottom: 24,
              marginTop: 40,
            }}
          >
            &ldquo;
          </div>

          <div style={{ position: 'relative', display: 'inline-block', alignSelf: 'flex-start' }}>
            <h2
              style={{
                fontSize: 24,
                fontWeight: 500,
                color: '#FFFFFF',
                margin: 0,
                lineHeight: 1.5,
                maxWidth: 380,
              }}
            >
              Studio Arella Admin Console — manage campaigns, bookings, revenue, and editorial in real time.
            </h2>

            {/* White angle accent positioned bottom right of text block */}
            <div
              style={{
                position: 'absolute',
                bottom: -20,
                right: -40,
                width: 20,
                height: 20,
                borderBottom: '5px solid #FFFFFF',
                borderRight: '5px solid #FFFFFF',
              }}
            />
          </div>

          {/* Faint dotted accent top right */}
          <div
            style={{
              position: 'absolute',
              top: 180,
              right: 60,
              width: 60,
              height: 60,
              backgroundImage: 'radial-gradient(circle, rgba(212,175,55,0.4) 2px, transparent 2px)',
              backgroundSize: '12px 12px',
            }}
          />
        </div>
      </div>

      {/* ── Right panel (Clean White Form — matches /auth/login) ── */}
      <div
        className="flex items-center justify-center p-6 md:p-12 lg:p-16"
        style={{ flex: '1 1 50%', maxWidth: '100%', position: 'relative' }}
      >
        <div style={{ position: 'absolute', top: 40, right: 40, textAlign: 'right' }}>
          <p style={{ fontSize: 14, color: '#BDBDBD', fontWeight: 400, margin: 0 }}>ADMIN</p>
          <p style={{ fontSize: 16, color: '#8692A6', fontWeight: 600, margin: 0 }}>
            Console access
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-[426px]"
        >
          {pendingToken ? (
            <>
              <h1
                style={{
                  fontSize: 28,
                  fontWeight: 800,
                  color: theme.color.text1,
                  margin: '0 0 8px',
                  letterSpacing: '-0.5px',
                }}
              >
                Two-factor code
              </h1>
              <p
                style={{
                  fontSize: 14,
                  color: theme.color.text3,
                  margin: '0 0 32px',
                  fontWeight: 500,
                }}
              >
                Enter the 6-digit code from your authenticator app.
              </p>

              <form
                onSubmit={handleVerify2FA}
                style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
              >
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  autoFocus
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, ''))}
                  style={{ ...inputStyle, fontSize: 24, letterSpacing: 8, textAlign: 'center' }}
                  onFocus={onFocus}
                  onBlur={onBlur}
                />

                <AnimatedButton
                  type="submit"
                  loading={loading}
                  loadingText="Verifying..."
                  style={{
                    width: '100%',
                    padding: '14px',
                    background: '#D4AF37',
                    color: '#0F172A',
                    borderRadius: 6,
                    fontSize: 15,
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    boxShadow: '0 4px 12px rgba(212,175,55,0.2)',
                  }}
                >
                  Verify &amp; Log in
                </AnimatedButton>

                <button
                  type="button"
                  onClick={() => {
                    setPendingToken(null);
                    setTwoFactorCode('');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: theme.color.text3,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    textAlign: 'center',
                  }}
                >
                  Back to login
                </button>
              </form>
            </>
          ) : (
            <>
              <h1 style={{ fontSize: 28, fontWeight: 700, color: '#000000', margin: '0 0 8px' }}>
                Admin Log in
              </h1>
              <p style={{ fontSize: 15, color: '#8692A6', margin: '0 0 32px', fontWeight: 400 }}>
                Restricted to authorized administrators.{' '}
                <Link
                  href="/auth/login"
                  style={{ color: '#D4AF37', fontWeight: 400, textDecoration: 'none' }}
                >
                  User login
                </Link>
              </p>

              <form
                onSubmit={handleSubmit}
                style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
              >
                <div>
                  <label style={labelStyle}>Email address*</label>
                  <input
                    type="email"
                    placeholder="admin@studioarella.com"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                    style={inputStyle}
                    onFocus={onFocus}
                    onBlur={onBlur}
                  />
                </div>

                <div>
                  <label style={labelStyle}>Password*</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showPw ? 'text' : 'password'}
                      placeholder="Enter password"
                      autoComplete="current-password"
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      required
                      style={{ ...inputStyle, paddingRight: 60 }}
                      onFocus={onFocus}
                      onBlur={onBlur}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((p) => !p)}
                      style={{
                        position: 'absolute',
                        right: 24,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: '#000000',
                        fontWeight: 400,
                        fontSize: 12,
                      }}
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <div style={{ textAlign: 'right', marginTop: 12 }}>
                    <Link
                      href="/auth/forgot-password"
                      style={{
                        fontSize: 12,
                        color: '#D4AF37',
                        fontWeight: 400,
                        textDecoration: 'none',
                      }}
                    >
                      Forgot password?
                    </Link>
                  </div>
                </div>

                <AnimatedButton
                  type="submit"
                  loading={loading}
                  loadingText="Logging in..."
                  style={{
                    width: '100%',
                    height: 48,
                    background: '#D4AF37',
                    color: '#121212',
                    borderRadius: 6,
                    fontSize: 15,
                    fontWeight: 400,
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 8,
                  }}
                >
                  Login
                </AnimatedButton>
              </form>
            </>
          )}
        </motion.div>
      </div>

      <style>{`
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus,
        input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 30px #ffffff inset !important;
          -webkit-text-fill-color: #0F172A !important;
          transition: background-color 5000s ease-in-out 0s;
        }
      `}</style>
    </div>
  );
}
