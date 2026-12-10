'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Search,
  Sun,
  RotateCcw,
  Bell,
  PanelRightClose,
  Star,
  Layout,
  User as UserIcon,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

interface PlatformStats {
  revenue?: number;
  users?: number;
  bookings?: number;
  screens?: number;
}

interface TransactionRecord {
  id: string;
  user_id?: string | null;
  user_name?: string | null;
  user_business_name?: string | null;
  user_email?: string | null;
  type: 'credit' | 'debit' | 'refund' | 'pending' | string;
  source?: string | null;
  amount: number | string;
  description?: string | null;
  reference?: string | null;
  status?: string | null;
  created_at: string;
}

const STATUS_FILTER_OPTIONS = [
  { key: 'credit', label: 'Credit' },
  { key: 'debit', label: 'Debit' },
  { key: 'refund', label: 'Refund' },
  { key: 'pending', label: 'Pending' },
] as const;

function formatSourceTitle(source?: string | null, description?: string | null): string {
  const s = (source || '').toLowerCase().trim();
  if (!s) {
    if ((description || '').toLowerCase().includes('card')) return 'Card Verification';
    if ((description || '').toLowerCase().includes('booking')) return 'Booking';
    return 'Transaction';
  }
  if (s.includes('card_link') || s.includes('card_verif')) return 'Card Verification';
  if (
    s.includes('podcast_booking') ||
    s.includes('ad_booking') ||
    s === 'booking' ||
    s === 'wallet_booking'
  ) {
    return 'Booking';
  }
  if (s.includes('campaign')) return 'Campaign';
  if (s.includes('reserved_account') || s.includes('monnify') || s.includes('topup')) {
    return 'Wallet Funding';
  }
  if (s.includes('admin_adjustment')) return 'Admin Adjustment';
  return s
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatSourceSubtitle(t: TransactionRecord): string {
  if (t.description && t.description.trim()) return t.description.trim();
  const title = formatSourceTitle(t.source, t.description);
  if (title === 'Card Verification') return 'Bank Card Verification';
  if (title === 'Booking') return 'Booking payment';
  return 'Platform transaction';
}

function normalizeTxnStatus(
  t: TransactionRecord
): 'CREDIT' | 'PENDING' | 'DEBIT' | 'REFUND' {
  const rawStatus = (t.status || '').toLowerCase().trim();
  const rawType = (t.type || '').toLowerCase().trim();
  if (rawStatus === 'pending' || rawType === 'pending') return 'PENDING';
  if (rawType === 'refund' || rawStatus === 'refund' || rawStatus === 'refunded') {
    return 'REFUND';
  }
  if (rawType === 'debit') return 'DEBIT';
  return 'CREDIT';
}

function formatTxnDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

function CardWaveBackdrop() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 184 84"
      fill="none"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.22]"
    >
      <path
        d="M92 88C114 58 144 46 188 40M108 90C128 64 154 53 190 48M124 92C142 70 163 60 192 56M76 86C101 51 135 37 186 30"
        stroke="#C7CDD6"
        strokeWidth="0.9"
      />
      <path
        d="M118 -4C135 20 158 34 190 42M134 -6C149 15 168 27 192 34"
        stroke="#D5DAE1"
        strokeWidth="0.8"
      />
    </svg>
  );
}

export default function AdminFinancesPage() {
  const { toast } = useToast();

  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [txns, setTxns] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Top header search
  const [searchQuery, setSearchQuery] = useState('');

  // Status filter dropdown ("Select status")
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [hoveredStatusIdx, setHoveredStatusIdx] = useState<number | null>(null);

  // Sorting
  const [sortBy, setSortBy] = useState<
    'customer' | 'source' | 'status' | 'amount' | 'date' | 'reference'
  >('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [pageSizeDropdownOpen, setPageSizeDropdownOpen] = useState(false);

  const fetchRevenueData = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get('/admin/stats').catch(() => null),
      api.get('/admin/transactions?limit=500').catch(() => null),
    ])
      .then(([statsRes, txnsRes]) => {
        if (statsRes?.data) setStats(statsRes.data);
        if (Array.isArray(txnsRes?.data?.transactions)) {
          setTxns(txnsRes.data.transactions);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchRevenueData();
  }, [fetchRevenueData]);

  const handleSort = (
    col: 'customer' | 'source' | 'status' | 'amount' | 'date' | 'reference'
  ) => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'date' || col === 'amount' ? 'desc' : 'asc');
    }
  };

  const filteredTxns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = txns.filter((t) => {
      const customerName = (
        t.user_business_name ||
        t.user_name ||
        'Platform User'
      ).toLowerCase();
      const email = (t.user_email || '').toLowerCase();
      const sourceTitle = formatSourceTitle(t.source, t.description).toLowerCase();
      const sourceSub = formatSourceSubtitle(t).toLowerCase();
      const ref = (t.reference || '').toLowerCase();
      const amt = String(t.amount || '');

      const matchesSearch =
        !q ||
        customerName.includes(q) ||
        email.includes(q) ||
        sourceTitle.includes(q) ||
        sourceSub.includes(q) ||
        ref.includes(q) ||
        amt.includes(q);

      const badge = normalizeTxnStatus(t);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'credit' && badge === 'CREDIT') ||
        (statusFilter === 'refund' && badge === 'REFUND') ||
        (statusFilter === 'debit' && badge === 'DEBIT') ||
        (statusFilter === 'pending' && badge === 'PENDING');

      return matchesSearch && matchesStatus;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'customer') {
        const na = a.user_business_name || a.user_name || '';
        const nb = b.user_business_name || b.user_name || '';
        cmp = na.localeCompare(nb);
      } else if (sortBy === 'source') {
        cmp = formatSourceTitle(a.source, a.description).localeCompare(
          formatSourceTitle(b.source, b.description)
        );
      } else if (sortBy === 'status') {
        cmp = normalizeTxnStatus(a).localeCompare(normalizeTxnStatus(b));
      } else if (sortBy === 'amount') {
        cmp = Number(a.amount || 0) - Number(b.amount || 0);
      } else if (sortBy === 'reference') {
        cmp = (a.reference || '').localeCompare(b.reference || '');
      } else {
        cmp =
          new Date(a.created_at || 0).getTime() -
          new Date(b.created_at || 0).getTime();
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [txns, searchQuery, statusFilter, sortBy, sortDir]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, pageSize]);

  const totalRecords = filteredTxns.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const paginatedTxns = filteredTxns.slice(startIdx, startIdx + pageSize);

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

  const handleExportCSV = () => {
    if (filteredTxns.length === 0) {
      toast('No transactions available to export', 'error');
      return;
    }
    const headers = [
      'Customer',
      'Email',
      'Source',
      'Description',
      'Status',
      'Amount (NGN)',
      'Date',
      'Reference',
    ];
    const escapeCell = (val: string | number) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredTxns.map((t) => [
      escapeCell(t.user_business_name || t.user_name || 'Platform User'),
      escapeCell(t.user_email || ''),
      escapeCell(formatSourceTitle(t.source, t.description)),
      escapeCell(formatSourceSubtitle(t)),
      escapeCell(normalizeTxnStatus(t)),
      escapeCell(Number(t.amount || 0)),
      escapeCell(formatTxnDate(t.created_at)),
      escapeCell(t.reference || ''),
    ]);

    const csv =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studio_arella_revenue_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast(`Exported ${filteredTxns.length} transaction(s) to CSV`, 'success');
  };

  const selectedStatusLabel =
    statusFilter === 'all'
      ? 'Select status'
      : STATUS_FILTER_OPTIONS.find((o) => o.key === statusFilter)?.label ||
        'Select status';

  const activeStatusIdx = STATUS_FILTER_OPTIONS.findIndex(
    (o) => o.key === statusFilter
  );
  const indicatorIdx =
    hoveredStatusIdx !== null ? hoveredStatusIdx : activeStatusIdx;
  const scrollbarThumbTop =
    indicatorIdx >= 0 ? [4, 19, 34, 49][indicatorIdx] ?? 9 : 9;

  const formattedPlatformRevenue = `₦${Number(
    stats?.revenue || 0
  ).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return (
    <div className="space-y-8 max-w-[1400px] mx-auto text-[#101828] font-sans pb-10">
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
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
              title="Refresh Revenue & Transactions"
              onClick={fetchRevenueData}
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

      {/* ── TOP 4 KPI SUMMARY CARDS (184 × 84px each, 28px gap, exact Figma layout) ── */}
      <div className="flex flex-wrap items-stretch gap-4 sm:gap-[28px] pt-1">
        {/* 1. Total platform revenue */}
        <div className="relative overflow-hidden w-full sm:w-[184px] min-h-[84px] bg-white border border-[#D7D7D7] rounded-[8px] shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-4 flex flex-col justify-between gap-[10px]">
          <CardWaveBackdrop />
          <span className="relative z-10 text-[12px] font-medium leading-[16px] text-[#727283] whitespace-nowrap">
            Total platform revenue
          </span>
          <span className="relative z-10 text-[20px] font-medium leading-[26px] text-[#101828] truncate">
            {loading ? '...' : formattedPlatformRevenue}
          </span>
        </div>

        {/* 2. Total users */}
        <div className="relative overflow-hidden w-full sm:w-[184px] min-h-[84px] bg-white border border-[#D7D7D7] rounded-[8px] shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-4 flex flex-col justify-between gap-[10px]">
          <CardWaveBackdrop />
          <span className="relative z-10 text-[12px] font-medium leading-[16px] text-[#727283] whitespace-nowrap">
            Total users
          </span>
          <span className="relative z-10 text-[20px] font-medium leading-[26px] text-[#101828]">
            {loading ? '...' : stats?.users ?? 0}
          </span>
        </div>

        {/* 3. Total bookings */}
        <div className="relative overflow-hidden w-full sm:w-[184px] min-h-[84px] bg-white border border-[#D7D7D7] rounded-[8px] shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-4 flex flex-col justify-between gap-[10px]">
          <CardWaveBackdrop />
          <span className="relative z-10 text-[12px] font-medium leading-[16px] text-[#727283] whitespace-nowrap">
            Total bookings
          </span>
          <span className="relative z-10 text-[20px] font-medium leading-[26px] text-[#101828]">
            {loading ? '...' : stats?.bookings ?? 0}
          </span>
        </div>

        {/* 4. Registered screens */}
        <div className="relative overflow-hidden w-full sm:w-[184px] min-h-[84px] bg-white border border-[#D7D7D7] rounded-[8px] shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-4 flex flex-col justify-between gap-[10px]">
          <CardWaveBackdrop />
          <span className="relative z-10 text-[12px] font-medium leading-[16px] text-[#727283] whitespace-nowrap">
            Registered screens
          </span>
          <span className="relative z-10 text-[20px] font-medium leading-[26px] text-[#101828]">
            {loading ? '...' : stats?.screens ?? 0}
          </span>
        </div>
      </div>

      {/* ── ALL TRANSACTIONS TABLE CARD (1142 × 743px Figma Spec) ── */}
      <div className="max-w-[1142px] bg-white/90 rounded-[8px] px-4 sm:px-[24px] pt-[24px] pb-7 shadow-[0_1px_3px_rgba(16,24,40,0.03)]">
        {/* Card Header: "All transactions" + "Select status" Dropdown + Gold "Export" Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <h1 className="text-[21px] font-medium leading-[27px] tracking-[0.01em] text-[#2B2E48]">
            All transactions
          </h1>

          {/* Select Status Dropdown (261 × 50px, border rgba(162,161,168,0.5), radius 10px) */}
          <div className="relative w-full sm:w-[261px]">
            <button
              type="button"
              onClick={() => setStatusDropdownOpen((o) => !o)}
              className="w-full h-[50px] px-4 bg-white border border-[rgba(162,161,168,0.5)] hover:border-[#D4AF37] rounded-[10px] flex items-center justify-between text-left transition-colors cursor-pointer"
            >
              <span
                className={`text-[16px] font-light leading-[24px] ${
                  statusFilter === 'all'
                    ? 'text-[rgba(22,21,28,0.2)]'
                    : 'text-[#16151C]'
                }`}
              >
                {selectedStatusLabel}
              </span>
              <span className="flex items-center gap-1.5">
                {statusFilter !== 'all' && (
                  <span
                    role="button"
                    tabIndex={0}
                    title="Clear status filter"
                    onClick={(e) => {
                      e.stopPropagation();
                      setStatusFilter('all');
                      setStatusDropdownOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.stopPropagation();
                        setStatusFilter('all');
                        setStatusDropdownOpen(false);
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
                    statusDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            </button>

            {statusDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => {
                    setStatusDropdownOpen(false);
                    setHoveredStatusIdx(null);
                  }}
                />
                {/* Open Dropdown Card (Figma Frame 2121459599: 200 × 154px, right-aligned beneath trigger) */}
                <div
                  onMouseLeave={() => setHoveredStatusIdx(null)}
                  className="absolute right-0 sm:right-[3px] top-[51px] w-[200px] min-h-[154px] bg-white rounded-[10px] shadow-[-4.75px_30px_30px_rgba(184,184,184,0.25)] pt-[23px] pr-[14px] pb-[15px] pl-[13px] z-30 flex items-start justify-between"
                >
                  <div className="flex flex-col items-start gap-[14px] w-[134px]">
                    {STATUS_FILTER_OPTIONS.map((opt, idx) => {
                      const isSelected = statusFilter === opt.key;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onMouseEnter={() => setHoveredStatusIdx(idx)}
                          onClick={() => {
                            setStatusFilter((prev) =>
                              prev === opt.key ? 'all' : opt.key
                            );
                            setStatusDropdownOpen(false);
                            setHoveredStatusIdx(null);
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

                  {/* Signature Gold Vertical Scrollbar Track & Thumb (Figma Frame 13: 2 × 63px + Rectangle 7: 2 × 14px) */}
                  <div
                    aria-hidden="true"
                    className="relative w-[2px] h-[63px] rounded-[10px] bg-[rgba(212,175,55,0.09)] shrink-0"
                  >
                    <span
                      className="absolute left-0 w-[2px] h-[14px] rounded-[20px] bg-[#D4AF37] transition-all duration-150"
                      style={{ top: `${scrollbarThumbTop}px` }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Gold Export Button (116 × 40px, #FED757, radius 6px) */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="w-[116px] h-[40px] bg-[#FED757] hover:bg-[#fecb2e] rounded-[6px] text-[14px] font-normal leading-[20px] text-black/80 flex items-center justify-center transition-all cursor-pointer active:scale-[0.98] self-end sm:self-auto shrink-0"
          >
            Export
          </button>
        </div>

        {/* Responsive Table Wrapper */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse">
            <thead>
              <tr className="h-[50px] bg-[#F1F3F4] text-left text-[14px] font-normal leading-[20px] text-[#7D7D7D]">
                <th className="w-[23.5%] px-3.5 font-normal">
                  <button
                    type="button"
                    onClick={() => handleSort('customer')}
                    className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                  >
                    <span>Customer</span>
                  </button>
                </th>
                <th className="w-[18%] px-3.5 font-normal">
                  <button
                    type="button"
                    onClick={() => handleSort('source')}
                    className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                  >
                    <span>Source</span>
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
                <th className="w-[12%] px-3.5 font-normal">
                  <button
                    type="button"
                    onClick={() => handleSort('amount')}
                    className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                  >
                    <span>Amount</span>
                  </button>
                </th>
                <th className="w-[14%] px-3.5 font-normal">
                  <button
                    type="button"
                    onClick={() => handleSort('date')}
                    className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                  >
                    <span>Date</span>
                  </button>
                </th>
                <th className="w-[18.5%] px-3.5 font-normal">
                  <button
                    type="button"
                    onClick={() => handleSort('reference')}
                    className="inline-flex items-center gap-1.5 hover:text-[#101828] transition-colors cursor-pointer"
                  >
                    <span>Reference</span>
                  </button>
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, idx) => (
                  <tr
                    key={idx}
                    className="h-[60px] bg-white border-b border-[#DCDCDD]/70 animate-pulse"
                  >
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-3.5">
                        <div className="w-8 h-8 rounded-full bg-slate-100 shrink-0" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-28 bg-slate-100 rounded" />
                          <div className="h-3 w-36 bg-slate-100 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-24 bg-slate-100 rounded" />
                        <div className="h-3 w-32 bg-slate-100 rounded" />
                      </div>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="h-5 w-14 bg-slate-100 rounded-full" />
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="h-4 w-16 bg-slate-100 rounded" />
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="h-4 w-20 bg-slate-100 rounded" />
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="h-4 w-36 bg-slate-100 rounded" />
                    </td>
                  </tr>
                ))
              ) : paginatedTxns.length === 0 ? (
                <tr className="bg-white border-b border-[#DCDCDD]/70">
                  <td
                    colSpan={6}
                    className="py-16 text-center text-sm text-[#788B9A]"
                  >
                    No transactions match your current filter.
                  </td>
                </tr>
              ) : (
                paginatedTxns.map((t) => {
                  const customerName =
                    t.user_business_name || t.user_name || 'Platform User';
                  const customerEmail = t.user_email || '—';
                  const sourceTitle = formatSourceTitle(t.source, t.description);
                  const sourceSub = formatSourceSubtitle(t);
                  const badge = normalizeTxnStatus(t);

                  let badgeClasses =
                    'bg-[rgba(3,197,210,0.2)] text-[#005055]';
                  if (badge === 'PENDING') {
                    badgeClasses = 'bg-[rgba(3,36,210,0.2)] text-[#005055]';
                  } else if (badge === 'DEBIT') {
                    badgeClasses = 'bg-[rgba(252,193,182,0.2)] text-[#FF4E2B]';
                  }

                  return (
                    <tr
                      key={t.id}
                      className="h-[60px] bg-white border-b border-[#DCDCDD]/75 hover:bg-[#F8FAFC]/70 transition-colors"
                    >
                      {/* Customer */}
                      <td className="px-2.5 py-2.5">
                        <div className="flex items-center gap-4 min-w-0">
                          <div
                            className="w-[32px] h-[32px] rounded-full flex items-center justify-center shrink-0"
                            style={{
                              background:
                                'linear-gradient(95.19deg, #D9BA54 29.12%, rgba(118, 126, 0, 0.33) 111.32%, rgba(217, 148, 28, 0.33) 111.32%)',
                            }}
                          >
                            <UserIcon
                              size={16}
                              className="text-white stroke-[2]"
                            />
                          </div>

                          <div className="min-w-0">
                            {t.user_id ? (
                              <Link
                                href={`/admin/users/${t.user_id}`}
                                className="block text-[14px] font-medium leading-[20px] tracking-[-0.001em] text-[#101828] hover:underline truncate"
                              >
                                {customerName}
                              </Link>
                            ) : (
                              <div className="text-[14px] font-medium leading-[20px] tracking-[-0.001em] text-[#101828] truncate">
                                {customerName}
                              </div>
                            )}
                            <div className="text-[14px] font-normal leading-[20px] tracking-[-0.001em] text-[#5F6D7E] truncate">
                              {customerEmail}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Source */}
                      <td className="px-3.5 py-2.5">
                        <div className="min-w-0 max-w-[200px]">
                          <div className="text-[14px] font-medium leading-[20px] tracking-[-0.001em] text-[#101828] truncate">
                            {sourceTitle}
                          </div>
                          <div
                            className="text-[14px] font-normal leading-[20px] tracking-[-0.001em] text-[#5F6D7E] truncate"
                            title={sourceSub}
                          >
                            {sourceSub}
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex items-center justify-center px-2 h-[19.36px] rounded-[14.31px] text-[10.73px] font-normal leading-[14px] uppercase ${badgeClasses}`}
                        >
                          {badge}
                        </span>
                      </td>

                      {/* Amount */}
                      <td className="px-3.5 py-2.5 text-[16px] font-normal leading-[21px] tracking-[0.01em] text-[#2B2E48] whitespace-nowrap">
                        #{Number(t.amount || 0).toLocaleString()}
                      </td>

                      {/* Date */}
                      <td className="px-3.5 py-2.5 text-[16px] font-normal leading-[21px] tracking-[0.01em] text-[#2B2E48] whitespace-nowrap">
                        {formatTxnDate(t.created_at)}
                      </td>

                      {/* Reference */}
                      <td
                        className="px-3.5 py-2.5 text-[16px] font-normal leading-[21px] tracking-[0.01em] text-[#2B2E48] max-w-[210px] truncate"
                        title={t.reference || ''}
                      >
                        {t.reference || '—'}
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
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              aria-label="Next page"
              className="w-6 h-6 flex items-center justify-center text-[#16151C] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
