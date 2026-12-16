'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowUpRight, Bell, CheckCircle2, Sparkles } from 'lucide-react';
import { theme } from '@/lib/theme';
import { PRIMARY_NAV_CATEGORIES } from '@/lib/blogFormat';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/components/ui/ToastProvider';

function CategoryNavigation({ variant }: { variant: 'desktop' | 'mobile' }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeCategory = (searchParams.get('category') || '').toUpperCase();
  const isBlogIndex = pathname === '/blog';

  if (variant === 'mobile') {
    return (
      <div className="lg:hidden w-full bg-[#111111] border-t border-white/10">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 py-2.5">
          {PRIMARY_NAV_CATEGORIES.map((item) => {
            const isActive = isBlogIndex && activeCategory === item.value;
            const href = item.value ? `/blog?category=${item.value}` : '/blog';
            return (
              <Link
                key={item.label}
                href={href}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-[11px] font-semibold uppercase tracking-[0.08em] transition-all ${
                  isActive
                    ? 'bg-[#D4AF37] text-[#0A0A0A] shadow-sm'
                    : 'bg-white/[0.06] text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <nav className="hidden lg:flex items-center gap-7" aria-label="Editorial Sections">
      {PRIMARY_NAV_CATEGORIES.map((item) => {
        const isActive = isBlogIndex && activeCategory === item.value;
        const href = item.value ? `/blog?category=${item.value}` : '/blog';
        return (
          <Link
            key={item.label}
            href={href}
            className={`relative py-2 text-[12px] font-semibold uppercase tracking-[0.11em] transition-colors ${
              isActive ? 'text-[#D4AF37]' : 'text-white/80 hover:text-white'
            }`}
          >
            {item.label}
            {isActive && (
              <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#D4AF37] rounded-full" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function FallbackNav({ variant }: { variant: 'desktop' | 'mobile' }) {
  if (variant === 'mobile') return null;
  return (
    <nav className="hidden lg:flex items-center gap-7" aria-label="Editorial Sections">
      {PRIMARY_NAV_CATEGORIES.map((item) => (
        <Link
          key={item.label}
          href={item.value ? `/blog?category=${item.value}` : '/blog'}
          className="py-2 text-[12px] font-semibold uppercase tracking-[0.11em] text-white/80 hover:text-white transition-colors"
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export default function PublicBlogLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuthStore();
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [todayLabel, setTodayLabel] = useState('');

  // Newsletter state
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('POLITICS');
  const [submitting, setSubmitting] = useState(false);
  const [subscribed, setSubscribed] = useState(false);

  useEffect(() => {
    setMounted(true);
    setTodayLabel(
      new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      })
    );
  }, []);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://api.studioarella.com/api';
      const res = await fetch(`${apiUrl}/newsletter`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, email, category: category.toLowerCase() }),
      });
      if (res.ok) {
        setSubscribed(true);
        setFirstName('');
        setEmail('');
        toast('Subscribed! You will receive Studio Arella news alerts.', 'success');
      } else {
        toast('Could not complete subscription right now. Please try again.', 'error');
      }
    } catch {
      toast('Network error while subscribing. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#FAF9F6] text-[#111111] flex flex-col selection:bg-[#D4AF37]/25 selection:text-[#0A0A0A]"
      style={{ fontFamily: "'DM Sans', var(--font-quicksand), sans-serif" }}
    >
      {/* Top Edition Bar */}
      <div className="bg-[#050505] text-white/65 border-b border-white/[0.08] text-[11px]">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0 truncate">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-pulse shrink-0" />
            <span className="font-semibold uppercase tracking-[0.14em] text-white/90">
              Studio Arella Editorial
            </span>
            {todayLabel && (
              <>
                <span className="hidden sm:inline text-white/25">|</span>
                <span className="hidden sm:inline text-white/60 truncate">{todayLabel}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <Link
              href="/podcast/book"
              className="hidden md:inline-flex items-center gap-1 text-white/65 hover:text-[#D4AF37] transition-colors"
            >
              Podcast Studio
            </Link>
            <span className="hidden md:inline text-white/20">·</span>
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-white/75 hover:text-[#D4AF37] transition-colors font-medium"
            >
              Platform Home
              <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>
      </div>

      {/* Main Sticky Masthead */}
      <header className="sticky top-0 z-50 w-full bg-[#0A0A0A]/95 backdrop-blur-md border-b border-white/10">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-[72px] flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <div className="flex items-center gap-3.5 shrink-0">
            <Link href="/blog" className="flex items-center gap-3 group">
              <img
                src="/logo-white.png"
                alt="Studio Arella"
                className="h-11 sm:h-12 w-auto object-contain shrink-0"
              />
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-[0.18em] bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
                News
              </span>
            </Link>
          </div>

          {/* Center Desktop Categories */}
          <Suspense fallback={<FallbackNav variant="desktop" />}>
            <CategoryNavigation variant="desktop" />
          </Suspense>

          {/* Right Actions */}
          <div className="flex items-center justify-end gap-2.5 shrink-0">
            {mounted && user ? (
              <>
                <Link
                  href={(user as any)?.role === 'admin' ? '/admin' : '/dashboard'}
                  className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[13px] font-semibold transition-colors"
                >
                  Dashboard
                </Link>
                <button
                  onClick={() => {
                    logout();
                    window.location.reload();
                  }}
                  className="hidden sm:inline-flex px-3.5 py-2 rounded-lg bg-white/[0.06] hover:bg-red-500/20 text-white/80 hover:text-red-200 border border-white/10 text-[13px] font-medium transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : mounted ? (
              <>
                <Link
                  href="/auth/login"
                  className="hidden sm:inline-flex px-3.5 py-2 rounded-lg text-white/85 hover:text-white border border-white/15 hover:border-white/30 text-[13px] font-medium transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/register"
                  className="hidden md:inline-flex px-3.5 py-2 rounded-lg bg-white text-[#0A0A0A] hover:bg-white/90 text-[13px] font-bold transition-colors"
                >
                  Sign Up
                </Link>
              </>
            ) : null}

            <Link
              href="/book-ad"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-[#0A0A0A] text-[13px] font-bold tracking-tight transition-colors shadow-sm"
            >
              <Sparkles size={13} />
              <span>Advertise</span>
            </Link>
          </div>
        </div>

        {/* Mobile Scrollable Section Bar */}
        <Suspense fallback={<FallbackNav variant="mobile" />}>
          <CategoryNavigation variant="mobile" />
        </Suspense>
      </header>

      {/* Main Editorial Content */}
      <main className="flex-1 w-full" style={{ fontFamily: theme.font.body }}>
        {children}
      </main>

      {/* Cohesive Luxury Editorial Footer */}
      <footer className="bg-[#0A0A0A] text-white pt-16 pb-10 border-t border-white/10 relative z-10">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-14 border-b border-white/10">
            {/* Brand Column */}
            <div className="lg:col-span-4 flex flex-col gap-5 pr-0 lg:pr-6">
              <Link href="/blog" className="inline-flex items-center gap-3 self-start">
                <img src="/logo-white.png" alt="Studio Arella" className="h-11 object-contain" />
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-[0.18em] bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
                  Editorial
                </span>
              </Link>
              <p className="text-white/60 text-[14px] leading-relaxed max-w-sm">
                Independent journalism, market intelligence, and high-impact digital billboard media across Umuahia, Abia State, and Nigeria.
              </p>

              {/* Sleek Monochrome Social Buttons */}
              <div className="flex items-center gap-2.5 pt-1">
                {[
                  {
                    label: 'X (Twitter)',
                    href: 'https://x.com',
                    svg: (
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    ),
                  },
                  {
                    label: 'Instagram',
                    href: 'https://instagram.com',
                    svg: (
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                    ),
                  },
                  {
                    label: 'LinkedIn',
                    href: 'https://linkedin.com',
                    svg: (
                      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                    ),
                  },
                ].map((item) => (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={item.label}
                    className="w-9 h-9 rounded-full bg-white/[0.05] border border-white/10 hover:border-[#D4AF37] text-white/70 hover:text-[#D4AF37] flex items-center justify-center transition-colors"
                  >
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      {item.svg}
                    </svg>
                  </a>
                ))}
              </div>
            </div>

            {/* Sections */}
            <div className="lg:col-span-2 flex flex-col gap-3">
              <h4 className="text-white font-bold tracking-[0.14em] text-[11px] uppercase pb-2 border-b border-[#D4AF37]/60 w-fit mb-1">
                News Desk
              </h4>
              {[
                { label: 'All Stories', href: '/blog' },
                { label: 'Politics', href: '/blog?category=POLITICS' },
                { label: 'Business', href: '/blog?category=BUSINESS' },
                { label: 'Technology', href: '/blog?category=TECHNOLOGY' },
                { label: 'Culture', href: '/blog?category=CULTURE' },
                { label: 'World', href: '/blog?category=WORLD' },
              ].map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-white/60 hover:text-[#D4AF37] text-[13.5px] transition-colors w-fit"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* More Topics & Platform */}
            <div className="lg:col-span-2 flex flex-col gap-3">
              <h4 className="text-white font-bold tracking-[0.14em] text-[11px] uppercase pb-2 border-b border-[#D4AF37]/60 w-fit mb-1">
                Platform
              </h4>
              {[
                { label: 'Studio Arella Home', href: '/' },
                { label: 'Book Billboard Ad', href: '/book-ad' },
                { label: 'Book Podcast Studio', href: '/podcast/book' },
                { label: 'Sports & Health', href: '/blog?category=SPORTS' },
                { label: 'Creator Account', href: '/auth/register' },
                { label: 'Help & Support', href: '/support' },
              ].map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="text-white/60 hover:text-[#D4AF37] text-[13.5px] transition-colors w-fit"
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* Newsletter */}
            <div className="lg:col-span-4 flex flex-col gap-3">
              <h4 className="text-white font-bold tracking-[0.14em] text-[11px] uppercase pb-2 border-b border-[#D4AF37] w-fit mb-1">
                Editorial Briefing
              </h4>
              <p className="text-white/60 text-[13.5px] leading-relaxed">
                Receive breaking political, business, and technology dispatches straight to your inbox.
              </p>

              {subscribed ? (
                <div className="mt-1 p-4 rounded-xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-start gap-3">
                  <CheckCircle2 size={18} className="text-[#D4AF37] shrink-0 mt-0.5" />
                  <div className="text-[13px] text-white/90 leading-relaxed">
                    <p className="font-semibold text-[#D4AF37]">You&apos;re on the list</p>
                    <p className="text-white/65 mt-0.5">
                      Thank you for subscribing to Studio Arella Editorial alerts.
                    </p>
                  </div>
                </div>
              ) : (
                <form className="flex flex-col gap-2.5 mt-1" onSubmit={handleNewsletterSubmit}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First name"
                      className="bg-white/[0.05] border border-white/10 px-3.5 py-2.5 text-[13px] rounded-lg text-white placeholder:text-white/35 focus:border-[#D4AF37] outline-none transition-colors"
                      required
                    />
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      aria-label="Preferred news category"
                      className="bg-[#141414] border border-white/10 px-3 py-2.5 text-[13px] rounded-lg text-white/80 focus:border-[#D4AF37] outline-none transition-colors"
                    >
                      <option value="POLITICS">Politics</option>
                      <option value="BUSINESS">Business</option>
                      <option value="TECHNOLOGY">Technology</option>
                      <option value="CULTURE">Culture</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email address"
                      className="flex-1 min-w-0 bg-white/[0.05] border border-white/10 px-3.5 py-2.5 text-[13px] rounded-lg text-white placeholder:text-white/35 focus:border-[#D4AF37] outline-none transition-colors"
                      required
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="shrink-0 px-4 py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] disabled:opacity-60 text-[#0A0A0A] font-bold text-[13px] transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bell size={14} />
                      <span>{submitting ? 'Saving...' : 'Notify Me'}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Bottom Legal Row */}
          <div className="flex flex-col sm:flex-row justify-between items-center pt-7 text-[12px] text-white/45 gap-4">
            <p>&copy; {new Date().getFullYear()} Studio Arella &middot; A Bems Group Company. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-6 font-medium">
              <Link href="/privacy" className="hover:text-[#D4AF37] transition-colors">
                Privacy Policy
              </Link>
              <Link href="/terms" className="hover:text-[#D4AF37] transition-colors">
                Terms of Service
              </Link>
              <Link href="/book-ad" className="hover:text-[#D4AF37] transition-colors">
                Advertise
              </Link>
              <Link href="/support" className="hover:text-[#D4AF37] transition-colors">
                Contact &amp; Support
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
