'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Search,
  SlidersHorizontal,
  ArrowLeft,
  ArrowRight,
  Layout,
  Star,
  Sun,
  RotateCcw,
  Bell,
  PanelRightClose,
  X,
  Check,
  Pause,
  Play,
  Trash2,
  Megaphone,
  Calendar,
  BarChart3,
  User,
} from 'lucide-react';

interface CampaignRecord {
  id: string;
  name: string;
  description?: string | null;
  user_name?: string | null;
  user_email?: string | null;
  budget: number | string;
  paid_budget?: number | string;
  spent?: number | string;
  impressions?: number | string | null;
  clicks?: number | string | null;
  status: string;
  start_date?: string | null;
  end_date?: string | null;
  created_at?: string;
  booking_count?: number | string;
  ad_count?: number | string;
}

const FILTER_STATUS_OPTIONS = [
  { key: 'active', label: 'Active' },
  { key: 'pending', label: 'Pending' },
  { key: 'ended', label: 'Ended' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'paused', label: 'Paused' },
  { key: 'all', label: 'All campaigns' },
];

function formatNumber(val?: number | string | null) {
  const n = Number(val || 0);
  return isNaN(n) ? '0' : n.toLocaleString('en-US');
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function normalizeStatusKey(status?: string | null): string {
  const s = (status || 'pending').toLowerCase().trim();
  if (s === 'draft') return 'pending';
  if (s === 'completed') return 'ended';
  return s;
}

export default function AdminCampaignsPage() {
  const { toast } = useToast();

  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [totalCampaignsCount, setTotalCampaignsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Search state (input draft + applied search)
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Filter popup modal state
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const [activeStatusFilters, setActiveStatusFilters] = useState<string[]>([]);
  const [draftStatusFilters, setDraftStatusFilters] = useState<string[]>(['active']);

  // Pagination (10 rows per page matching Figma Campaign table)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Modals & mutations
  const [selectedCampaign, setSelectedCampaign] = useState<CampaignRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CampaignRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchCampaigns = () => {
    setLoading(true);
    api
      .get('/admin/campaigns?limit=200')
      .then((r) => {
        const list: CampaignRecord[] = Array.isArray(r.data?.campaigns)
          ? r.data.campaigns
          : [];
        setCampaigns(list);
        setTotalCampaignsCount(
          typeof r.data?.total === 'number' ? r.data.total : list.length
        );
      })
      .catch(() => {
        setCampaigns([]);
        setTotalCampaignsCount(0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedSearch(searchInput);
    setCurrentPage(1);
  };

  const openFilterModal = () => {
    setDraftStatusFilters(
      activeStatusFilters.length > 0 ? [...activeStatusFilters] : ['active']
    );
    setFilterSearch('');
    setFilterOpen(true);
  };

  const toggleDraftStatus = (key: string) => {
    setDraftStatusFilters((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleApplyFilters = () => {
    if (draftStatusFilters.includes('all')) {
      setActiveStatusFilters([]);
    } else {
      setActiveStatusFilters([...draftStatusFilters]);
    }
    setCurrentPage(1);
    setFilterOpen(false);
  };

  const handleUpdateStatus = async (id: string, newStatus: string) => {
    setUpdatingId(id);
    try {
      await api.put(`/campaigns/${id}`, { status: newStatus });
      setCampaigns((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: newStatus } : c))
      );
      if (selectedCampaign?.id === id) {
        setSelectedCampaign((prev) =>
          prev ? { ...prev, status: newStatus } : prev
        );
      }
      toast(`Campaign status updated to ${newStatus}`, 'success');
    } catch (err: any) {
      toast(
        err?.response?.data?.message || 'Failed to update campaign status',
        'error'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteCampaign = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/campaigns/${deleteTarget.id}`);
      setCampaigns((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      setTotalCampaignsCount((n) => Math.max(0, n - 1));
      toast('Campaign deleted successfully', 'success');
      if (selectedCampaign?.id === deleteTarget.id) {
        setSelectedCampaign(null);
      }
      setDeleteTarget(null);
    } catch (err: any) {
      toast(
        err?.response?.data?.message || 'Failed to delete campaign',
        'error'
      );
    } finally {
      setDeleting(false);
    }
  };

  const filteredCampaigns = useMemo(() => {
    const q = (appliedSearch || searchInput).trim().toLowerCase();
    return campaigns.filter((c) => {
      const matchesSearch =
        !q ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        (c.user_name || '').toLowerCase().includes(q) ||
        (c.user_email || '').toLowerCase().includes(q);

      const normalized = normalizeStatusKey(c.status);
      const matchesStatus =
        activeStatusFilters.length === 0 ||
        activeStatusFilters.includes(normalized) ||
        activeStatusFilters.includes((c.status || '').toLowerCase());

      return matchesSearch && matchesStatus;
    });
  }, [campaigns, appliedSearch, searchInput, activeStatusFilters]);

  const totalPages = Math.max(1, Math.ceil(filteredCampaigns.length / pageSize));
  const paginatedCampaigns = filteredCampaigns.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const visibleFilterOptions = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    if (!q) return FILTER_STATUS_OPTIONS;
    return FILTER_STATUS_OPTIONS.filter((opt) =>
      opt.label.toLowerCase().includes(q)
    );
  }, [filterSearch]);

  const renderStatusPill = (status?: string | null) => {
    const s = (status || 'pending').toLowerCase().trim();

    if (s === 'active') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[rgba(3,197,210,0.2)] text-[#005055] text-[10.5px] font-medium tracking-wide uppercase">
          ACTIVE
        </span>
      );
    }

    if (s === 'ended' || s === 'completed') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[rgba(243,184,164,0.25)] text-[#E34D4D] text-[10.5px] font-medium tracking-wide uppercase">
          ENDED
        </span>
      );
    }

    if (s === 'cancelled' || s === 'canceled') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[#FEF9E7] text-[#D4AF37] text-[10.5px] font-medium tracking-wide uppercase">
          CANCELLED
        </span>
      );
    }

    if (s === 'paused') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[#FEF9E7] text-[#B8921F] text-[10.5px] font-medium tracking-wide uppercase">
          PAUSED
        </span>
      );
    }

    return (
      <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[rgba(3,36,210,0.18)] text-[#24438E] text-[10.5px] font-medium tracking-wide uppercase">
        PENDING
      </span>
    );
  };

  const renderImpressions = (c: CampaignRecord) => {
    const s = normalizeStatusKey(c.status);
    const imp = Number(c.impressions || 0);
    if (s === 'pending' && imp === 0) {
      return <span className="text-[#5F6D7E] tracking-widest">-------</span>;
    }
    return <span className="text-[#101828]">{formatNumber(imp)}</span>;
  };

  const renderPageNumbers = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
        <button
          key={pg}
          type="button"
          onClick={() => setCurrentPage(pg)}
          className={`w-7 h-7 rounded-md text-xs font-medium transition-colors cursor-pointer ${
            currentPage === pg
              ? 'bg-[#FED757]/25 text-[#06152B] font-bold'
              : 'text-[#5F6D7E] hover:bg-slate-100'
          }`}
        >
          {pg}
        </button>
      ));
    }

    return (
      <>
        {[1, 2].map((pg) => (
          <button
            key={pg}
            type="button"
            onClick={() => setCurrentPage(pg)}
            className={`w-7 h-7 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              currentPage === pg
                ? 'bg-[#FED757]/25 text-[#06152B] font-bold'
                : 'text-[#5F6D7E] hover:bg-slate-100'
            }`}
          >
            {pg}
          </button>
        ))}
        <span className="px-1 text-[#788B9A]">...</span>
        {[totalPages - 1, totalPages].map((pg) => (
          <button
            key={pg}
            type="button"
            onClick={() => setCurrentPage(pg)}
            className={`w-7 h-7 rounded-md text-xs font-medium transition-colors cursor-pointer ${
              currentPage === pg
                ? 'bg-[#FED757]/25 text-[#06152B] font-bold'
                : 'text-[#5F6D7E] hover:bg-slate-100'
            }`}
          >
            {pg}
          </button>
        ))}
      </>
    );
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto text-[#06152B] font-sans">
      {/* ── TOP HEADER / BREADCRUMB BAR (Figma SnowUI Specification) ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-black/10">
        {/* Left: Breadcrumbs */}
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
          <span className="text-[#000000]/40">All Campaigns</span>
          <span className="text-[#000000]/40">/</span>
          <span className="text-[#000000] font-medium">Default</span>
        </div>

        {/* Right: Search Pill & Quick Icons */}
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
                setCurrentPage(1);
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
              title="Refresh Campaigns"
              onClick={fetchCampaigns}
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

      {/* ── PAGE HEADING (Figma: 25.63px Bold #06152B) ── */}
      <div className="pt-1">
        <h1 className="text-[25.63px] font-bold leading-[33px] text-[#06152B]">
          All Campaign
        </h1>
      </div>

      {/* ── SEARCH BAR + GOLD SEARCH BUTTON + WHITE FILTER BUTTON (Exact Figma Row) ── */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-wrap items-center gap-4 pt-2"
      >
        {/* Search Input (410x48px, #FFFFFF, border #D7D7D7, radius 8px) */}
        <div className="flex items-center gap-2.5 w-full sm:w-[410px] h-[48px] px-4 bg-white border border-[#D7D7D7] rounded-[8px] focus-within:border-[#D4AF37] transition-colors">
          <Search size={18} className="text-[#5F6D7E] shrink-0" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (!e.target.value) setAppliedSearch('');
              setCurrentPage(1);
            }}
            placeholder="Search by campaign info or client"
            className="bg-transparent border-none outline-none w-full text-[13px] font-normal text-[#06152B] placeholder:text-[#5F6D7E]"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                setAppliedSearch('');
                setCurrentPage(1);
              }}
              className="text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Gold Search Button (120x48px, #FED757, radius 6px) */}
        <button
          type="submit"
          className="w-[120px] h-[48px] bg-[#FED757] hover:bg-[#fecb2e] rounded-[6px] text-[16px] font-normal leading-[21px] text-[#000000] flex items-center justify-center transition-all cursor-pointer active:scale-[0.98]"
        >
          Search
        </button>

        {/* White Filter Button (117x50px, #FFFFFF, border #D7D7D7, radius 10px) */}
        <button
          type="button"
          onClick={openFilterModal}
          className="min-w-[117px] h-[50px] px-5 bg-white hover:bg-slate-50 border border-[#D7D7D7] rounded-[10px] text-[16px] font-light leading-6 text-[#16151C] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          <SlidersHorizontal size={20} className="text-[#16151C] stroke-[1.6]" />
          <span>Filter</span>
          {activeStatusFilters.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-[#FED757] text-[#06152B] text-[10px] font-bold leading-none">
              {activeStatusFilters.length}
            </span>
          )}
        </button>

        {activeStatusFilters.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setActiveStatusFilters([]);
              setCurrentPage(1);
            }}
            className="text-xs font-medium text-[#788B9A] hover:text-[#06152B] underline cursor-pointer"
          >
            Clear filter
          </button>
        )}
      </form>

      {/* ── CAMPAIGN HISTORY TABLE CARD WITH GOLD GRADIENT HEADER ── */}
      <div className="bg-white rounded-[12px] border border-slate-200/70 shadow-xs overflow-hidden">
        {/* Gold Gradient Banner */}
        <div
          className="px-6 py-4"
          style={{
            background:
              'linear-gradient(90deg, #D5AA2B 0%, #CCA43B 45%, #C6AE77 82%, #C5B38F 100%)',
          }}
        >
          <h2 className="text-[17px] font-bold text-white leading-tight">
            Campaign history
          </h2>
          <p className="text-[13px] font-normal text-white/90 mt-0.5">
            {totalCampaignsCount} total advertising campaigns created across Studio Arella
          </p>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-[#F2F4F7] text-[13px] font-normal text-[#788B9A] border-b border-slate-200/70">
                <th className="py-3.5 px-6 font-normal">Campaign info</th>
                <th className="py-3.5 px-4 font-normal">Client</th>
                <th className="py-3.5 px-4 font-normal">Budget (NGN)</th>
                <th className="py-3.5 px-4 font-normal">Spent (NGN)</th>
                <th className="py-3.5 px-4 font-normal">Impressions</th>
                <th className="py-3.5 px-4 font-normal">Status</th>
                <th className="py-3.5 px-6 font-normal">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13.5px]">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-6">
                      <div className="h-3.5 bg-slate-200 rounded w-40" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 bg-slate-100 rounded w-28" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 bg-slate-100 rounded w-20" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 bg-slate-100 rounded w-20" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 bg-slate-100 rounded w-16" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-5 bg-slate-100 rounded-full w-20" />
                    </td>
                    <td className="py-4 px-6">
                      <div className="h-3.5 bg-slate-100 rounded w-10" />
                    </td>
                  </tr>
                ))
              ) : paginatedCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-sm text-[#788B9A]">
                    No campaigns match your search or filter.
                  </td>
                </tr>
              ) : (
                paginatedCampaigns.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    {/* Campaign info */}
                    <td className="py-4 px-6 font-normal text-[#101828] whitespace-nowrap">
                      {c.name}
                    </td>

                    {/* Client */}
                    <td className="py-4 px-4 font-normal text-[#101828] whitespace-nowrap">
                      {c.user_name || c.user_email || '—'}
                    </td>

                    {/* Budget (NGN) */}
                    <td className="py-4 px-4 font-normal text-[#101828] whitespace-nowrap">
                      {formatNumber(c.budget)}
                    </td>

                    {/* Spent (NGN) */}
                    <td className="py-4 px-4 font-normal text-[#101828] whitespace-nowrap">
                      {formatNumber(c.spent)}
                    </td>

                    {/* Impressions */}
                    <td className="py-4 px-4 font-normal whitespace-nowrap">
                      {renderImpressions(c)}
                    </td>

                    {/* Status */}
                    <td className="py-4 px-4 whitespace-nowrap">
                      {renderStatusPill(c.status)}
                    </td>

                    {/* Action */}
                    <td className="py-4 px-6 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedCampaign(c)}
                        className="text-[13.5px] font-medium text-[#D4AF37] hover:text-[#b5911f] hover:underline transition-colors cursor-pointer"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ── PAGINATION FOOTER (Figma: 64px height, padding 12px 24px, ← Prev | 1 2 ... 5 6 | Next →) ── */}
        <div className="flex items-center justify-between px-6 py-3 min-h-[64px] border-t border-slate-100 text-xs text-[#06152B]">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1.5 font-medium text-[#5F6D7E] hover:text-[#06152B] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Prev</span>
          </button>

          <div className="flex items-center gap-1.5">{renderPageNumbers()}</div>

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1.5 font-medium text-[#06152B] hover:text-[#D4AF37] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <span>Next</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* ── MODAL 1: FILTER POPUP (Consistent Figma Filter Popup Spec) ── */}
      {filterOpen && (
        <div
          onClick={() => setFilterOpen(false)}
          className="fixed inset-0 bg-black/15 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[383px] min-h-[433px] bg-white rounded-[20px] p-5 shadow-2xl flex flex-col justify-between animate-in fade-in zoom-in-95 font-sans"
          >
            <div>
              <h2 className="text-[20px] font-semibold leading-[30px] text-[#16151C]">
                Filter
              </h2>

              <div className="w-full border-t border-[rgba(162,161,168,0.1)] mt-4 mb-7" />

              {/* Search Filter Input */}
              <div className="flex items-center gap-[10px] h-[50px] px-4 border border-[rgba(162,161,168,0.1)] rounded-[10px] focus-within:border-[#FED757] transition-colors">
                <Search size={22} className="text-[#16151C] shrink-0 stroke-[1.7]" />
                <input
                  type="text"
                  placeholder="Search filter"
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  className="bg-transparent border-none outline-none w-full text-[16px] font-light leading-6 text-[#16151C] placeholder:text-[rgba(22,21,28,0.2)]"
                />
              </div>

              {/* Status Checkboxes */}
              <div className="mt-5 space-y-4">
                <h3 className="text-[16px] font-semibold leading-6 text-[#16151C]">
                  All campaigns
                </h3>

                <div className="grid grid-cols-2 gap-x-[30px] gap-y-[12px]">
                  {visibleFilterOptions.map((opt) => {
                    const isChecked = draftStatusFilters.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleDraftStatus(opt.key)}
                        className="flex items-center gap-[10px] text-left cursor-pointer group select-none"
                      >
                        <span
                          className={`w-6 h-6 rounded-[6px] flex items-center justify-center shrink-0 transition-all ${
                            isChecked
                              ? 'bg-[#FED757] border border-[#FED757]'
                              : 'bg-white border-[1.5px] border-[rgba(162,161,168,0.2)] group-hover:border-[#FED757]'
                          }`}
                        >
                          {isChecked && (
                            <Check size={14} className="text-white stroke-[2.8]" />
                          )}
                        </span>
                        <span className="text-[16px] font-light leading-6 text-[#16151C] whitespace-nowrap">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-[11px] pt-10">
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex-1 h-[50px] bg-white hover:bg-slate-50 border border-[rgba(162,161,168,0.2)] rounded-[10px] text-[16px] font-normal leading-[21px] text-[#16151C] flex items-center justify-center transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyFilters}
                className="flex-1 h-[50px] bg-[#FED757] hover:bg-[#fecb2e] rounded-[6px] text-[16px] font-normal leading-[21px] text-[#000000] flex items-center justify-center transition-colors cursor-pointer active:scale-[0.98]"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: CAMPAIGN DETAILS & ACTIONS MODAL ── */}
      {selectedCampaign && (
        <div
          onClick={() => setSelectedCampaign(null)}
          className="fixed inset-0 bg-black/20 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[580px] bg-white rounded-[24px] p-7 shadow-2xl animate-in fade-in zoom-in-95 font-sans"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#FED757]/20 flex items-center justify-center shrink-0">
                  <Megaphone size={20} className="text-[#D4AF37]" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-[19px] font-semibold text-[#101828] leading-snug">
                      {selectedCampaign.name}
                    </h2>
                    {renderStatusPill(selectedCampaign.status)}
                  </div>
                  <p className="text-xs text-[#788B9A] mt-0.5 flex items-center gap-1.5">
                    <User size={12} />
                    <span>{selectedCampaign.user_name || 'Unknown Client'}</span>
                    {selectedCampaign.user_email && (
                      <span>({selectedCampaign.user_email})</span>
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCampaign(null)}
                className="p-1.5 text-[#344053] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                aria-label="Close campaign modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="py-5 space-y-5">
              {selectedCampaign.description && (
                <div>
                  <div className="text-xs font-medium text-[#788B9A] uppercase tracking-wider mb-1.5">
                    Description
                  </div>
                  <p className="text-[13.5px] text-[#344053] leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-slate-100">
                    {selectedCampaign.description}
                  </p>
                </div>
              )}

              {/* Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-100">
                  <div className="text-[11px] font-medium text-[#788B9A] uppercase">
                    Budget (NGN)
                  </div>
                  <div className="text-[16px] font-bold text-[#101828] mt-1">
                    {formatNumber(selectedCampaign.budget)}
                  </div>
                </div>
                <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-100">
                  <div className="text-[11px] font-medium text-[#788B9A] uppercase">
                    Spent (NGN)
                  </div>
                  <div className="text-[16px] font-bold text-[#D4AF37] mt-1">
                    {formatNumber(selectedCampaign.spent)}
                  </div>
                </div>
                <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-100">
                  <div className="text-[11px] font-medium text-[#788B9A] uppercase">
                    Impressions
                  </div>
                  <div className="text-[16px] font-bold text-[#101828] mt-1">
                    {renderImpressions(selectedCampaign)}
                  </div>
                </div>
                <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-100">
                  <div className="text-[11px] font-medium text-[#788B9A] uppercase">
                    Clicks
                  </div>
                  <div className="text-[16px] font-bold text-[#101828] mt-1">
                    {formatNumber(selectedCampaign.clicks)}
                  </div>
                </div>
              </div>

              {/* Schedule & Metadata */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2 text-[#5F6D7E] bg-slate-50/70 px-3.5 py-2.5 rounded-lg">
                  <Calendar size={14} className="text-[#D4AF37] shrink-0" />
                  <span>
                    <strong className="text-[#101828]">Start:</strong>{' '}
                    {formatDate(selectedCampaign.start_date)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#5F6D7E] bg-slate-50/70 px-3.5 py-2.5 rounded-lg">
                  <Calendar size={14} className="text-[#D4AF37] shrink-0" />
                  <span>
                    <strong className="text-[#101828]">End:</strong>{' '}
                    {formatDate(selectedCampaign.end_date)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#5F6D7E] bg-slate-50/70 px-3.5 py-2.5 rounded-lg">
                  <BarChart3 size={14} className="text-[#D4AF37] shrink-0" />
                  <span>
                    <strong className="text-[#101828]">Bookings:</strong>{' '}
                    {formatNumber(selectedCampaign.booking_count)}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#5F6D7E] bg-slate-50/70 px-3.5 py-2.5 rounded-lg">
                  <Megaphone size={14} className="text-[#D4AF37] shrink-0" />
                  <span>
                    <strong className="text-[#101828]">Creatives:</strong>{' '}
                    {formatNumber(selectedCampaign.ad_count)}
                  </span>
                </div>
              </div>
            </div>

            {/* Footer Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeleteTarget(selectedCampaign)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-red-200 bg-red-50/60 text-red-600 hover:bg-red-100/70 text-xs font-medium transition-colors cursor-pointer"
              >
                <Trash2 size={14} />
                <span>Delete campaign</span>
              </button>

              <div className="flex items-center gap-2.5">
                {selectedCampaign.status?.toLowerCase() === 'active' ? (
                  <button
                    type="button"
                    disabled={updatingId === selectedCampaign.id}
                    onClick={() => handleUpdateStatus(selectedCampaign.id, 'paused')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#D4AF37] text-[#B8921F] hover:bg-[#FEF9E7] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Pause size={14} />
                    <span>Pause</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={updatingId === selectedCampaign.id}
                    onClick={() => handleUpdateStatus(selectedCampaign.id, 'active')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#c29d2b] text-[#101828] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Play size={14} />
                    <span>Set Active</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedCampaign(null)}
                  className="px-4 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-[#101828] text-xs font-medium transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: DELETE CONFIRMATION MODAL ── */}
      {deleteTarget && (
        <div
          onClick={() => setDeleteTarget(null)}
          className="fixed inset-0 bg-black/25 backdrop-blur-md z-[60] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] bg-white rounded-[24px] p-6 shadow-2xl text-center animate-in fade-in zoom-in-95 font-sans"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={22} className="text-red-500" />
            </div>
            <h3 className="text-[18px] font-semibold text-[#101828] mb-1.5">
              Delete Campaign?
            </h3>
            <p className="text-xs text-[#788B9A] leading-relaxed mb-6">
              &ldquo;{deleteTarget.name}&rdquo; will be permanently removed from Studio Arella.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 h-[44px] rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-[#16151C] cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteCampaign}
                className="flex-1 h-[44px] rounded-[10px] bg-red-600 hover:bg-red-700 text-sm font-semibold text-white cursor-pointer transition-colors disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
