'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Eye,
  Heart,
  Link2,
  List,
  Newspaper,
  Send,
  Share2,
  Sparkles,
} from 'lucide-react';
import PublicBlogLayout from '@/components/layout/PublicBlogLayout';
import { PageTransition } from '@/components/ui/Animations';
import { useToast } from '@/components/ui/ToastProvider';
import { useAuthStore } from '@/store/authStore';
import {
  formatCompactCount,
  formatEditorialDate,
  formatHeadline,
  getReadingMinutes,
} from '@/lib/blogFormat';
import api from '@/lib/api';

export interface BlogPost {
  id: string;
  title: string;
  excerpt?: string | null;
  content: string;
  category: string | null;
  authorName: string | null;
  imageUrl: string | null;
  publishedAt: string;
  readingTimeMinutes: number;
  likesCount: number;
  viewsCount: number;
  commentsCount: number;
  liked?: boolean;
}

interface RelatedPostSummary {
  id: string;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  category: string | null;
  authorName: string | null;
  imageUrl: string | null;
  publishedAt: string;
  readingTimeMinutes?: number | null;
}

type Block = {
  type: 'h2' | 'p' | 'img';
  text: string;
  src?: string;
  alt?: string;
  headingIndex?: number;
};

function parseContent(content: string): Block[] {
  const lines = content.split('\n');
  const blocks: Block[] = [];
  let buf: string[] = [];
  let h2Counter = 0;

  const flush = () => {
    if (buf.length) {
      blocks.push({ type: 'p', text: buf.join(' ') });
      buf = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    const imgMatch = line.match(/^!\[(.*?)\]\((.*?)\)$/);
    if (line.startsWith('## ')) {
      flush();
      blocks.push({
        type: 'h2',
        text: line.slice(3).trim(),
        headingIndex: h2Counter++,
      });
    } else if (imgMatch) {
      flush();
      blocks.push({ type: 'img', text: '', alt: imgMatch[1], src: imgMatch[2] });
    } else if (line === '') {
      flush();
    } else {
      buf.push(line);
    }
  }
  flush();
  return blocks;
}

const FALLBACK_CONTENT = `## Overview
Digital out-of-home media and trusted journalism are transforming how brands and communities connect across Nigeria. Explore the latest insights, policy coverage, and market intelligence from the Studio Arella newsroom.`;

const FALLBACK_POST: BlogPost = {
  id: 'fallback',
  title: 'The Rise of Digital Billboards & High-Impact Media',
  excerpt:
    'How modern digital screens and trusted regional journalism are reshaping audience engagement across Nigeria.',
  content: FALLBACK_CONTENT,
  category: 'BUSINESS',
  authorName: 'Studio Arella Editorial',
  imageUrl: '/billboard.jpg',
  publishedAt: '2025-10-15T00:00:00.000Z',
  readingTimeMinutes: 4,
  likesCount: 120,
  viewsCount: 1450,
  commentsCount: 18,
  liked: false,
};

export default function BlogPostClient({
  initialId,
  initialPost,
}: {
  initialId?: string;
  initialPost?: BlogPost | null;
}) {
  const params = useParams();
  const { toast } = useToast();
  const { user } = useAuthStore();
  const [post, setPost] = useState<BlogPost | null>(initialPost || null);
  const [loading, setLoading] = useState(!initialPost);
  const [liking, setLiking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [readProgress, setReadProgress] = useState(0);
  const [activeHeadingIdx, setActiveHeadingIdx] = useState(0);
  const [relatedPosts, setRelatedPosts] = useState<RelatedPostSummary[]>([]);
  const articleRef = useRef<HTMLElement | null>(null);
  const viewRecordedForId = useRef<string | null>(null);

  const postId = initialId || String(params.id || '');

  // Fetch post & atomically record view
  useEffect(() => {
    if (!postId) return;

    const alreadyCountedInMount = viewRecordedForId.current === postId;
    viewRecordedForId.current = postId;

    const localLiked =
      typeof window !== 'undefined' && localStorage.getItem(`blog_liked_${postId}`) === '1';

    fetch(`/api/blog-fallback/${postId}${alreadyCountedInMount ? '?noView=1' : ''}`)
      .then((res) => {
        if (!res.ok) throw new Error('Not found in internal DB');
        return res.json();
      })
      .then((data) => {
        setPost({ ...data, liked: Boolean(data.liked || localLiked) });
        setLoading(false);
      })
      .catch(() => {
        api
          .get(`/blog/posts/${postId}`)
          .then((res) => {
            if (res.data) setPost({ ...res.data, liked: Boolean(res.data.liked || localLiked) });
            else setPost(FALLBACK_POST);
          })
          .catch(() => {
            setPost(FALLBACK_POST);
          })
          .finally(() => setLoading(false));
      });
  }, [postId]);

  // Fetch related / latest stories for the bottom section
  useEffect(() => {
    fetch('/api/blog-fallback')
      .then((res) => (res.ok ? res.json() : { posts: [] }))
      .then((data) => {
        if (Array.isArray(data.posts)) {
          setRelatedPosts(data.posts);
        }
      })
      .catch(() => {});
  }, []);

  // Reading progress bar & active TOC tracker
  useEffect(() => {
    const handleScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight;
      const totalScrollable = Math.max(1, el.offsetHeight - viewportH * 0.55);
      const scrolled = Math.min(Math.max(0, -rect.top + 120), totalScrollable);
      setReadProgress(Math.min(100, Math.round((scrolled / totalScrollable) * 100)));

      // Active heading highlight
      const headings = el.querySelectorAll<HTMLElement>('[data-toc-idx]');
      let currentIdx = 0;
      headings.forEach((h) => {
        const top = h.getBoundingClientRect().top;
        if (top <= 150) {
          currentIdx = Number(h.dataset.tocIdx || 0);
        }
      });
      setActiveHeadingIdx(currentIdx);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [post?.id, loading]);

  const recordShareMetric = () => {
    if (!post) return;
    setPost((prev) => (prev ? { ...prev, commentsCount: (prev.commentsCount || 0) + 1 } : prev));
    fetch(`/api/blog-fallback/${post.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'share' }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.commentsCount === 'number') {
          setPost((prev) => (prev ? { ...prev, commentsCount: data.commentsCount } : prev));
        }
      })
      .catch(() => {
        api.post(`/blog/posts/${post.id}/share`).catch(() => {});
      });
  };

  const toggleLike = async () => {
    if (!post || liking) return;
    setLiking(true);
    const wasLiked = Boolean(post.liked);
    const nextLiked = !wasLiked;
    const optimisticLikes = Math.max(0, post.likesCount + (nextLiked ? 1 : -1));

    setPost({ ...post, liked: nextLiked, likesCount: optimisticLikes });
    if (typeof window !== 'undefined') {
      if (nextLiked) localStorage.setItem(`blog_liked_${post.id}`, '1');
      else localStorage.removeItem(`blog_liked_${post.id}`);
    }

    try {
      const res = await fetch(`/api/blog-fallback/${post.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: nextLiked ? 'like' : 'unlike',
          userId: (user as any)?.id,
        }),
      });
      if (res.ok) {
        const updated = await res.json();
        setPost((prev) =>
          prev ? { ...prev, liked: nextLiked, likesCount: updated.likesCount } : prev
        );
      } else {
        if (wasLiked) await api.delete(`/blog/posts/${post.id}/like`);
        else await api.post(`/blog/posts/${post.id}/like`);
      }
    } catch {
      setPost((p) =>
        p
          ? { ...p, liked: wasLiked, likesCount: Math.max(0, p.likesCount + (wasLiked ? 1 : -1)) }
          : p
      );
      toast('Could not update your like. Please try again.', 'error');
    } finally {
      setLiking(false);
    }
  };

  const handleCopyLink = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (!shareUrl) return;
    recordShareMetric();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast('Article link copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (!post) return;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    const cleanTitle = formatHeadline(post.title) || 'Studio Arella News';
    recordShareMetric();

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: cleanTitle,
          text: post.excerpt || cleanTitle,
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled share sheet
      }
    }
    if (shareUrl && typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast('Article link copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleSocialWindow = (platform: 'whatsapp' | 'x') => {
    if (!post || typeof window === 'undefined') return;
    const shareUrl = window.location.href;
    const cleanTitle = formatHeadline(post.title);
    recordShareMetric();

    const targetUrl =
      platform === 'whatsapp'
        ? `https://api.whatsapp.com/send?text=${encodeURIComponent(`${cleanTitle} — ${shareUrl}`)}`
        : `https://twitter.com/intent/tweet?text=${encodeURIComponent(cleanTitle)}&url=${encodeURIComponent(shareUrl)}`;

    window.open(targetUrl, '_blank', 'noopener,noreferrer');
  };

  const scrollToHeading = (idx: number) => {
    const el = document.getElementById(`article-section-${idx}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveHeadingIdx(idx);
    }
  };

  const currentPost = post || FALLBACK_POST;
  const blocks = useMemo(
    () => parseContent(currentPost.content || FALLBACK_CONTENT),
    [currentPost.content]
  );
  const toc = useMemo(
    () =>
      blocks
        .filter((b) => b.type === 'h2')
        .map((b) => ({ text: b.text, index: b.headingIndex ?? 0 })),
    [blocks]
  );

  // Avoid showing excerpt standfirst if it simply duplicates the opening sentence of paragraph 1
  const standfirst = useMemo(() => {
    const ex = (currentPost.excerpt || '').trim();
    if (!ex) return '';
    const firstP = blocks.find((b) => b.type === 'p')?.text.trim() || '';
    const normalizedEx = ex.replace(/\.\.\.$/, '').trim().toLowerCase();
    if (normalizedEx.length > 30 && firstP.toLowerCase().startsWith(normalizedEx.slice(0, 65))) {
      return '';
    }
    return ex;
  }, [currentPost.excerpt, blocks]);

  // Pick 3 related stories (prioritize same category, exclude current post)
  const curatedRelated = useMemo(() => {
    const others = relatedPosts.filter((p) => p.id !== currentPost.id);
    const currentCat = (currentPost.category || '').toUpperCase();
    const sameCategory = others.filter((p) => (p.category || '').toUpperCase() === currentCat);
    const differentCategory = others.filter(
      (p) => (p.category || '').toUpperCase() !== currentCat
    );
    return [...sameCategory, ...differentCategory].slice(0, 3);
  }, [relatedPosts, currentPost.id, currentPost.category]);

  if (loading) {
    return (
      <PublicBlogLayout>
        <PageTransition>
          <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-12 animate-pulse">
            <div className="h-4 w-36 bg-black/[0.06] rounded mb-6" />
            <div className="h-11 w-11/12 bg-black/[0.08] rounded mb-3" />
            <div className="h-11 w-3/4 bg-black/[0.08] rounded mb-8" />
            <div className="w-full aspect-[16/9] bg-black/[0.07] rounded-2xl mb-10" />
            <div className="space-y-4 max-w-[700px]">
              <div className="h-4 w-full bg-black/[0.06] rounded" />
              <div className="h-4 w-11/12 bg-black/[0.06] rounded" />
              <div className="h-4 w-4/5 bg-black/[0.06] rounded" />
            </div>
          </div>
        </PageTransition>
      </PublicBlogLayout>
    );
  }

  const displayHeadline = formatHeadline(currentPost.title);
  const readingMins = getReadingMinutes(currentPost.readingTimeMinutes, currentPost.content);
  let firstParagraphRendered = false;

  return (
    <PublicBlogLayout>
      {/* Top Champagne-Gold Reading Progress Bar */}
      <div className="fixed top-0 left-0 right-0 z-[70] h-[3px] bg-transparent pointer-events-none">
        <div
          className="h-full bg-[#D4AF37] transition-[width] duration-150 ease-out shadow-[0_0_8px_rgba(212,175,55,0.6)]"
          style={{ width: `${readProgress}%` }}
        />
      </div>

      <PageTransition>
        <article ref={articleRef} className="w-full bg-[#FAF9F6] pb-20">
          {/* Editorial Article Header — Placed Cleanly ABOVE the Hero Photo */}
          <div className="w-full bg-white border-b border-black/[0.07]">
            <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-8 sm:pt-10 sm:pb-10">
              {/* Breadcrumb & Category Meta */}
              <div className="flex flex-wrap items-center gap-3 mb-5 text-[12px]">
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-1.5 text-gray-500 hover:text-[#0A0A0A] font-semibold transition-colors"
                >
                  <ArrowLeft size={14} />
                  <span>All News</span>
                </Link>
                <span className="text-gray-300">/</span>
                <Link
                  href={
                    currentPost.category
                      ? `/blog?category=${encodeURIComponent(currentPost.category.toUpperCase())}`
                      : '/blog'
                  }
                  className="px-2.5 py-0.5 rounded bg-[#D4AF37]/15 text-[#8A6914] hover:bg-[#D4AF37]/25 font-bold uppercase tracking-[0.11em] text-[11px] transition-colors"
                >
                  {currentPost.category || 'News'}
                </Link>
                <span className="text-gray-300">&bull;</span>
                <span className="inline-flex items-center gap-1 text-gray-500 font-medium">
                  <Clock size={13} />
                  {readingMins} min read
                </span>
              </div>

              {/* Authoritative Title-Case Headline */}
              <h1
                className="max-w-[960px] text-[28px] sm:text-[38px] lg:text-[44px] font-extrabold text-[#0A0A0A] leading-[1.15] tracking-[-0.025em] mb-4"
                style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
              >
                {displayHeadline}
              </h1>

              {/* Standfirst / Deck */}
              {standfirst && (
                <p className="max-w-[840px] text-[16.5px] sm:text-[18.5px] text-[#4B5563] leading-[1.6] mb-6 font-normal">
                  {standfirst}
                </p>
              )}

              {/* Byline + Quick Social Share Bar */}
              <div className="pt-5 border-t border-black/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {/* Author & Date */}
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-[#0A0A0A] flex items-center justify-center p-2 shrink-0 shadow-sm">
                    <img
                      src="/logo-white.png"
                      alt="Studio Arella"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[14px] font-bold text-[#0A0A0A] leading-snug">
                      {currentPost.authorName || 'Studio Arella News'}
                    </span>
                    <div className="flex items-center gap-2 text-[12.5px] text-gray-500">
                      <span>{formatEditorialDate(currentPost.publishedAt, 'long')}</span>
                      <span>&bull;</span>
                      <span className="inline-flex items-center gap-1">
                        <Eye size={13} className="text-gray-400" />
                        {formatCompactCount(currentPost.viewsCount)} views
                      </span>
                    </div>
                  </div>
                </div>

                {/* Instant Share & Like Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleLike}
                    disabled={liking}
                    title="Like this story"
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12.5px] font-semibold border transition-all cursor-pointer ${
                      currentPost.liked
                        ? 'bg-[#0A0A0A] text-[#D4AF37] border-[#0A0A0A]'
                        : 'bg-[#FAF9F6] text-[#1F2937] border-black/10 hover:border-black/25'
                    }`}
                  >
                    <Heart
                      size={14}
                      fill={currentPost.liked ? '#D4AF37' : 'none'}
                      className={currentPost.liked ? 'text-[#D4AF37]' : 'text-gray-600'}
                    />
                    <span>{formatCompactCount(currentPost.likesCount)}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSocialWindow('whatsapp')}
                    title="Share on WhatsApp"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#128C7E] border border-[#25D366]/25 text-[12.5px] font-semibold transition-colors cursor-pointer"
                  >
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSocialWindow('x')}
                    title="Share on X (Twitter)"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAF9F6] hover:bg-black/[0.06] text-[#111111] border border-black/10 text-[12.5px] font-semibold transition-colors cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                    </svg>
                    <span className="hidden sm:inline">Post</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyLink}
                    title="Copy article link"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FAF9F6] hover:bg-black/[0.06] text-[#111111] border border-black/10 text-[12.5px] font-semibold transition-colors cursor-pointer"
                  >
                    {copied ? <Check size={14} className="text-emerald-600" /> : <Link2 size={14} />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Framed Uncropped Hero Photograph — Faces & Full Framing Preserved */}
          {(currentPost.imageUrl || FALLBACK_POST.imageUrl) && (
            <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-9">
              <figure className="w-full rounded-2xl overflow-hidden bg-[#0F0F0F] border border-black/[0.08] shadow-[0_12px_36px_rgba(0,0,0,0.07)]">
                <img
                  src={currentPost.imageUrl || FALLBACK_POST.imageUrl || '/billboard.jpg'}
                  alt={displayHeadline}
                  className="w-full h-auto max-h-[660px] object-contain mx-auto block"
                />
              </figure>
            </div>
          )}

          {/* Main 2-Column Editorial Layout */}
          <div className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 pt-9 sm:pt-12">
            <div className="flex flex-col lg:flex-row items-start gap-10 lg:gap-12">
              {/* Left Column: Full Uninterrupted Article Text */}
              <div className="flex-1 min-w-0 w-full bg-white rounded-2xl border border-black/[0.07] p-6 sm:p-10 lg:p-12 shadow-[0_4px_24px_rgba(0,0,0,0.025)]">
                <div className="max-w-[680px]">
                  {blocks.map((b, i) => {
                    if (b.type === 'h2') {
                      const hIdx = b.headingIndex ?? 0;
                      return (
                        <h2
                          key={i}
                          id={`article-section-${hIdx}`}
                          data-toc-idx={hIdx}
                          className="scroll-mt-28 text-[#0A0A0A] font-extrabold text-[22px] sm:text-[25px] leading-[1.3] tracking-[-0.02em] mt-10 mb-4 pt-2 border-t border-black/[0.06] first:mt-0 first:pt-0 first:border-t-0"
                          style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                        >
                          {b.text}
                        </h2>
                      );
                    }

                    if (b.type === 'img') {
                      return (
                        <figure key={i} className="my-8">
                          <div className="rounded-xl overflow-hidden border border-black/[0.08] bg-[#0F0F0F]">
                            <img
                              src={b.src}
                              alt={b.alt || displayHeadline}
                              className="w-full h-auto max-h-[540px] object-contain mx-auto block"
                            />
                          </div>
                          {b.alt && (
                            <figcaption className="mt-2.5 text-[12.5px] text-gray-500 leading-relaxed">
                              {b.alt}
                            </figcaption>
                          )}
                        </figure>
                      );
                    }

                    const isLeadParagraph = !firstParagraphRendered;
                    firstParagraphRendered = true;

                    return (
                      <p
                        key={i}
                        className={`text-[#1F2937] text-[17px] sm:text-[18px] leading-[1.82] mb-6 ${
                          isLeadParagraph ? 'text-[#111827] font-normal' : ''
                        }`}
                      >
                        {b.text}
                      </p>
                    );
                  })}
                </div>

                {/* End-of-Story Engagement & Share Strip */}
                <div className="mt-10 pt-7 border-t border-black/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-gray-400">
                      Filed Under:
                    </span>
                    <Link
                      href={
                        currentPost.category
                          ? `/blog?category=${encodeURIComponent(currentPost.category.toUpperCase())}`
                          : '/blog'
                      }
                      className="px-3 py-1 rounded-full bg-[#FAF4E1] text-[#8A6914] text-[11.5px] font-bold uppercase tracking-[0.09em] hover:bg-[#D4AF37]/25 transition-colors"
                    >
                      {currentPost.category || 'News'}
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSocialWindow('whatsapp')}
                      className="px-3.5 py-2 rounded-lg bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#128C7E] text-[12.5px] font-semibold transition-colors cursor-pointer"
                    >
                      Share on WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={handleNativeShare}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A0A0A] hover:bg-[#1f1f1f] text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
                    >
                      <Share2 size={14} />
                      <span>Share Story</span>
                    </button>
                  </div>
                </div>

                {/* Contextual Studio Arella CTA Banner */}
                <div className="mt-10 p-6 sm:p-8 rounded-2xl bg-[#0A0A0A] border border-[#D4AF37]/30 text-white relative overflow-hidden">
                  <div className="absolute -top-12 -right-12 w-48 h-48 bg-[#D4AF37]/15 rounded-full blur-3xl pointer-events-none" />
                  <div className="relative z-10">
                    <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#D4AF37] bg-[#D4AF37]/10 px-3 py-1 rounded-full mb-3">
                      <Sparkles size={12} />
                      Studio Arella Platform
                    </span>
                    <h3
                      className="text-[20px] sm:text-[24px] font-extrabold text-white mb-2 leading-snug"
                      style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                    >
                      Advertise on Digital Billboards or Book the Podcast Studio
                    </h3>
                    <p className="text-white/65 text-[14.5px] leading-relaxed mb-6 max-w-xl">
                      Launch high-visibility LED billboard campaigns at Bems Junction, Umuahia in minutes — or record broadcast-quality shows with Studio Arella.
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href="/book-ad"
                        className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#e3be42] text-[#0A0A0A] font-bold text-[13.5px] transition-colors"
                      >
                        Book Billboard Slot &rarr;
                      </Link>
                      {!user && (
                        <Link
                          href="/auth/register"
                          className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-[13.5px] border border-white/15 transition-colors"
                        >
                          Create Free Account
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Sticky Interactive Rail */}
              <aside className="w-full lg:w-[320px] shrink-0 lg:sticky lg:top-24 flex flex-col gap-5">
                {/* Live Metrics Pill Card */}
                <div className="bg-white rounded-2xl border border-black/[0.07] p-4 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={toggleLike}
                      disabled={liking}
                      title="Like this article"
                      className={`flex flex-col items-center justify-center py-2.5 px-2 rounded-xl border transition-all cursor-pointer ${
                        currentPost.liked
                          ? 'bg-[#0A0A0A] border-[#0A0A0A] text-[#D4AF37]'
                          : 'bg-[#FAF9F6] border-black/[0.06] hover:border-[#D4AF37] text-[#111111]'
                      }`}
                    >
                      <Heart
                        size={16}
                        fill={currentPost.liked ? '#D4AF37' : 'none'}
                        className={currentPost.liked ? 'text-[#D4AF37]' : 'text-[#9A7B1C]'}
                      />
                      <span className="text-[13px] font-bold mt-1 tabular-nums">
                        {formatCompactCount(currentPost.likesCount)}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider opacity-60">Likes</span>
                    </button>

                    <div
                      title="Total article views"
                      className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl bg-[#FAF9F6] border border-black/[0.06] text-[#111111]"
                    >
                      <Eye size={16} className="text-gray-500" />
                      <span className="text-[13px] font-bold mt-1 tabular-nums">
                        {formatCompactCount(currentPost.viewsCount)}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-gray-400">
                        Views
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleNativeShare}
                      title="Share this article"
                      className="flex flex-col items-center justify-center py-2.5 px-2 rounded-xl bg-[#FAF9F6] border border-black/[0.06] hover:border-[#D4AF37] text-[#111111] transition-all cursor-pointer"
                    >
                      <Send size={16} className="text-gray-600" />
                      <span className="text-[13px] font-bold mt-1 tabular-nums">
                        {formatCompactCount(currentPost.commentsCount)}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-gray-400">
                        Shares
                      </span>
                    </button>
                  </div>
                </div>

                {/* Clickable Table of Contents (Full Wrapping Titles, Smooth Scroll) */}
                {toc.length > 0 && (
                  <div className="bg-white rounded-2xl border border-black/[0.07] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                    <div className="flex items-center gap-2 pb-3 mb-3 border-b border-black/[0.07]">
                      <List size={15} className="text-[#9A7B1C]" />
                      <span className="text-[11.5px] font-bold uppercase tracking-[0.12em] text-[#0A0A0A]">
                        In This Article
                      </span>
                    </div>
                    <nav className="flex flex-col gap-1.5" aria-label="Table of contents">
                      {toc.map((item) => {
                        const isActive = activeHeadingIdx === item.index;
                        return (
                          <button
                            key={item.index}
                            type="button"
                            onClick={() => scrollToHeading(item.index)}
                            className={`text-left px-3 py-2 rounded-lg text-[13.5px] leading-snug transition-all flex items-start gap-2.5 cursor-pointer ${
                              isActive
                                ? 'bg-[#FAF4E1] text-[#0A0A0A] font-semibold'
                                : 'text-gray-600 hover:bg-black/[0.03] hover:text-[#0A0A0A]'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 transition-colors ${
                                isActive ? 'bg-[#D4AF37]' : 'bg-gray-300'
                              }`}
                            />
                            <span className="break-words">{item.text}</span>
                          </button>
                        );
                      })}
                    </nav>
                  </div>
                )}

                {/* Dispatch Metadata Card */}
                <div className="bg-white rounded-2xl border border-black/[0.07] p-5 shadow-[0_4px_20px_rgba(0,0,0,0.02)]">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.12em] text-gray-400 pb-3 mb-3 border-b border-black/[0.07]">
                    Dispatch Details
                  </span>
                  <dl className="grid grid-cols-2 gap-y-4 gap-x-3 text-[13px]">
                    <div>
                      <dt className="text-gray-400 text-[11.5px] mb-0.5">Published</dt>
                      <dd className="font-semibold text-[#0A0A0A]">
                        {formatEditorialDate(currentPost.publishedAt)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-gray-400 text-[11.5px] mb-0.5">Desk</dt>
                      <dd className="font-semibold text-[#8A6914]">
                        {currentPost.category || 'News'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-gray-400 text-[11.5px] mb-0.5">Read Time</dt>
                      <dd className="font-semibold text-[#0A0A0A]">{readingMins} Minutes</dd>
                    </div>
                    <div>
                      <dt className="text-gray-400 text-[11.5px] mb-0.5">Byline</dt>
                      <dd className="font-semibold text-[#0A0A0A] truncate">
                        {currentPost.authorName || 'Studio Arella'}
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Sidebar Billboard Promo */}
                <Link
                  href="/book-ad"
                  className="group rounded-2xl bg-[#0A0A0A] border border-[#D4AF37]/30 p-5 text-white hover:border-[#D4AF37]/70 transition-all"
                >
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">
                    Bems Screens &middot; Umuahia
                  </span>
                  <h4
                    className="text-[16.5px] font-extrabold text-white leading-snug mt-1.5 mb-2"
                    style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                  >
                    Go Live on Our Digital Billboard Today
                  </h4>
                  <span className="inline-flex items-center gap-1 text-[12.5px] font-bold text-[#D4AF37] group-hover:underline">
                    Reserve a Slot
                    <ArrowRight size={13} />
                  </span>
                </Link>
              </aside>
            </div>
          </div>

          {/* Related Stories Grid ("More From Studio Arella") */}
          {curatedRelated.length > 0 && (
            <section className="w-full max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-12 border-t border-black/[0.08]">
              <div className="flex items-center justify-between gap-4 mb-7">
                <div className="flex items-center gap-2.5">
                  <span className="w-1.5 h-6 rounded-full bg-[#D4AF37]" />
                  <h3
                    className="text-[22px] sm:text-[26px] font-extrabold text-[#0A0A0A] tracking-[-0.02em]"
                    style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                  >
                    More From Studio Arella
                  </h3>
                </div>
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0A0A0A] hover:text-[#9A7B1C] transition-colors"
                >
                  <span>View All News</span>
                  <ArrowRight size={14} />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {curatedRelated.map((item) => (
                  <Link
                    key={item.id}
                    href={`/blog/${item.id}`}
                    className="group bg-white rounded-2xl border border-black/[0.08] overflow-hidden flex flex-col shadow-[0_4px_18px_rgba(0,0,0,0.025)] hover:shadow-[0_12px_30px_rgba(0,0,0,0.07)] hover:-translate-y-0.5 transition-all duration-300"
                  >
                    <div className="relative w-full aspect-[16/10] bg-[#141414] overflow-hidden">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={formatHeadline(item.title)}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/30">
                          <Newspaper size={28} />
                        </div>
                      )}
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11px] mb-2">
                          <span className="px-2 py-0.5 rounded bg-[#FAF4E1] text-[#8A6914] font-bold uppercase tracking-[0.09em]">
                            {item.category || 'News'}
                          </span>
                          <span className="text-gray-400 font-medium">
                            {getReadingMinutes(item.readingTimeMinutes, item.content)}m read
                          </span>
                        </div>
                        <h4
                          className="text-[16.5px] font-bold text-[#0A0A0A] leading-[1.32] group-hover:text-[#9A7B1C] transition-colors line-clamp-3"
                          style={{ fontFamily: "'Inter Tight', 'DM Sans', sans-serif" }}
                        >
                          {formatHeadline(item.title)}
                        </h4>
                      </div>

                      <div className="pt-3 border-t border-black/[0.06] text-[12px] text-gray-400 font-medium">
                        {formatEditorialDate(item.publishedAt)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </article>
      </PageTransition>
    </PublicBlogLayout>
  );
}
