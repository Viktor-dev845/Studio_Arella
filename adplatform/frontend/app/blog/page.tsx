'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Clock,
  Eye,
  Heart,
  Mic,
  Newspaper,
  Search,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import PublicBlogLayout from '@/components/layout/PublicBlogLayout';
import { PageTransition } from '@/components/ui/Animations';
import {
  ALL_FILTER_CATEGORIES,
  formatCompactCount,
  formatEditorialDate,
  formatHeadline,
  getReadingMinutes,
} from '@/lib/blogFormat';
import api from '@/lib/api';

interface BlogPost {
  id: string;
  title: string;
  excerpt: string | null;
  content?: string | null;
  category: string | null;
  authorName: string | null;
  imageUrl: string | null;
  publishedAt: string;
  readingTimeMinutes?: number | null;
  likesCount: number;
  viewsCount?: number;
  commentsCount: number;
}

function getCleanSummary(excerpt?: string | null, content?: string | null): string {
  if (excerpt && excerpt.trim()) return excerpt.trim();
  if (!content) return '';
  const stripped = content
    .replace(/^##\s+.*$/gm, '')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/[#*`_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.length > 210 ? `${stripped.slice(0, 207)}...` : stripped;
}

function BlogSkeleton() {
  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 animate-pulse">
      <div className="h-12 bg-black/[0.05] rounded-xl mb-8" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-14">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-black/[0.06] overflow-hidden">
          <div className="w-full aspect-[16/9] bg-black/[0.06]" />
          <div className="p-8 space-y-4">
            <div className="h-4 w-28 bg-black/[0.06] rounded" />
            <div className="h-9 w-11/12 bg-black/[0.08] rounded" />
            <div className="h-9 w-3/4 bg-black/[0.08] rounded" />
            <div className="h-4 w-full bg-black/[0.05] rounded" />
          </div>
        </div>
        <div className="lg:col-span-5 bg-white rounded-2xl border border-black/[0.06] p-6 space-y-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="flex gap-4 items-center">
              <div className="flex-1 space-y-2">
                <div className="h-3 w-20 bg-black/[0.06] rounded" />
                <div className="h-5 w-full bg-black/[0.08] rounded" />
              </div>
              <div className="w-24 h-16 bg-black/[0.06] rounded-lg shrink-0" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function BlogPage() {
  return (
    <Suspense
      fallback={
        <PublicBlogLayout>
          <BlogSkeleton />
        </PublicBlogLayout>
      }
    >
      <BlogPageInner />
    </Suspense>
  );
}

function BlogPageInner() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const searchParams = useSearchParams();
  const router = useRouter();
  const categoryFilter = (searchParams.get('category') || '').trim().toUpperCase();

  useEffect(() => {
    fetch('/api/blog-fallback')
      .then((res) => res.json())
      .then((data) => {
        if (data.posts?.length) {
          setPosts(data.posts);
        } else {
          return api.get('/blog/posts?limit=60').then((res) => setPosts(res.data?.posts || []));
        }
      })
      .catch(() => {
        api
          .get('/blog/posts?limit=60')
          .then((res) => setPosts(res.data?.posts || []))
          .catch(() => setPosts([]));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleCategorySelect = (value: string) => {
    if (!value) {
      router.push('/blog');
    } else {
      router.push(`/blog?category=${encodeURIComponent(value)}`);
    }
  };

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      const matchesCat =
        !categoryFilter || (p.category || '').trim().toUpperCase() === categoryFilter;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        p.title?.toLowerCase().includes(q) ||
        p.excerpt?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.authorName?.toLowerCase().includes(q)
      );
    });
  }, [posts, categoryFilter, searchQuery]);

  const latestHeadlinePost = posts[0];
  const [featured, ...rest] = filteredPosts;
  const topDispatches = rest.slice(0, 4);
  const gridStories = rest.slice(4);

  return (
    <PublicBlogLayout>
      <PageTransition>
        <div className="w-full min-h-screen bg-[#FAF9F6] pb-20">
          {/* Breaking / Latest Dispatch Sub-Bar & Search */}
          <div className="w-full bg-white border-b border-black/[0.07]">
            <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Latest Dispatch Ticker */}
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0A0A0A] text-[#D4AF37] text-[10.5px] font-bold uppercase tracking-[0.14em]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
                  Latest
                </span>
                {latestHeadlinePost ? (
                  <Link
                    href={`/blog/${latestHeadlinePost.id}`}
                    className="text-[13.5px] font-medium text-[#1F2937] hover:text-[#9A7B1C] truncate transition-colors"
                  >
                    {formatHeadline(latestHeadlinePost.title)}
                  </Link>
                ) : (
                  <span className="text-[13px] text-gray-500">
                    Studio Arella Newsroom &amp; Editorial Dispatches
                  </span>
                )}
              </div>

              {/* Instant Search Input */}
              <div className="relative w-full md:w-[300px] lg:w-[340px] shrink-0">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search headlines, topics..."
                  className="w-full pl-9 pr-8 py-2 rounded-lg bg-[#FAF9F6] border border-black/10 text-[13px] text-[#111111] placeholder:text-gray-400 focus:bg-white focus:border-[#D4AF37] outline-none transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Main Editorial Container */}
          <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-7">
            {/* Section Header + Category Filter Pills */}
            <div className="flex flex-col gap-4 pb-7 mb-8 border-b border-black/[0.08]">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9A7B1C] mb-1">
                    {categoryFilter ? `${categoryFilter} DESK` : 'THE FRONT PAGE'}
                  </p>
                  <h1
                    className="text-[26px] sm:text-[32px] font-extrabold tracking-[-0.025em] text-[#0A0A0A] leading-tight"
                    style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                  >
                    {categoryFilter
                      ? `${categoryFilter.charAt(0) + categoryFilter.slice(1).toLowerCase()} Coverage`
                      : 'Top Stories & Editorial'}
                  </h1>
                </div>

                {!loading && (
                  <span className="text-[12.5px] font-medium text-gray-500">
                    Showing <strong className="text-[#0A0A0A]">{filteredPosts.length}</strong>{' '}
                    {filteredPosts.length === 1 ? 'dispatch' : 'dispatches'}
                  </span>
                )}
              </div>

              {/* Scrollable Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
                {ALL_FILTER_CATEGORIES.map((cat) => {
                  const isActive = categoryFilter === cat.value;
                  return (
                    <button
                      key={cat.label}
                      type="button"
                      onClick={() => handleCategorySelect(cat.value)}
                      className={`shrink-0 px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#0A0A0A] text-[#D4AF37] shadow-sm'
                          : 'bg-white text-gray-600 border border-black/[0.08] hover:border-black/25 hover:text-[#0A0A0A]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {loading ? (
              <BlogSkeleton />
            ) : filteredPosts.length === 0 ? (
              /* Clean Empty Filter / Search State */
              <div className="bg-white rounded-2xl border border-black/[0.08] p-12 sm:p-16 text-center max-w-xl mx-auto my-8 shadow-sm">
                <div className="w-12 h-12 rounded-full bg-[#D4AF37]/15 text-[#9A7B1C] flex items-center justify-center mx-auto mb-4">
                  <Newspaper size={22} />
                </div>
                <h2
                  className="text-xl font-bold text-[#0A0A0A] mb-2"
                  style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                >
                  No stories match this view yet
                </h2>
                <p className="text-gray-500 text-[14.5px] leading-relaxed mb-6">
                  {searchQuery
                    ? `We couldn't find any articles matching "${searchQuery}". Try another keyword or reset your filters.`
                    : `There are currently no published dispatches under ${categoryFilter || 'this section'}.`}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    router.push('/blog');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0A0A0A] text-[#D4AF37] text-[13px] font-bold hover:bg-[#1c1c1c] transition-colors cursor-pointer"
                >
                  View All Stories
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : (
              <>
                {/* ABOVE THE FOLD: Uncropped Lead Story + Numbered Top Dispatches */}
                {featured && (
                  <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start mb-16">
                    {/* LEFT (7 cols): Lead Story Feature Card — Image Cleanly Framed Above Text */}
                    <Link
                      href={`/blog/${featured.id}`}
                      className="lg:col-span-7 group bg-white rounded-2xl border border-black/[0.08] overflow-hidden shadow-[0_6px_28px_rgba(0,0,0,0.04)] hover:shadow-[0_14px_40px_rgba(0,0,0,0.08)] transition-all duration-300 flex flex-col"
                    >
                      {/* Uncropped 16:9 Editorial Photograph (Zero Text Covering Faces) */}
                      <div className="relative w-full aspect-[16/9] bg-[#111111] overflow-hidden">
                        {featured.imageUrl ? (
                          <img
                            src={featured.imageUrl}
                            alt={formatHeadline(featured.title)}
                            className="w-full h-full object-cover object-top group-hover:scale-[1.025] transition-transform duration-500 ease-out"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-[#141414] text-white/30">
                            <Newspaper size={42} />
                          </div>
                        )}

                        <div className="absolute top-4 left-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0A0A0A]/85 backdrop-blur-md border border-white/15">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
                          <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-white">
                            Lead Story
                          </span>
                        </div>
                      </div>

                      {/* Editorial Headline, Deck & Byline */}
                      <div className="p-6 sm:p-8 lg:p-9 flex flex-col gap-4">
                        <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
                          <span className="px-2.5 py-0.5 rounded bg-[#D4AF37]/15 text-[#8A6914] font-bold uppercase tracking-[0.1em] text-[11px]">
                            {featured.category || 'News'}
                          </span>
                          <span className="text-gray-300">&bull;</span>
                          <span className="inline-flex items-center gap-1 text-gray-500 font-medium">
                            <Clock size={13} />
                            {getReadingMinutes(featured.readingTimeMinutes, featured.content)} min read
                          </span>
                          {featured.publishedAt && (
                            <>
                              <span className="text-gray-300">&bull;</span>
                              <span className="text-gray-500 font-medium">
                                {formatEditorialDate(featured.publishedAt, 'long')}
                              </span>
                            </>
                          )}
                        </div>

                        <h2
                          className="text-[24px] sm:text-[32px] lg:text-[36px] font-extrabold text-[#0A0A0A] leading-[1.18] tracking-[-0.025em] group-hover:text-[#9A7B1C] transition-colors"
                          style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                        >
                          {formatHeadline(featured.title)}
                        </h2>

                        {getCleanSummary(featured.excerpt, featured.content) && (
                          <p className="text-[#4B5563] text-[15.5px] sm:text-[16.5px] leading-[1.65] line-clamp-3">
                            {getCleanSummary(featured.excerpt, featured.content)}
                          </p>
                        )}

                        <div className="pt-4 mt-1 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#0A0A0A] flex items-center justify-center p-1.5 shrink-0">
                              <img
                                src="/logo-white.png"
                                alt="Studio Arella"
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <span className="text-[13px] font-semibold text-[#111111]">
                              {featured.authorName || 'Studio Arella News'}
                            </span>
                          </div>

                          <div className="flex items-center gap-4 text-[12.5px] text-gray-500 font-medium">
                            {typeof featured.viewsCount === 'number' && (
                              <span className="inline-flex items-center gap-1">
                                <Eye size={14} className="text-gray-400" />
                                {formatCompactCount(featured.viewsCount)}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Heart size={14} className="text-gray-400" />
                              {formatCompactCount(featured.likesCount)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#0A0A0A] font-bold group-hover:text-[#9A7B1C] transition-colors">
                              Read Story
                              <ArrowRight
                                size={14}
                                className="group-hover:translate-x-0.5 transition-transform"
                              />
                            </span>
                          </div>
                        </div>
                      </div>
                    </Link>

                    {/* RIGHT (5 cols): Numbered Top Dispatches + Billboard Ad Card */}
                    <div className="lg:col-span-5 flex flex-col gap-6">
                      {topDispatches.length > 0 && (
                        <div className="bg-white rounded-2xl border border-black/[0.08] p-6 shadow-[0_6px_28px_rgba(0,0,0,0.03)]">
                          <div className="flex items-center justify-between pb-4 mb-2 border-b border-black/[0.08]">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2 h-2 rounded-full bg-[#D4AF37]" />
                              <h3
                                className="text-[15px] font-extrabold uppercase tracking-[0.1em] text-[#0A0A0A]"
                                style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                              >
                                Top Dispatches
                              </h3>
                            </div>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                              Most Read
                            </span>
                          </div>

                          <div className="divide-y divide-black/[0.07]">
                            {topDispatches.map((post, idx) => (
                              <Link
                                key={post.id}
                                href={`/blog/${post.id}`}
                                className="group py-4 first:pt-2 last:pb-1 flex items-start justify-between gap-4"
                              >
                                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                                  <span
                                    className="text-[13px] font-extrabold text-[#D4AF37] pt-0.5 shrink-0 tabular-nums"
                                    style={{ fontFamily: "'Inter Tight', sans-serif" }}
                                  >
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.1em] text-[#8A6914] mb-1">
                                      <span>{post.category || 'News'}</span>
                                      <span className="text-gray-300">&bull;</span>
                                      <span className="text-gray-400 font-medium normal-case tracking-normal">
                                        {getReadingMinutes(post.readingTimeMinutes, post.content)}m read
                                      </span>
                                    </div>
                                    <h4
                                      className="text-[15.5px] font-bold text-[#111111] leading-[1.35] group-hover:text-[#9A7B1C] transition-colors line-clamp-2 mb-1.5"
                                      style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                                    >
                                      {formatHeadline(post.title)}
                                    </h4>
                                    <span className="text-[11.5px] text-gray-400 font-medium">
                                      {formatEditorialDate(post.publishedAt)}
                                    </span>
                                  </div>
                                </div>

                                {post.imageUrl && (
                                  <div className="w-[96px] h-[70px] sm:w-[108px] sm:h-[76px] rounded-xl overflow-hidden bg-gray-100 shrink-0 border border-black/[0.05]">
                                    <img
                                      src={post.imageUrl}
                                      alt={formatHeadline(post.title)}
                                      className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                                    />
                                  </div>
                                )}
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Compact Luxury Billboard CTA Card */}
                      <Link
                        href="/book-ad"
                        className="group relative overflow-hidden rounded-2xl bg-[#0A0A0A] border border-[#D4AF37]/30 p-6 text-white shadow-lg hover:border-[#D4AF37]/70 transition-all"
                      >
                        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-[#D4AF37]/15 blur-2xl pointer-events-none" />
                        <div className="relative z-10 flex flex-col gap-3">
                          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
                            <Sparkles size={12} />
                            <span>Studio Arella Screens</span>
                          </div>
                          <h4
                            className="text-[19px] font-extrabold text-white leading-snug"
                            style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                          >
                            Put Your Brand on Umuahia&apos;s Premier LED Billboard
                          </h4>
                          <p className="text-white/65 text-[13.5px] leading-relaxed">
                            Upload your creative, pick your time slot at Bems Junction, and go live from ₦1,000/min.
                          </p>
                          <div className="pt-1">
                            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4AF37] group-hover:bg-[#e3be42] text-[#0A0A0A] text-[12.5px] font-bold transition-colors">
                              Book Ad Slot
                              <ArrowRight
                                size={14}
                                className="group-hover:translate-x-0.5 transition-transform"
                              />
                            </span>
                          </div>
                        </div>
                      </Link>
                    </div>
                  </section>
                )}

                {/* BELOW THE FOLD: More Coverage & Editor's Grid */}
                {gridStories.length > 0 && (
                  <section className="pt-4">
                    <div className="flex items-center justify-between pb-4 mb-8 border-b border-black/[0.08]">
                      <div className="flex items-center gap-3">
                        <span className="w-1.5 h-6 rounded-full bg-[#D4AF37]" />
                        <h3
                          className="text-[22px] sm:text-[26px] font-extrabold tracking-[-0.02em] text-[#0A0A0A]"
                          style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                        >
                          More Stories &amp; Analysis
                        </h3>
                      </div>
                      <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-gray-400 hidden sm:inline">
                        Studio Arella Archive
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                      {gridStories.map((post) => {
                        const summary = getCleanSummary(post.excerpt, post.content);
                        return (
                          <Link
                            key={post.id}
                            href={`/blog/${post.id}`}
                            className="group bg-white rounded-2xl border border-black/[0.08] overflow-hidden flex flex-col shadow-[0_4px_20px_rgba(0,0,0,0.025)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.07)] hover:-translate-y-0.5 transition-all duration-300"
                          >
                            {/* Clean 16:10 Image Container */}
                            <div className="relative w-full aspect-[16/10] bg-[#141414] overflow-hidden">
                              {post.imageUrl ? (
                                <img
                                  src={post.imageUrl}
                                  alt={formatHeadline(post.title)}
                                  className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500 ease-out"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-white/30">
                                  <Newspaper size={32} />
                                </div>
                              )}
                            </div>

                            {/* Card Body */}
                            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
                              <div className="flex flex-col gap-2.5">
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="px-2.5 py-0.5 rounded bg-[#FAF4E1] text-[#8A6914] font-bold uppercase tracking-[0.09em]">
                                    {post.category || 'News'}
                                  </span>
                                  <span className="text-gray-400 font-medium">
                                    {getReadingMinutes(post.readingTimeMinutes, post.content)} min read
                                  </span>
                                </div>

                                <h4
                                  className="text-[18.5px] sm:text-[19.5px] font-bold text-[#0A0A0A] leading-[1.3] tracking-[-0.015em] group-hover:text-[#9A7B1C] transition-colors line-clamp-3"
                                  style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                                >
                                  {formatHeadline(post.title)}
                                </h4>

                                {summary && (
                                  <p className="text-[#52525B] text-[14px] leading-[1.6] line-clamp-2">
                                    {summary}
                                  </p>
                                )}
                              </div>

                              {/* Card Footer */}
                              <div className="pt-3.5 border-t border-black/[0.06] flex items-center justify-between text-[12px] text-gray-500">
                                <span className="font-medium truncate">
                                  {formatEditorialDate(post.publishedAt)}
                                </span>
                                <div className="flex items-center gap-3 shrink-0">
                                  {typeof post.viewsCount === 'number' && (
                                    <span className="inline-flex items-center gap-1">
                                      <Eye size={13} className="text-gray-400" />
                                      {formatCompactCount(post.viewsCount)}
                                    </span>
                                  )}
                                  <span className="inline-flex items-center gap-1">
                                    <Heart size={13} className="text-gray-400" />
                                    {formatCompactCount(post.likesCount)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Bottom Studio Arella Media Network Strip */}
                <section className="mt-16 rounded-2xl bg-[#0A0A0A] border border-white/10 p-7 sm:p-10 text-white relative overflow-hidden">
                  <div className="absolute -bottom-20 right-10 w-64 h-64 rounded-full bg-[#D4AF37]/10 blur-3xl pointer-events-none" />
                  <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div className="max-w-2xl">
                      <span className="inline-block text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#D4AF37] mb-2">
                        Studio Arella Media Network
                      </span>
                      <h3
                        className="text-[22px] sm:text-[28px] font-extrabold text-white leading-tight mb-2"
                        style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                      >
                        Amplify Your Message Across Digital Billboards &amp; Podcasts
                      </h3>
                      <p className="text-white/65 text-[14.5px] leading-relaxed">
                        Reach thousands of daily commuters in Umuahia or produce broadcast-grade episodes in the Studio Arella Podcast Suite.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <Link
                        href="/book-ad"
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e3be42] text-[#0A0A0A] text-[13.5px] font-bold transition-colors"
                      >
                        <Tv size={16} />
                        Book LED Billboard
                      </Link>
                      <Link
                        href="/podcast/book"
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 text-white text-[13.5px] font-semibold transition-colors"
                      >
                        <Mic size={16} />
                        Book Podcast Studio
                      </Link>
                    </div>
                  </div>
                </section>
              </>
            )}
          </div>
        </div>
      </PageTransition>
    </PublicBlogLayout>
  );
}
