'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Search,
  Sun,
  RotateCcw,
  Bell,
  PanelRightClose,
  Star,
  Layout,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Image as ImageIcon,
} from 'lucide-react';

interface BlogPostRecord {
  id: string;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  category?: string | null;
  status?: 'published' | 'draft' | string | null;
  authorName?: string | null;
  author_name?: string | null;
  imageUrl?: string | null;
  image_url?: string | null;
  publishedAt?: string | null;
  published_at?: string | null;
  createdAt?: string | null;
  created_at?: string | null;
}

const ROLE_STATUS_OPTIONS = [
  { key: 'published', label: 'Published' },
  { key: 'draft', label: 'Draft' },
] as const;

function normalizePostStatus(status?: string | null): 'PUBLISHED' | 'DRAFT' {
  const s = (status || 'published').toLowerCase().trim();
  return s === 'draft' ? 'DRAFT' : 'PUBLISHED';
}

function formatPostDate(post: BlogPostRecord): string {
  const raw =
    post.published_at ||
    post.publishedAt ||
    post.created_at ||
    post.createdAt;
  if (!raw) return '—';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export default function AdminBlogPage() {
  const { user } = useAuthStore();
  const { toast } = useToast();

  const [posts, setPosts] = useState<BlogPostRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Search state (top bar + page search bar)
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // "Select role" status dropdown inside table header
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [hoveredRoleIdx, setHoveredRoleIdx] = useState<number | null>(null);

  // Filter modal state (Category filter)
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [draftCategories, setDraftCategories] = useState<string[]>([]);

  // Row Action popup menu state
  const [openActionPostId, setOpenActionPostId] = useState<string | null>(null);
  const [hoveredActionIdx, setHoveredActionIdx] = useState<number | null>(null);

  // Sorting
  const [sortBy, setSortBy] = useState<'article' | 'category' | 'status' | 'date'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pageSizeDropdownOpen, setPageSizeDropdownOpen] = useState(false);

  // Create / Edit Article State
  const [editingPost, setEditingPost] = useState<Partial<BlogPostRecord> | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [postStatus, setPostStatus] = useState<'published' | 'draft'>('published');
  const [saving, setSaving] = useState(false);

  // Delete Modal State
  const [deleteTarget, setDeleteTarget] = useState<BlogPostRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/blog/posts/admin');
      setPosts(Array.isArray(res.data?.posts) ? res.data.posts : []);
    } catch {
      toast('Failed to load blog posts', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  // Distinct categories for Filter Popup
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    posts.forEach((p) => {
      const cat = (p.category || 'TECHNOLOGY').trim().toUpperCase();
      if (cat) set.add(cat);
    });
    if (set.size === 0) {
      ['TECHNOLOGY', 'BUSINESS', 'CULTURE', 'POLITICS'].forEach((c) => set.add(c));
    }
    return Array.from(set);
  }, [posts]);

  const visibleFilterCategories = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    if (!q) return availableCategories;
    return availableCategories.filter((c) => c.toLowerCase().includes(q));
  }, [availableCategories, filterSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput);
    setCurrentPage(1);
  };

  const handleSort = (col: 'article' | 'category' | 'status' | 'date') => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'date' ? 'desc' : 'asc');
    }
  };

  const filteredPosts = useMemo(() => {
    const q = (appliedSearch || searchInput).trim().toLowerCase();

    const list = posts.filter((p) => {
      const postTitle = (p.title || '').toLowerCase();
      const postAuthor = (p.author_name || p.authorName || 'Studio Arella').toLowerCase();
      const postCategory = (p.category || 'TECHNOLOGY').trim().toUpperCase();
      const postExcerpt = (p.excerpt || '').toLowerCase();
      const normalizedStatus = normalizePostStatus(p.status);

      const matchesSearch =
        !q ||
        postTitle.includes(q) ||
        postAuthor.includes(q) ||
        postCategory.toLowerCase().includes(q) ||
        postExcerpt.includes(q);

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'published' && normalizedStatus === 'PUBLISHED') ||
        (statusFilter === 'draft' && normalizedStatus === 'DRAFT');

      const matchesCategory =
        selectedCategories.length === 0 || selectedCategories.includes(postCategory);

      return matchesSearch && matchesStatus && matchesCategory;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'article') {
        cmp = (a.title || '').localeCompare(b.title || '');
      } else if (sortBy === 'category') {
        cmp = (a.category || 'TECHNOLOGY').localeCompare(b.category || 'TECHNOLOGY');
      } else if (sortBy === 'status') {
        cmp = normalizePostStatus(a.status).localeCompare(normalizePostStatus(b.status));
      } else {
        const da = new Date(
          a.published_at || a.publishedAt || a.created_at || a.createdAt || 0
        ).getTime();
        const db = new Date(
          b.published_at || b.publishedAt || b.created_at || b.createdAt || 0
        ).getTime();
        cmp = da - db;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [
    posts,
    appliedSearch,
    searchInput,
    statusFilter,
    selectedCategories,
    sortBy,
    sortDir,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchInput, appliedSearch, statusFilter, selectedCategories, pageSize]);

  const totalRecords = filteredPosts.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedPosts = filteredPosts.slice(startIdx, startIdx + pageSize);

  const visiblePageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxButtons = 4;
    let start = Math.max(1, safePage - 1);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    for (let p = start; p <= end; p++) {
      pages.push(p);
    }
    return pages;
  }, [safePage, totalPages]);

  const openCreatePost = () => {
    setOpenActionPostId(null);
    setEditingPost({});
    setTitle('');
    setCategory('TECHNOLOGY');
    setAuthorName(user?.name || 'Studio Arella');
    setExcerpt('');
    setContent('');
    setImageUrl('');
    setPostStatus('published');
  };

  const openEditPost = (post: BlogPostRecord) => {
    setOpenActionPostId(null);
    setEditingPost(post);
    setTitle(post.title || '');
    setCategory(post.category || 'TECHNOLOGY');
    setAuthorName(post.author_name || post.authorName || user?.name || 'Studio Arella');
    setExcerpt(post.excerpt || '');
    setContent(post.content || '');
    setImageUrl(post.image_url || post.imageUrl || '');
    setPostStatus(normalizePostStatus(post.status) === 'DRAFT' ? 'draft' : 'published');
  };

  const resetForm = () => {
    setEditingPost(null);
    setTitle('');
    setCategory('');
    setAuthorName('');
    setExcerpt('');
    setContent('');
    setImageUrl('');
    setPostStatus('published');
  };

  const handleSavePost = async (
    e: React.FormEvent,
    overrideStatus?: 'published' | 'draft'
  ) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      toast('Title and article content are required', 'error');
      return;
    }

    const targetStatus = overrideStatus || postStatus;
    setSaving(true);
    const payload = {
      title: title.trim(),
      category: (category.trim() || 'TECHNOLOGY').toUpperCase(),
      excerpt: excerpt.trim() || title.trim(),
      content,
      image_url: imageUrl.trim() || undefined,
      status: targetStatus,
      author_name: authorName.trim() || user?.name || 'Studio Arella',
    };

    try {
      if (editingPost && editingPost.id) {
        await api.put(`/blog/posts/${editingPost.id}`, payload);
        toast('Article updated successfully', 'success');
      } else {
        await api.post('/blog/posts', payload);
        toast(
          targetStatus === 'draft'
            ? 'Draft saved successfully'
            : 'Article published successfully',
          'success'
        );
      }
      resetForm();
      fetchPosts();
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to save article', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/blog/posts/${deleteTarget.id}`);
      setPosts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast('Article deleted successfully', 'success');
      setDeleteTarget(null);
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to delete article', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const openFilterModal = () => {
    setDraftCategories(selectedCategories);
    setFilterSearch('');
    setFilterModalOpen(true);
  };

  const toggleDraftCategory = (cat: string) => {
    setDraftCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const applyFilterModal = () => {
    setSelectedCategories(draftCategories);
    setFilterModalOpen(false);
  };

  const selectedRoleLabel =
    statusFilter === 'all'
      ? 'Select role'
      : ROLE_STATUS_OPTIONS.find((o) => o.key === statusFilter)?.label ||
        'Select role';

  const activeRoleIdx = ROLE_STATUS_OPTIONS.findIndex((o) => o.key === statusFilter);
  const roleIndicatorIdx = hoveredRoleIdx !== null ? hoveredRoleIdx : activeRoleIdx;
  const roleThumbTop = roleIndicatorIdx >= 0 ? [9, 34][roleIndicatorIdx] ?? 9 : 9;

  const actionThumbTop =
    hoveredActionIdx !== null ? [6, 25, 44][hoveredActionIdx] ?? 9 : 9;

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto text-[#06152B] font-sans pb-12">
      {/* ── TOP HEADER / BREADCRUMB BAR (Figma SnowUI Specification) ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-black/10">
        <div className="flex items-center gap-2.5 text-xs text-[#000000]/60">
          <button
            type="button"
            className="p-1 hover:text-[#06152B] transition-colors"
            title="Toggle Sidebar"
          >
            <Layout size={16} />
          </button>
          <button
            type="button"
            className="p-1 hover:text-[#06152B] transition-colors"
            title="Favorites"
          >
            <Star size={16} />
          </button>
          <span className="text-[#000000]/40">/</span>
          <Link href="/admin" className="text-[#000000] font-medium hover:underline">
            Admin
          </Link>
          <span className="text-[#000000]/40">/</span>
          <Link
            href="/admin/users"
            className="text-[#000000]/40 hover:text-black transition-colors"
          >
            All users
          </Link>
          <span className="text-[#000000]/40">/</span>
          <span className="text-[#000000] font-medium">Default</span>
        </div>

        <div className="flex items-center gap-4 self-end md:self-auto">
          <div className="relative flex items-center bg-black/5 rounded-full px-3 py-1.5 w-44 md:w-56">
            <Search size={14} className="text-[#000000]/40 mr-2 shrink-0" />
            <input
              type="text"
              placeholder="Search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setAppliedSearch(e.target.value);
              }}
              className="bg-transparent border-none outline-none text-xs w-full text-[#06152B] placeholder:text-[#000000]/40"
            />
            <kbd className="hidden sm:inline-block text-[10px] text-[#000000]/40 border border-black/10 rounded px-1 ml-1 font-mono">
              /
            </kbd>
          </div>

          <div className="flex items-center gap-2 text-[#000000]/70">
            <button
              type="button"
              className="p-1.5 hover:bg-black/5 rounded-full transition-colors"
              title="Theme"
            >
              <Sun size={16} />
            </button>
            <button
              type="button"
              className="p-1.5 hover:bg-black/5 rounded-full transition-colors cursor-pointer"
              title="Refresh Articles"
              onClick={fetchPosts}
            >
              <RotateCcw size={16} />
            </button>
            <button
              type="button"
              className="p-1.5 hover:bg-black/5 rounded-full transition-colors"
              title="Notifications"
            >
              <Bell size={16} />
            </button>
            <button
              type="button"
              className="p-1.5 hover:bg-black/5 rounded-full transition-colors"
              title="Toggle Panel"
            >
              <PanelRightClose size={16} />
            </button>
            <div className="w-6 h-6 rounded-full bg-slate-800 overflow-hidden flex items-center justify-center text-[10px] font-bold text-white shadow-xs">
              A
            </div>
          </div>
        </div>
      </div>

      {editingPost !== null ? (
        /* ── CREATE / EDIT POST EDITOR VIEW ── */
        <div className="max-w-[1142px] space-y-5 pt-1">
          <div className="flex items-center justify-between">
            <div>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 text-[13px] font-normal text-[#06152B] hover:text-[#D4AF37] transition-colors cursor-pointer mb-2"
              >
                <span>&lt; BACK</span>
              </button>
              <h1 className="text-[25.63px] font-bold leading-[33px] text-[#06152B]">
                {editingPost.id ? 'Edit blog' : 'New post'}
              </h1>
            </div>
          </div>

          <form
            onSubmit={(e) => handleSavePost(e)}
            className="bg-white rounded-[12px] border border-[#E5E7EB] p-6 sm:p-8 space-y-5 shadow-[0_1px_3px_rgba(16,24,40,0.03)]"
          >
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#101828]">
                Article Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Bemsoft, Zinox, Linkserve recognized as the..."
                className="w-full h-[48px] px-4 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[8px] text-sm text-[#06152B] outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#101828]">
                  Category
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="TECHNOLOGY"
                  className="w-full h-[48px] px-4 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[8px] text-sm text-[#06152B] outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#101828]">
                  Author
                </label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Studio Arella"
                  className="w-full h-[48px] px-4 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[8px] text-sm text-[#06152B] outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#101828]">
                  Status
                </label>
                <select
                  value={postStatus}
                  onChange={(e) =>
                    setPostStatus(e.target.value === 'draft' ? 'draft' : 'published')
                  }
                  className="w-full h-[48px] px-4 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[8px] text-sm text-[#06152B] outline-none transition-colors cursor-pointer"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#101828]">
                Cover Image URL
              </label>
              <div className="relative flex items-center">
                <ImageIcon
                  size={16}
                  className="absolute left-3.5 text-[#5F6D7E] pointer-events-none"
                />
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/... or /uploads/news/..."
                  className="w-full h-[48px] pl-10 pr-4 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[8px] text-sm text-[#06152B] outline-none transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#101828]">
                Excerpt (Short Summary)
              </label>
              <textarea
                rows={2}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="Brief synopsis for blog listing cards and social previews..."
                className="w-full p-3.5 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[8px] text-sm text-[#06152B] outline-none transition-colors resize-y"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-[#101828]">
                Content (Markdown supported) *
              </label>
              <textarea
                required
                rows={12}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="## Heading&#10;&#10;Write your editorial article content here..."
                className="w-full p-4 bg-white border border-[#D7D7D7] focus:border-[#D4AF37] rounded-[8px] text-sm font-mono leading-relaxed text-[#06152B] outline-none transition-colors resize-y"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="h-[44px] px-6 bg-white hover:bg-slate-50 border border-[rgba(162,161,168,0.3)] rounded-[8px] text-sm font-normal text-[#16151C] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={(e) => handleSavePost(e as any, 'draft')}
                className="h-[44px] px-6 bg-white hover:bg-slate-50 border border-[#D7D7D7] rounded-[8px] text-sm font-medium text-[#06152B] transition-colors cursor-pointer disabled:opacity-50"
              >
                Save as Draft
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-[44px] px-7 bg-[#FED757] hover:bg-[#fecb2e] rounded-[6px] text-sm font-medium text-[#000000] transition-colors cursor-pointer disabled:opacity-50"
              >
                {saving
                  ? 'Saving...'
                  : editingPost.id
                  ? 'Save Changes'
                  : 'Publish Post'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* ── PAGE HEADING (Figma: "Blogs & Editorial Manager", 25.63px Bold #06152B) ── */}
          <div className="pt-1">
            <h1 className="text-[25.63px] font-bold leading-[33px] text-[#06152B]">
              Blogs &amp; Editorial Manager
            </h1>
          </div>

          {/* ── SEARCH BAR + GOLD SEARCH BUTTON + WHITE FILTER BUTTON (Exact Figma Row) ── */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-4 pt-1 pb-5"
          >
            {/* Search Input (410 × 48px, #FFFFFF, border #D7D7D7, radius 8px) */}
            <div className="flex items-center gap-2.5 w-full sm:w-[410px] h-[48px] px-4 bg-white border border-[#D7D7D7] rounded-[8px] focus-within:border-[#D4AF37] transition-colors">
              <Search size={18} className="text-[#5F6D7E] shrink-0" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (!e.target.value) setAppliedSearch('');
                }}
                placeholder="Search by campaign info or client"
                className="bg-transparent border-none outline-none w-full text-[12px] font-normal leading-[16px] text-[#06152B] placeholder:text-[#5F6D7E]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                  }}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Gold Search Button (120 × 48px, #FED757, radius 6px) */}
            <button
              type="submit"
              className="w-[120px] h-[48px] bg-[#FED757] hover:bg-[#fecb2e] rounded-[6px] text-[16px] font-normal leading-[21px] text-[#000000] flex items-center justify-center transition-all cursor-pointer active:scale-[0.98]"
            >
              Search
            </button>

            {/* White Filter Button (117 × 50px, #FFFFFF, border #D7D7D7, radius 10px) */}
            <button
              type="button"
              onClick={openFilterModal}
              className="min-w-[117px] h-[50px] px-5 bg-white hover:bg-slate-50 border border-[#D7D7D7] rounded-[10px] text-[16px] font-light leading-[24px] text-[#16151C] flex items-center justify-center gap-2.5 transition-colors cursor-pointer sm:ml-1"
            >
              <SlidersHorizontal
                size={20}
                className="text-[#16151C] stroke-[1.6]"
              />
              <span>Filter</span>
              {selectedCategories.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#FED757] text-[#06152B] text-[10px] font-bold leading-none">
                  {selectedCategories.length}
                </span>
              )}
            </button>

            {selectedCategories.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedCategories([])}
                className="text-xs font-medium text-[#788B9A] hover:text-[#06152B] underline cursor-pointer"
              >
                Clear filter
              </button>
            )}
          </form>

          {/* ── MAIN TABLE CARD (1142 × 743px Figma Spec) ── */}
          <div className="max-w-[1142px] bg-white/90 rounded-[8px] px-4 sm:px-[24px] pt-[24px] pb-7 shadow-[0_1px_3px_rgba(16,24,40,0.03)]">
            {/* Card Header: "All transactions" + "Select role" Dropdown + Gold "New Post" Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <h2 className="text-[21px] font-medium leading-[27px] tracking-[0.01em] text-[#2B2E48]">
                All transactions
              </h2>

              {/* Select Role / Status Dropdown (261 × 50px, border rgba(162,161,168,0.5), radius 10px) */}
              <div className="relative w-full sm:w-[261px]">
                <button
                  type="button"
                  onClick={() => {
                    setOpenActionPostId(null);
                    setRoleDropdownOpen((o) => !o);
                  }}
                  className="w-full h-[50px] px-4 bg-white border border-[rgba(162,161,168,0.5)] hover:border-[#D4AF37] rounded-[10px] flex items-center justify-between text-left transition-colors cursor-pointer"
                >
                  <span
                    className={`text-[16px] font-light leading-[24px] ${
                      statusFilter === 'all'
                        ? 'text-[rgba(22,21,28,0.2)]'
                        : 'text-[#16151C]'
                    }`}
                  >
                    {selectedRoleLabel}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {statusFilter !== 'all' && (
                      <span
                        role="button"
                        tabIndex={0}
                        title="Clear filter"
                        onClick={(e) => {
                          e.stopPropagation();
                          setStatusFilter('all');
                          setRoleDropdownOpen(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.stopPropagation();
                            setStatusFilter('all');
                            setRoleDropdownOpen(false);
                          }
                        }}
                        className="p-0.5 rounded-full text-[#A2A1A8] hover:text-[#16151C] hover:bg-black/5 transition-colors"
                      >
                        <X size={14} />
                      </span>
                    )}
                    <ChevronDown
                      size={18}
                      className={`text-[#DCDCDD] transition-transform ${
                        roleDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </button>

                {roleDropdownOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => {
                        setRoleDropdownOpen(false);
                        setHoveredRoleIdx(null);
                      }}
                    />
                    <div
                      onMouseLeave={() => setHoveredRoleIdx(null)}
                      className="absolute right-0 sm:right-[3px] top-[51px] w-[200px] min-h-[104px] bg-white rounded-[10px] shadow-[-4.75px_30px_30px_rgba(184,184,184,0.25)] pt-[20px] pr-[14px] pb-[16px] pl-[13px] z-30 flex items-start justify-between"
                    >
                      <div className="flex flex-col items-start gap-[14px] w-[134px]">
                        {ROLE_STATUS_OPTIONS.map((opt, idx) => {
                          const isSelected = statusFilter === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              onMouseEnter={() => setHoveredRoleIdx(idx)}
                              onClick={() => {
                                setStatusFilter((prev) =>
                                  prev === opt.key ? 'all' : opt.key
                                );
                                setRoleDropdownOpen(false);
                                setHoveredRoleIdx(null);
                              }}
                              className={`w-full text-left text-[15px] leading-[18px] transition-colors cursor-pointer ${
                                isSelected
                                  ? 'font-medium text-[#D4AF37]'
                                  : 'font-normal text-[#000000] hover:text-[#D4AF37]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <div
                        aria-hidden="true"
                        className="relative w-[2px] h-[54px] rounded-[10px] bg-[rgba(212,175,55,0.09)] shrink-0"
                      >
                        <span
                          className="absolute left-0 w-[2px] h-[14px] rounded-[20px] bg-[#D4AF37] transition-all duration-150"
                          style={{ top: `${roleThumbTop}px` }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Gold New Post Button (116 × 40px, #FED757, radius 6px) */}
              <button
                type="button"
                onClick={openCreatePost}
                className="w-[116px] h-[40px] bg-[#FED757] hover:bg-[#fecb2e] rounded-[6px] text-[14px] font-normal leading-[20px] text-black/80 flex items-center justify-center transition-all cursor-pointer active:scale-[0.98] self-end sm:self-auto shrink-0"
              >
                New Post
              </button>
            </div>

            {/* Table Wrapper (overflow-visible on lg+ so floating Action card shadow renders cleanly) */}
            <div className="overflow-x-auto lg:overflow-visible">
              <table className="w-full min-w-[860px] border-collapse">
                <thead>
                  <tr className="h-[50px] bg-[#F1F3F4] text-left text-[14px] font-normal leading-[20px] text-[#7D7D7D]">
                    <th className="w-[34.8%] px-3.5 font-normal">
                      <button
                        type="button"
                        onClick={() => handleSort('article')}
                        className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                      >
                        <span>Article</span>
                      </button>
                    </th>
                    <th className="w-[17.9%] px-3.5 font-normal">
                      <button
                        type="button"
                        onClick={() => handleSort('category')}
                        className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                      >
                        <span>Category</span>
                      </button>
                    </th>
                    <th className="w-[14%] px-3.5 font-normal">
                      <button
                        type="button"
                        onClick={() => handleSort('status')}
                        className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                      >
                        <span>Status</span>
                      </button>
                    </th>
                    <th className="w-[14.3%] px-3.5 font-normal">
                      <button
                        type="button"
                        onClick={() => handleSort('date')}
                        className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                      >
                        <span>Date published</span>
                      </button>
                    </th>
                    <th className="w-[19%] px-3.5 font-normal">
                      <span>Action</span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    Array.from({ length: 8 }).map((_, idx) => (
                      <tr
                        key={idx}
                        className="h-[60px] bg-white border-b border-[#DCDCDD]/75 animate-pulse"
                      >
                        <td className="px-3.5 py-3">
                          <div className="space-y-1.5">
                            <div className="h-3.5 w-64 bg-slate-100 rounded" />
                            <div className="h-3 w-28 bg-slate-100 rounded" />
                          </div>
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="h-5 w-20 bg-slate-100 rounded-full" />
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="h-5 w-16 bg-slate-100 rounded-full" />
                        </td>
                        <td className="px-3.5 py-3">
                          <div className="h-4 w-24 bg-slate-100 rounded" />
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <div className="h-4 w-4 bg-slate-100 rounded ml-auto" />
                        </td>
                      </tr>
                    ))
                  ) : paginatedPosts.length === 0 ? (
                    <tr className="bg-white border-b border-[#DCDCDD]/75">
                      <td
                        colSpan={5}
                        className="py-16 text-center text-sm text-[#788B9A]"
                      >
                        No articles match your current search or filter.
                      </td>
                    </tr>
                  ) : (
                    paginatedPosts.map((post) => {
                      const author =
                        post.author_name || post.authorName || 'Studio Arella';
                      const catLabel = (
                        post.category || 'TECHNOLOGY'
                      ).toUpperCase();
                      const statusBadge = normalizePostStatus(post.status);
                      const isActionOpen = openActionPostId === post.id;

                      return (
                        <tr
                          key={post.id}
                          className="h-[60px] bg-white border-b border-[#DCDCDD]/75 hover:bg-[#F8FAFC]/70 transition-colors"
                        >
                          {/* Article Title & Author */}
                          <td className="px-2.5 py-2.5">
                            <div className="max-w-[305px] min-w-0">
                              <div
                                className="text-[14px] font-medium leading-[20px] tracking-[-0.001em] text-[#101828] truncate"
                                title={post.title}
                              >
                                {post.title}
                              </div>
                              <div className="text-[14px] font-normal leading-[20px] tracking-[-0.001em] text-[#5F6D7E] truncate">
                                By {author}
                              </div>
                            </div>
                          </td>

                          {/* Category Pill (rgba(249,233,182,0.2), #D5A816) */}
                          <td className="px-3.5 py-2.5">
                            <span className="inline-flex items-center justify-center min-w-[77.15px] h-[19.36px] px-2 rounded-[14.31px] bg-[rgba(249,233,182,0.2)] text-[#D5A816] text-[10.73px] font-normal leading-[14px] uppercase">
                              {catLabel}
                            </span>
                          </td>

                          {/* Status Pill (PUBLISHED vs DRAFT) */}
                          <td className="px-3.5 py-2.5">
                            {statusBadge === 'PUBLISHED' ? (
                              <span className="inline-flex items-center justify-center min-w-[62.15px] h-[19.36px] px-2 rounded-[14.31px] bg-[rgba(3,197,210,0.2)] text-[#005055] text-[10.73px] font-normal leading-[14px] uppercase">
                                PUBLISHED
                              </span>
                            ) : (
                              <span className="inline-flex items-center justify-center min-w-[40.15px] h-[19.36px] px-2 rounded-[14.31px] bg-[rgba(3,36,210,0.2)] text-[#005055] text-[10.73px] font-normal leading-[14px] uppercase">
                                DRAFT
                              </span>
                            )}
                          </td>

                          {/* Date published */}
                          <td className="px-3.5 py-2.5 text-[16px] font-normal leading-[21px] tracking-[0.01em] text-[#2B2E48] whitespace-nowrap">
                            {formatPostDate(post)}
                          </td>

                          {/* Action Column with Chevron Trigger & Exact Figma 200 × 123px Floating Menu */}
                          <td className="px-3 py-2.5 relative">
                            <div className="flex items-center justify-end pr-1">
                              <button
                                type="button"
                                aria-label="Article actions"
                                onClick={() => {
                                  setRoleDropdownOpen(false);
                                  setHoveredActionIdx(null);
                                  setOpenActionPostId((prev) =>
                                    prev === post.id ? null : post.id
                                  );
                                }}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[#DCDCDD] hover:text-[#16151C] hover:bg-slate-100/70 transition-colors cursor-pointer"
                              >
                                <ChevronDown
                                  size={18}
                                  className={`transition-transform ${
                                    isActionOpen ? 'rotate-180 text-[#16151C]' : ''
                                  }`}
                                />
                              </button>
                            </div>

                            {isActionOpen && (
                              <>
                                <div
                                  className="fixed inset-0 z-20"
                                  onClick={() => {
                                    setOpenActionPostId(null);
                                    setHoveredActionIdx(null);
                                  }}
                                />
                                {/* Figma Frame 2121459599: 200 × 123px Floating Action Card */}
                                <div
                                  onMouseLeave={() => setHoveredActionIdx(null)}
                                  className="absolute right-0 top-[calc(100%-6px)] w-[200px] min-h-[123px] bg-white rounded-[10px] shadow-[-4.75px_30px_30px_rgba(184,184,184,0.25)] pt-[23px] pr-[14px] pb-[14px] pl-[13px] z-30 flex items-start justify-between"
                                >
                                  <div className="flex flex-col items-start gap-[14px] w-[134px]">
                                    <a
                                      href={`/blog/${post.id}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      onMouseEnter={() => setHoveredActionIdx(0)}
                                      onClick={() => {
                                        setOpenActionPostId(null);
                                        setHoveredActionIdx(null);
                                      }}
                                      className="w-full text-left text-[15px] leading-[18px] font-normal text-[#000000] hover:text-[#D4AF37] transition-colors cursor-pointer"
                                    >
                                      View on site
                                    </a>

                                    <button
                                      type="button"
                                      onMouseEnter={() => setHoveredActionIdx(1)}
                                      onClick={() => openEditPost(post)}
                                      className="w-full text-left text-[15px] leading-[18px] font-normal text-[#000000] hover:text-[#D4AF37] transition-colors cursor-pointer"
                                    >
                                      Edit
                                    </button>

                                    <button
                                      type="button"
                                      onMouseEnter={() => setHoveredActionIdx(2)}
                                      onClick={() => {
                                        setOpenActionPostId(null);
                                        setHoveredActionIdx(null);
                                        setDeleteTarget(post);
                                      }}
                                      className="w-full text-left text-[15px] leading-[18px] font-normal text-[#000000] hover:text-[#FF4E2B] transition-colors cursor-pointer"
                                    >
                                      Delete
                                    </button>
                                  </div>

                                  {/* Signature Gold Vertical Scrollbar Track & Thumb (2 × 63px + 2 × 14px) */}
                                  <div
                                    aria-hidden="true"
                                    className="relative w-[2px] h-[63px] rounded-[10px] bg-[rgba(212,175,55,0.09)] shrink-0"
                                  >
                                    <span
                                      className="absolute left-0 w-[2px] h-[14px] rounded-[20px] bg-[#D4AF37] transition-all duration-150"
                                      style={{ top: `${actionThumbTop}px` }}
                                    />
                                  </div>
                                </div>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* ── PAGINATION BAR (Exact Figma Footer Spec) ── */}
            <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4">
              {/* Left: Showing [10 ▾] */}
              <div className="flex items-center gap-5">
                <span className="text-[14px] font-light leading-[22px] text-[#A2A1A8]">
                  Showing
                </span>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setPageSizeDropdownOpen((o) => !o)}
                    className="w-[76px] h-[46px] px-3 bg-white border border-[rgba(162,161,168,0.2)] rounded-[10px] flex items-center justify-between text-[14px] font-light text-[#16151C] cursor-pointer"
                  >
                    <span>{pageSize}</span>
                    <ChevronDown size={16} className="text-[#16151C]" />
                  </button>

                  {pageSizeDropdownOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setPageSizeDropdownOpen(false)}
                      />
                      <div className="absolute left-0 bottom-full mb-1.5 w-[76px] bg-white border border-[#E5E7EB] rounded-[10px] shadow-lg py-1 z-30">
                        {[10, 20, 50].map((sz) => (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => {
                              setPageSize(sz);
                              setPageSizeDropdownOpen(false);
                            }}
                            className={`w-full px-3 py-1.5 text-left text-sm cursor-pointer ${
                              pageSize === sz
                                ? 'bg-[#FEF9E7] font-medium text-[#16151C]'
                                : 'text-[#16151C] hover:bg-slate-50'
                            }`}
                          >
                            {sz}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Center: Showing X to Y out of Z records */}
              <div className="text-[14px] font-light leading-[22px] text-[#A2A1A8]">
                {totalRecords === 0
                  ? 'Showing 0 out of 0 records'
                  : `Showing ${startIdx + 1} to ${Math.min(
                      startIdx + pageSize,
                      totalRecords
                    )} out of ${totalRecords} records`}
              </div>

              {/* Right: < [1] 2 3 4 > */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="w-6 h-6 flex items-center justify-center text-[#16151C] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={16} />
                </button>

                <div className="flex items-center gap-[5px]">
                  {visiblePageNumbers.map((p) => {
                    const isActive = p === safePage;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setCurrentPage(p)}
                        className={
                          isActive
                            ? 'w-[35px] h-[36px] border border-[#15411F] rounded-[8px] text-[14px] font-semibold leading-[22px] text-[#15411F] flex items-center justify-center cursor-pointer'
                            : 'w-[33px] h-[36px] bg-white hover:bg-slate-100 rounded-full text-[14px] font-light leading-[22px] text-[#16151C] flex items-center justify-center transition-colors cursor-pointer'
                        }
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  aria-label="Next page"
                  className="w-6 h-6 flex items-center justify-center text-[#16151C] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ── FILTER POPUP MODAL (383 × 433px Figma Spec) ── */}
      {filterModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[1px] p-4"
          onClick={() => setFilterModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[383px] min-h-[433px] bg-white rounded-[20px] p-5 flex flex-col justify-between shadow-2xl"
          >
            <div>
              <h3 className="text-[20px] font-semibold leading-[30px] text-[#16151C]">
                Filter
              </h3>

              <div className="mt-4 mb-5 border-t border-[rgba(162,161,168,0.12)]" />

              {/* Search inside Filter Popup */}
              <div className="flex items-center gap-2.5 w-full h-[50px] px-4 border border-[rgba(162,161,168,0.15)] rounded-[10px] mb-5">
                <Search size={20} className="text-[#16151C] shrink-0" />
                <input
                  type="text"
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  placeholder="Search category"
                  className="bg-transparent border-none outline-none w-full text-[16px] font-light text-[#16151C] placeholder:text-[rgba(22,21,28,0.2)]"
                />
              </div>

              {/* Category Checkboxes */}
              <div className="space-y-4">
                <p className="text-[16px] font-semibold leading-[24px] text-[#16151C]">
                  Category
                </p>

                <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
                  <button
                    type="button"
                    onClick={() => setDraftCategories([])}
                    className="flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={`w-5 h-5 rounded-[4px] flex items-center justify-center transition-colors shrink-0 ${
                        draftCategories.length === 0
                          ? 'bg-[#FED757] text-[#16151C]'
                          : 'border-[1.5px] border-[rgba(162,161,168,0.25)] bg-white'
                      }`}
                    >
                      {draftCategories.length === 0 && (
                        <Check size={13} strokeWidth={2.6} />
                      )}
                    </span>
                    <span className="text-[15px] font-light leading-[24px] text-[#16151C]">
                      All
                    </span>
                  </button>

                  {visibleFilterCategories.map((cat) => {
                    const checked = draftCategories.includes(cat);
                    const displayCat =
                      cat.charAt(0) + cat.slice(1).toLowerCase();
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleDraftCategory(cat)}
                        className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
                      >
                        <span
                          className={`w-5 h-5 rounded-[4px] flex items-center justify-center transition-colors shrink-0 ${
                            checked
                              ? 'bg-[#FED757] text-[#16151C]'
                              : 'border-[1.5px] border-[rgba(162,161,168,0.25)] bg-white'
                          }`}
                        >
                          {checked && <Check size={13} strokeWidth={2.6} />}
                        </span>
                        <span className="text-[15px] font-light leading-[24px] text-[#16151C] truncate">
                          {displayCat}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom Buttons (Cancel + Apply) */}
            <div className="flex items-center justify-between gap-2.5 pt-6">
              <button
                type="button"
                onClick={() => setFilterModalOpen(false)}
                className="w-[166px] h-[50px] border border-[rgba(162,161,168,0.2)] hover:bg-slate-50 rounded-[10px] text-[16px] font-normal text-[#16151C] flex items-center justify-center transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={applyFilterModal}
                className="w-[166px] h-[50px] bg-[#FED757] hover:bg-[#fecb2e] rounded-[6px] text-[16px] font-normal text-[#000000] flex items-center justify-center transition-colors cursor-pointer"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── REMOVE CONFIRMATION MODAL (383 × 276px Figma Spec) ── */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[1px] p-4"
          onClick={() => !deleting && setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[383px] h-[276px] bg-white rounded-[20px] px-5 pt-10 pb-8 flex flex-col justify-between items-center shadow-2xl"
          >
            <h3 className="text-[20px] font-semibold leading-[30px] text-center text-[#16151C] max-w-[343px]">
              Are you sure you want to remove this article?
            </h3>

            <div className="flex items-center justify-between gap-[11px] w-full">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="w-[166px] h-[50px] border border-[rgba(162,161,168,0.2)] hover:bg-slate-50 rounded-[10px] text-[16px] font-normal text-[#16151C] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                No
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirm}
                className="w-[166px] h-[50px] bg-[#D4AF37] hover:bg-[#c39f2f] rounded-[6px] text-[16px] font-normal text-[#000000] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'Removing...' : 'Yes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
