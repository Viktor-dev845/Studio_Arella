'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Search,
  SlidersHorizontal,
  Layout,
  Star,
  Sun,
  RotateCcw,
  Bell,
  PanelRightClose,
  CalendarDays,
  Clock,
  Eye,
  Trash2,
  Check,
  X,
  Ban,
} from 'lucide-react';

interface BookingRecord {
  id: string;
  booking_number: string;
  booking_type: 'ad' | 'podcast' | string;
  total_cost: number | string;
  status: string;
  start_time?: string | null;
  end_time?: string | null;
  created_at: string;
  user_name?: string | null;
  user_email?: string | null;
  screen_name?: string | null;
  campaign_name?: string | null;
}

const FILTER_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'podcast', label: 'Podcast' },
  { key: 'ad', label: 'Screen Ads' },
];

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const FULL_WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getBookingDateObj(b: BookingRecord): Date | null {
  const raw = b.start_time || b.created_at;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
}

function formatRowDate(b: BookingRecord): string {
  const d = getBookingDateObj(b);
  if (!d) return '—';
  const day = String(d.getDate()).padStart(2, '0');
  const month = d.toLocaleString('en-US', { month: 'short' });
  return `${day} ${month}, ${d.getFullYear()}`;
}

function formatRowTime(b: BookingRecord): string {
  const d = getBookingDateObj(b);
  if (!d) return '—';
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
}

function formatCalendarPillTime(b: BookingRecord): string {
  const d = getBookingDateObj(b);
  if (!d) return '—';
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${minutes} ${ampm}`;
}

function formatDurationLabel(b: BookingRecord): string {
  if (b.start_time && b.end_time) {
    const mins = Math.round(
      (new Date(b.end_time).getTime() - new Date(b.start_time).getTime()) / 60000
    );
    if (mins > 0) {
      if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        return rem > 0 ? `${hrs}h ${rem}m` : `${hrs} hr${hrs > 1 ? 's' : ''}`;
      }
      return `${mins} mins`;
    }
  }
  return 'Standard slot';
}

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function normalizeStatusGroup(status?: string | null): string {
  const s = (status || '').toLowerCase().trim();
  if (s === 'confirmed' || s === 'active') return 'active';
  if (s === 'pending' || s === 'pending_payment') return 'pending';
  if (s === 'completed' || s === 'ended') return 'completed';
  if (s === 'cancelled' || s === 'canceled') return 'cancelled';
  return s;
}

export default function AdminBookingsPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Header search
  const [searchQuery, setSearchQuery] = useState('');

  // Filter popup modal
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState<string[]>([]);
  const [draftFilters, setDraftFilters] = useState<string[]>(['all']);

  // Sorting
  const [sortBy, setSortBy] = useState<'date' | 'time' | 'type'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Row checkbox selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Mini calendar & inline monthly calendar view state
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  // View details modal & Delete/Cancel modals
  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BookingRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<BookingRecord | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const fetchBookings = useCallback(() => {
    setLoading(true);
    api
      .get('/admin/bookings?limit=200')
      .then((r) => {
        const list: BookingRecord[] = Array.isArray(r.data?.bookings)
          ? r.data.bookings
          : [];
        setBookings(list);
      })
      .catch(() => setBookings([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  // Dates that have bookings (for subtle indicator dots on calendar)
  const bookedDateCounts = useMemo(() => {
    const map: Record<string, number> = {};
    bookings.forEach((b) => {
      const d = getBookingDateObj(b);
      if (d) {
        const k = dateKey(d);
        map[k] = (map[k] || 0) + 1;
      }
    });
    return map;
  }, [bookings]);

  // Build 35 or 42 calendar cells for (viewYear, viewMonth)
  const calendarCells = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay(); // 0 = Sunday
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: { date: Date; day: number; inCurrentMonth: boolean; key: string }[] = [];

    // Leading days from previous month
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, daysInPrevMonth - i);
      cells.push({ date: d, day: d.getDate(), inCurrentMonth: false, key: dateKey(d) });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({ date: d, day, inCurrentMonth: true, key: dateKey(d) });
    }

    // Trailing days to complete 5 or 6 full rows (35 or 42 cells)
    const targetTotal = cells.length <= 35 ? 35 : 42;
    let nextDay = 1;
    while (cells.length < targetTotal) {
      const d = new Date(viewYear, viewMonth + 1, nextDay++);
      cells.push({ date: d, day: d.getDate(), inCurrentMonth: false, key: dateKey(d) });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const calendarHeaderLabel = useMemo(() => {
    if (selectedDateKey && calendarCells.some((c) => c.key === selectedDateKey)) {
      const [y, m, d] = selectedDateKey.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      return dt.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (today.getFullYear() === viewYear && today.getMonth() === viewMonth) {
      return today.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    const dt = new Date(viewYear, viewMonth, 1);
    return dt.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [selectedDateKey, calendarCells, viewYear, viewMonth, today]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSortClick = (col: 'date' | 'time' | 'type') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const openFilterModal = () => {
    setDraftFilters(activeFilters.length > 0 ? [...activeFilters] : ['all']);
    setFilterSearch('');
    setFilterOpen(true);
  };

  const toggleDraftFilter = (key: string) => {
    if (key === 'all') {
      setDraftFilters(['all']);
      return;
    }
    setDraftFilters((prev) => {
      const withoutAll = prev.filter((k) => k !== 'all');
      const next = withoutAll.includes(key)
        ? withoutAll.filter((k) => k !== key)
        : [...withoutAll, key];
      return next.length === 0 ? ['all'] : next;
    });
  };

  const handleApplyFilters = () => {
    if (
      draftFilters.includes('all') ||
      (draftFilters.includes('podcast') && draftFilters.includes('ad'))
    ) {
      setActiveFilters([]);
    } else {
      setActiveFilters(draftFilters.filter((k) => k !== 'all'));
    }
    setFilterOpen(false);
  };

  // Bookings filtered by search + type/status filters (ignoring selectedDateKey) for the monthly calendar grid
  const calendarBookingsByDate = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const typeFilters: string[] = activeFilters.filter(
      (f) => f === 'podcast' || f === 'ad'
    );
    const statusFilters: string[] = activeFilters.filter(
      (f) => f !== 'podcast' && f !== 'ad'
    );

    const map: Record<string, BookingRecord[]> = {};

    bookings.forEach((b) => {
      const typeLabel = b.booking_type === 'podcast' ? 'podcast' : 'screen ad';
      const matchesSearch =
        !q ||
        (b.booking_number || '').toLowerCase().includes(q) ||
        (b.user_name || '').toLowerCase().includes(q) ||
        (b.user_email || '').toLowerCase().includes(q) ||
        (b.screen_name || '').toLowerCase().includes(q) ||
        (b.campaign_name || '').toLowerCase().includes(q) ||
        typeLabel.includes(q);

      const matchesType =
        typeFilters.length === 0 || typeFilters.includes(b.booking_type);

      const matchesStatus =
        statusFilters.length === 0 ||
        statusFilters.includes(normalizeStatusGroup(b.status));

      if (!matchesSearch || !matchesType || !matchesStatus) return;

      const d = getBookingDateObj(b);
      if (!d) return;
      const k = dateKey(d);
      if (!map[k]) map[k] = [];
      map[k].push(b);
    });

    Object.values(map).forEach((arr) => {
      arr.sort((a, b) => {
        const da = getBookingDateObj(a)?.getTime() || 0;
        const db = getBookingDateObj(b)?.getTime() || 0;
        return da - db;
      });
    });

    return map;
  }, [bookings, searchQuery, activeFilters]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const typeFilters: string[] = activeFilters.filter(
      (f) => f === 'podcast' || f === 'ad'
    );
    const statusFilters: string[] = activeFilters.filter(
      (f) => f !== 'podcast' && f !== 'ad'
    );

    const result = bookings.filter((b) => {
      const typeLabel = b.booking_type === 'podcast' ? 'podcast' : 'screen ad';
      const matchesSearch =
        !q ||
        (b.booking_number || '').toLowerCase().includes(q) ||
        (b.user_name || '').toLowerCase().includes(q) ||
        (b.user_email || '').toLowerCase().includes(q) ||
        (b.screen_name || '').toLowerCase().includes(q) ||
        (b.campaign_name || '').toLowerCase().includes(q) ||
        typeLabel.includes(q);

      const matchesType =
        typeFilters.length === 0 || typeFilters.includes(b.booking_type);

      const matchesStatus =
        statusFilters.length === 0 ||
        statusFilters.includes(normalizeStatusGroup(b.status));

      const d = getBookingDateObj(b);
      const matchesDate = !selectedDateKey || (d !== null && dateKey(d) === selectedDateKey);

      return matchesSearch && matchesType && matchesStatus && matchesDate;
    });

    result.sort((a, b) => {
      const da = getBookingDateObj(a)?.getTime() || 0;
      const db = getBookingDateObj(b)?.getTime() || 0;
      let cmp = 0;

      if (sortBy === 'date') {
        cmp = da - db;
      } else if (sortBy === 'time') {
        const d1 = getBookingDateObj(a);
        const d2 = getBookingDateObj(b);
        const m1 = d1 ? d1.getHours() * 60 + d1.getMinutes() : 0;
        const m2 = d2 ? d2.getHours() * 60 + d2.getMinutes() : 0;
        cmp = m1 - m2;
      } else {
        const t1 = a.booking_type === 'podcast' ? 'Podcast' : 'Screen Ad';
        const t2 = b.booking_type === 'podcast' ? 'Podcast' : 'Screen Ad';
        cmp = t1.localeCompare(t2);
      }

      return sortDir === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [bookings, searchQuery, activeFilters, selectedDateKey, sortBy, sortDir]);

  const allVisibleSelected =
    filteredBookings.length > 0 &&
    filteredBookings.every((b) => selectedIds.includes(b.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredBookings.map((b) => b.id));
    }
  };

  const toggleRowSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleDeleteBooking = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.delete(
        `/admin/bookings/${deleteTarget.id}?type=${encodeURIComponent(
          deleteTarget.booking_type || 'ad'
        )}`
      );
      setBookings((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      if (selectedBooking?.id === deleteTarget.id) setSelectedBooking(null);
      toast('Booking removed successfully', 'success');
      setDeleteTarget(null);
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to delete booking', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || deleting) return;
    setDeleting(true);
    try {
      const targets = bookings.filter((b) => selectedIds.includes(b.id));
      await Promise.all(
        targets.map((b) =>
          api.delete(
            `/admin/bookings/${b.id}?type=${encodeURIComponent(b.booking_type || 'ad')}`
          )
        )
      );
      const removedSet = new Set(selectedIds);
      setBookings((prev) => prev.filter((b) => !removedSet.has(b.id)));
      setSelectedIds([]);
      toast(`Removed ${targets.length} selected booking(s)`, 'success');
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to delete selected bookings', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleCancelBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      if (cancelTarget.booking_type === 'podcast') {
        await api.put(`/admin/podcasts/${cancelTarget.id}/status`, {
          status: 'cancelled',
          reason: cancelReason || 'Cancelled by admin',
          refund: true,
        });
      } else {
        await api.put(`/bookings/${cancelTarget.id}/cancel`, {
          reason: cancelReason || 'Cancelled by admin',
          force_refund: true,
        });
      }
      setBookings((prev) =>
        prev.map((b) =>
          b.id === cancelTarget.id ? { ...b, status: 'cancelled' } : b
        )
      );
      if (selectedBooking?.id === cancelTarget.id) {
        setSelectedBooking((prev) =>
          prev ? { ...prev, status: 'cancelled' } : prev
        );
      }
      toast(`Booking ${cancelTarget.booking_number} cancelled`, 'success');
      setCancelTarget(null);
      setCancelReason('');
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to cancel booking', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const visibleFilterOptions = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    if (!q) return FILTER_OPTIONS;
    return FILTER_OPTIONS.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [filterSearch]);

  const renderStatusPill = (status?: string | null) => {
    const group = normalizeStatusGroup(status);
    if (group === 'active') {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[rgba(3,197,210,0.2)] text-[#005055] text-[11px] font-medium uppercase">
          ACTIVE
        </span>
      );
    }
    if (group === 'completed') {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#C8FFE0] text-[#059669] text-[11px] font-medium uppercase">
          COMPLETED
        </span>
      );
    }
    if (group === 'cancelled') {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[rgba(243,184,164,0.28)] text-[#E34D4D] text-[11px] font-medium uppercase">
          CANCELLED
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#FEF9E7] text-[#D4AF37] text-[11px] font-medium uppercase">
        PENDING
      </span>
    );
  };

  const todayKeyStr = dateKey(today);

  // Active highlighted day in the right-hand monthly calendar grid
  const activeCalendarDateKey = useMemo(() => {
    if (selectedDateKey) return selectedDateKey;
    if (today.getFullYear() === viewYear && today.getMonth() === viewMonth) {
      return todayKeyStr;
    }
    const firstBookedCell = calendarCells.find(
      (c) => c.inCurrentMonth && (calendarBookingsByDate[c.key]?.length || 0) > 0
    );
    return firstBookedCell ? firstBookedCell.key : null;
  }, [
    selectedDateKey,
    today,
    viewYear,
    viewMonth,
    todayKeyStr,
    calendarCells,
    calendarBookingsByDate,
  ]);

  const activeWeekdayCol = useMemo(() => {
    if (!activeCalendarDateKey) return -1;
    const idx = calendarCells.findIndex((c) => c.key === activeCalendarDateKey);
    return idx >= 0 ? idx % 7 : -1;
  }, [activeCalendarDateKey, calendarCells]);

  const calendarWeeks = useMemo(() => {
    const weeks: (typeof calendarCells)[] = [];
    for (let i = 0; i < calendarCells.length; i += 7) {
      weeks.push(calendarCells.slice(i, i + 7));
    }
    return weeks;
  }, [calendarCells]);

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto text-[#06152B] font-sans pb-8">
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
          <span className="text-[#000000]/40">All Bookings</span>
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
              title="Refresh Bookings"
              onClick={fetchBookings}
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

      {/* ── TITLE + WHITE FILTER BUTTON ROW (Exact Figma Placement) ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="flex flex-wrap items-center gap-7">
          <h1 className="text-[25.63px] font-bold leading-[33px] text-[#06152B]">
            All Bookings
          </h1>

          <button
            type="button"
            onClick={openFilterModal}
            className="min-w-[117px] h-[50px] px-5 bg-white hover:bg-slate-50 border border-[#D7D7D7] rounded-[10px] text-[16px] font-light leading-6 text-[#16151C] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <SlidersHorizontal size={20} className="text-[#16151C] stroke-[1.6]" />
            <span>Filter</span>
            {activeFilters.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#FED757] text-[#06152B] text-[10px] font-bold leading-none">
                {activeFilters.length}
              </span>
            )}
          </button>

          {(activeFilters.length > 0 || selectedDateKey) && (
            <button
              type="button"
              onClick={() => {
                setActiveFilters([]);
                setSelectedDateKey(null);
              }}
              className="text-xs font-medium text-[#788B9A] hover:text-[#06152B] underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        {selectedIds.length > 0 && (
          <button
            type="button"
            disabled={deleting}
            onClick={handleBulkDelete}
            className="inline-flex items-center gap-2 px-4 h-[40px] rounded-[10px] bg-black hover:bg-neutral-800 text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 size={14} />
            <span>Delete selected ({selectedIds.length})</span>
          </button>
        )}
      </div>

      {/* ── MAIN TWO-COLUMN LAYOUT: LEFT CALENDAR SIDEBAR (266px) + RIGHT SCHEDULE CARDS ── */}
      <div className="flex flex-col lg:flex-row items-start gap-[30px] pt-2">
        {/* ── LEFT COLUMN: CREAT SCHEDULE & CALENDAR PANEL (266px × 840px White Card) ── */}
        <aside className="w-full lg:w-[266px] shrink-0 bg-white rounded-[5px] px-[26px] pt-[26px] pb-8 lg:min-h-[820px] flex flex-col">
          {/* Gold "View calendar" CTA Button (172x42px, #FED757, radius 10px) */}
          <button
            type="button"
            onClick={() =>
              setViewMode((prev) => (prev === 'calendar' ? 'list' : 'calendar'))
            }
            aria-pressed={viewMode === 'calendar'}
            title={
              viewMode === 'calendar'
                ? 'Switch back to booking list'
                : 'View full monthly calendar'
            }
            className="mx-auto w-[172px] h-[42px] bg-[#FED757] hover:bg-[#fecb2e] rounded-[10px] text-[14px] font-normal leading-[18px] text-[#000000] flex items-center justify-center transition-all cursor-pointer active:scale-[0.98]"
          >
            View calendar
          </button>

          {/* Mini Calendar Box (214x222px, border #F1F4FA, radius 7px) */}
          <div className="mt-[26px] border border-[#F1F4FA] rounded-[7px] px-4 py-4">
            {/* Month Label + Gold Prev/Next Arrows */}
            <div className="flex items-center justify-between mb-4">
              <span className="text-[12px] font-normal text-[#788B9A] truncate">
                {calendarHeaderLabel}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="p-0.5 text-[#FED757] hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  <svg width="9" height="10" viewBox="0 0 9 10" fill="currentColor">
                    <path d="M7.5 1.2L1.5 5L7.5 8.8V1.2Z" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="p-0.5 text-[#FED757] hover:text-[#D4AF37] transition-colors cursor-pointer"
                >
                  <svg width="9" height="10" viewBox="0 0 9 10" fill="currentColor">
                    <path d="M1.5 1.2L7.5 5L1.5 8.8V1.2Z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Weekday Header Row */}
            <div className="grid grid-cols-7 gap-y-2 text-center mb-2">
              {WEEKDAY_LABELS.map((lbl, i) => (
                <span
                  key={`${lbl}-${i}`}
                  className="text-[12px] font-normal leading-4 text-[#06152B]"
                >
                  {lbl}
                </span>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-y-2 text-center">
              {calendarCells.map((cell) => {
                const isSelected = selectedDateKey === cell.key;
                const isToday = !selectedDateKey && cell.key === todayKeyStr;
                const hasBookings = Boolean(bookedDateCounts[cell.key]);
                const highlighted = isSelected || isToday;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() =>
                      setSelectedDateKey((prev) =>
                        prev === cell.key ? null : cell.key
                      )
                    }
                    className="relative flex items-center justify-center h-[24px] cursor-pointer group"
                    title={
                      hasBookings
                        ? `${bookedDateCounts[cell.key]} booking(s)`
                        : cell.key
                    }
                  >
                    <span
                      className={`w-[24px] h-[24px] rounded-full flex items-center justify-center text-[12px] leading-4 transition-all ${
                        highlighted
                          ? 'bg-[#FED757] text-[#000000] font-medium shadow-[0_4px_4px_rgba(96,91,255,0.25)]'
                          : cell.inCurrentMonth
                          ? 'text-[#788B9A] group-hover:bg-[#F1F4FA] group-hover:text-[#06152B]'
                          : 'text-[#06152B]/60 group-hover:bg-[#F1F4FA]'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {hasBookings && !highlighted && (
                      <span className="absolute -bottom-0.5 w-1 h-1 rounded-full bg-[#D4AF37]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subtle Divider Rules (Exact Figma Line 40 / 41 / 42 Rhythm) */}
          <div className="mt-auto pt-16 space-y-12 pb-16">
            <div className="border-t border-[#788B9A]/[0.08]" />
            <div className="border-t border-[#788B9A]/[0.08]" />
            <div className="border-t border-[#788B9A]/[0.08]" />
          </div>
        </aside>

        {/* ── RIGHT COLUMN: INLINE MONTHLY CALENDAR GRID (868×771px) OR SCHEDULE LIST ── */}
        <section className="flex-1 min-w-0 w-full">
          {viewMode === 'calendar' ? (
            <div className="bg-white rounded-[5px] min-h-[771px] flex flex-col overflow-hidden">
              {/* Top Month Label + Slate Prev/Next Triangle Controls */}
              <div className="flex items-center justify-between px-6 sm:px-7 pt-5 pb-3">
                <span className="text-[13px] font-normal leading-4 text-[#06152B]">
                  {calendarHeaderLabel}
                </span>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={goPrevMonth}
                    aria-label="Previous month"
                    className="p-1 text-[#788B9A] hover:text-[#06152B] transition-colors cursor-pointer"
                  >
                    <svg width="8" height="9" viewBox="0 0 9 10" fill="currentColor">
                      <path d="M7.5 1.2L1.5 5L7.5 8.8V1.2Z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={goNextMonth}
                    aria-label="Next month"
                    className="p-1 text-[#788B9A] hover:text-[#06152B] transition-colors cursor-pointer"
                  >
                    <svg width="8" height="9" viewBox="0 0 9 10" fill="currentColor">
                      <path d="M1.5 1.2L7.5 5L1.5 8.8V1.2Z" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* 7-Column Weekday Header Row with #FED757 Active Column Underline */}
              <div className="grid grid-cols-7 border-b border-[#F1F4FA]">
                {FULL_WEEKDAY_LABELS.map((dayName, colIdx) => {
                  const isActiveCol = colIdx === activeWeekdayCol;
                  return (
                    <div
                      key={dayName}
                      className="relative py-5 text-center text-[13.5px] font-medium leading-[18px] text-[#06152B]"
                    >
                      {dayName}
                      {isActiveCol && (
                        <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#FED757]" />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Monthly Week Rows (Horizontal dividers only, exact 128px row rhythm) */}
              <div className="flex-1 flex flex-col divide-y divide-[#F1F4FA]">
                {calendarWeeks.map((week, weekIdx) => (
                  <div
                    key={week[0]?.key || weekIdx}
                    className="grid grid-cols-7 flex-1 min-h-[128px]"
                  >
                    {week.map((cell) => {
                      const dayBookings = calendarBookingsByDate[cell.key] || [];
                      const isActiveDay = activeCalendarDateKey === cell.key;
                      const paddedDay = String(cell.day).padStart(2, '0');
                      const visibleBookings = dayBookings.slice(0, 2);
                      const extraCount = dayBookings.length - visibleBookings.length;

                      return (
                        <div
                          key={cell.key}
                          role="button"
                          tabIndex={0}
                          onClick={() =>
                            setSelectedDateKey((prev) =>
                              prev === cell.key ? null : cell.key
                            )
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedDateKey((prev) =>
                                prev === cell.key ? null : cell.key
                              );
                            }
                          }}
                          className="px-1.5 sm:px-2.5 py-3 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-[#F1F4FA]/35 transition-colors select-none"
                        >
                          {/* Zero-padded 2-digit day number */}
                          <span
                            className={`text-[18px] sm:text-[21px] leading-[26px] transition-colors ${
                              isActiveDay
                                ? 'font-bold text-[#FED757]'
                                : cell.inCurrentMonth
                                ? 'font-semibold text-[#4D5A68]'
                                : 'font-medium text-[#788B9A]/45'
                            }`}
                          >
                            {paddedDay}
                          </span>

                          {/* Gold Event Pills (+ Black Time Pill when Day is Selected/Active) */}
                          {visibleBookings.length > 0 && (
                            <div className="mt-1.5 w-full max-w-[103px] flex flex-col items-center gap-[5px]">
                              {visibleBookings.map((b) => {
                                const pillLabel =
                                  b.booking_type === 'podcast' ? 'podcast' : 'Ad';
                                return (
                                  <React.Fragment key={b.id}>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        router.push(
                                          `/admin/bookings/${b.id}?type=${encodeURIComponent(
                                            b.booking_type || 'ad'
                                          )}`
                                        );
                                      }}
                                      title={`${pillLabel} • ${formatCalendarPillTime(b)} (${b.booking_number})`}
                                      className="w-full h-[20px] px-2 rounded-[4px] bg-[#FED757] hover:bg-[#fecb2e] text-[#000000] text-[10px] font-normal leading-none flex items-center justify-center truncate transition-colors cursor-pointer"
                                    >
                                      {pillLabel}
                                    </button>
                                    {isActiveDay && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          router.push(
                                            `/admin/bookings/${b.id}?type=${encodeURIComponent(
                                              b.booking_type || 'ad'
                                            )}`
                                          );
                                        }}
                                        title={`View booking ${b.booking_number}`}
                                        className="w-full h-[20px] px-2 rounded-[4px] bg-[#000000] hover:bg-neutral-800 text-white text-[10px] font-normal leading-none flex items-center justify-center truncate transition-colors cursor-pointer"
                                      >
                                        {formatCalendarPillTime(b)}
                                      </button>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                              {extraCount > 0 && (
                                <span className="text-[9.5px] font-medium text-[#788B9A] leading-none pt-0.5">
                                  +{extraCount} more
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
          {/* Table Heading Row (Checkbox + Date ▾ + Time ▾ + Duration ▾) */}
          <div className="hidden sm:grid grid-cols-[50px_1.35fr_1.15fr_1fr_110px] items-center px-[30px] pb-4 text-[12.64px] font-normal text-[#06152B]/70 select-none">
            <div>
              <button
                type="button"
                onClick={toggleSelectAll}
                aria-label="Select all bookings"
                className={`w-[20px] h-[20px] rounded-[2px] flex items-center justify-center transition-colors cursor-pointer ${
                  allVisibleSelected
                    ? 'bg-[#3A36DB] border border-[#3A36DB]'
                    : 'border border-[#06152B]/30 bg-transparent hover:border-[#06152B]/60'
                }`}
              >
                {allVisibleSelected && (
                  <Check size={13} className="text-white stroke-[2.8]" />
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSortClick('date')}
              className="inline-flex items-center gap-2 text-left hover:text-[#06152B] transition-colors cursor-pointer w-fit"
            >
              <span>Date</span>
              <span className="text-[9px] leading-none">
                {sortBy === 'date' && sortDir === 'asc' ? '▲' : '▼'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSortClick('time')}
              className="inline-flex items-center gap-2 text-left hover:text-[#06152B] transition-colors cursor-pointer w-fit"
            >
              <span>Time</span>
              <span className="text-[9px] leading-none">
                {sortBy === 'time' && sortDir === 'asc' ? '▲' : '▼'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSortClick('type')}
              className="inline-flex items-center gap-2 text-left hover:text-[#06152B] transition-colors cursor-pointer w-fit"
            >
              <span>Duration</span>
              <span className="text-[9px] leading-none">
                {sortBy === 'type' && sortDir === 'asc' ? '▲' : '▼'}
              </span>
            </button>

            <div />
          </div>

          {/* Schedule Floating Row Cards (gap: 10px, height: 70px, radius: 10px, bg: #FFFFFF) */}
          <div className="space-y-[10px]">
            {loading ? (
              Array.from({ length: 7 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-[10px] min-h-[70px] px-[30px] flex items-center justify-between animate-pulse"
                >
                  <div className="flex items-center gap-8 w-full">
                    <div className="w-5 h-5 rounded bg-slate-100" />
                    <div className="h-4 w-28 bg-slate-100 rounded" />
                    <div className="h-4 w-24 bg-slate-100 rounded" />
                    <div className="h-4 w-20 bg-slate-100 rounded" />
                  </div>
                  <div className="flex items-center gap-5 shrink-0">
                    <div className="w-10 h-10 rounded-full bg-slate-100" />
                    <div className="w-10 h-10 rounded-full bg-slate-100" />
                  </div>
                </div>
              ))
            ) : filteredBookings.length === 0 ? (
              <div className="bg-white rounded-[10px] py-16 px-6 text-center text-sm text-[#788B9A]">
                {selectedDateKey
                  ? `No bookings scheduled for ${calendarHeaderLabel}.`
                  : 'No bookings match your current search or filters.'}
              </div>
            ) : (
              filteredBookings.map((b) => {
                const isChecked = selectedIds.includes(b.id);
                const typeDisplay =
                  b.booking_type === 'podcast' ? 'Podcast' : 'Screen Ad';

                return (
                  <div
                    key={b.id}
                    className="bg-white rounded-[10px] min-h-[70px] px-5 sm:px-[30px] py-3.5 sm:py-0 grid grid-cols-1 sm:grid-cols-[50px_1.35fr_1.15fr_1fr_110px] items-center gap-3 sm:gap-0 hover:shadow-[0_4px_16px_rgba(6,21,43,0.04)] transition-shadow"
                  >
                    {/* Checkbox */}
                    <div className="hidden sm:flex items-center">
                      <button
                        type="button"
                        onClick={() => toggleRowSelect(b.id)}
                        aria-label={`Select booking ${b.booking_number}`}
                        className={`w-[20px] h-[20px] rounded-[2px] flex items-center justify-center transition-colors cursor-pointer ${
                          isChecked
                            ? 'bg-[#3A36DB] border border-[#3A36DB]'
                            : 'border border-[#06152B]/30 bg-white hover:border-[#06152B]/60'
                        }`}
                      >
                        {isChecked && (
                          <Check size={13} className="text-white stroke-[2.8]" />
                        )}
                      </button>
                    </div>

                    {/* Date with Gold Calendar Icon */}
                    <div className="flex items-center gap-[10px] text-[14px] font-normal leading-[18px] text-[#06152B] whitespace-nowrap">
                      <CalendarDays
                        size={19}
                        className="text-[#FED757] shrink-0 stroke-[1.9]"
                      />
                      <span>{formatRowDate(b)}</span>
                    </div>

                    {/* Time with Dark Clock Icon */}
                    <div className="flex items-center gap-[10px] text-[14px] font-normal leading-[18px] text-[#06152B] whitespace-nowrap">
                      <Clock
                        size={19}
                        className="text-[#06152B] shrink-0 stroke-[1.8]"
                      />
                      <span>{formatRowTime(b)}</span>
                    </div>

                    {/* Type / Duration Column ("Podcast" / "Screen Ad") */}
                    <div className="text-[14px] font-normal leading-[18px] text-[#06152B] whitespace-nowrap">
                      {typeDisplay}
                    </div>

                    {/* Action Icon Circles: Gold Eye (#FED757) + Black Trash (#000000) */}
                    <div className="flex items-center sm:justify-end gap-[20px]">
                      <Link
                        href={`/admin/bookings/${b.id}?type=${encodeURIComponent(
                          b.booking_type || 'ad'
                        )}`}
                        title="View booking details"
                        aria-label="View booking details"
                        className="w-[40px] h-[40px] rounded-full bg-[#FED757] hover:bg-[#fecb2e] flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0"
                      >
                        <Eye size={16} className="text-white stroke-[2]" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(b)}
                        title="Delete booking"
                        aria-label="Delete booking"
                        className="w-[40px] h-[40px] rounded-full bg-[#000000] hover:bg-neutral-800 flex items-center justify-center transition-all cursor-pointer active:scale-95 shrink-0"
                      >
                        <Trash2 size={16} className="text-white stroke-[1.9]" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
            </>
          )}
        </section>
      </div>

      {/* ── MODAL 1: FILTER POPUP (Exact Figma 383x433px Spec) ── */}
      {filterOpen && (
        <div
          onClick={() => setFilterOpen(false)}
          className="fixed inset-0 bg-black/15 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[383px] h-[433px] bg-white rounded-[20px] px-5 pt-5 pb-[56px] shadow-2xl flex flex-col justify-between animate-in fade-in zoom-in-95 font-sans"
          >
            <div>
              <h2 className="text-[20px] font-semibold leading-[30px] text-[#16151C]">
                Filter
              </h2>

              <div className="w-full border-t border-[rgba(162,161,168,0.1)] mt-4 mb-[21px]" />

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

              {/* Filter Options ("All bookings": All / Podcast / Screen Ads) */}
              <div className="mt-[19px] space-y-4">
                <h3 className="text-[16px] font-semibold leading-6 text-[#16151C]">
                  All bookings
                </h3>

                <div className="grid grid-cols-[117px_auto] gap-x-[30px] gap-y-[10px]">
                  {visibleFilterOptions.map((opt) => {
                    const isChecked = draftFilters.includes(opt.key);
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => toggleDraftFilter(opt.key)}
                        className="flex items-center gap-[10px] h-6 text-left cursor-pointer group select-none"
                      >
                        <span className="w-6 h-6 flex items-center justify-center shrink-0">
                          <span
                            className={`w-5 h-5 flex items-center justify-center transition-all ${
                              isChecked
                                ? 'rounded-[5px] bg-[#FED757] border border-[#FED757]'
                                : 'rounded-[4px] bg-white border-[1.5px] border-[rgba(162,161,168,0.2)] group-hover:border-[#FED757]'
                            }`}
                          >
                            {isChecked && (
                              <Check size={13} className="text-white stroke-[2.8]" />
                            )}
                          </span>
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

            <div className="flex items-center gap-[11px]">
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="w-[166px] flex-1 h-[50px] bg-white hover:bg-slate-50 border border-[rgba(162,161,168,0.2)] rounded-[10px] text-[16px] font-normal leading-[21px] text-[#16151C] flex items-center justify-center transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyFilters}
                className="w-[166px] flex-1 h-[50px] bg-[#FED757] hover:bg-[#fecb2e] rounded-[6px] text-[16px] font-normal leading-[21px] text-[#000000] flex items-center justify-center transition-colors cursor-pointer active:scale-[0.98]"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: VIEW BOOKING DETAILS MODAL ── */}
      {selectedBooking && (
        <div
          onClick={() => setSelectedBooking(null)}
          className="fixed inset-0 bg-black/15 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] bg-white rounded-[24px] p-7 shadow-2xl animate-in fade-in zoom-in-95 font-sans"
          >
            <div className="flex items-start justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-[19px] font-semibold text-[#16151C]">
                    Booking {selectedBooking.booking_number}
                  </h2>
                  {renderStatusPill(selectedBooking.status)}
                </div>
                <p className="text-xs text-[#788B9A] mt-1">
                  {selectedBooking.booking_type === 'podcast'
                    ? 'Podcast Studio Session'
                    : 'Digital Screen Ad Booking'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="p-1.5 text-[#344053] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                aria-label="Close booking details"
              >
                <X size={18} />
              </button>
            </div>

            <div className="py-5 grid grid-cols-2 gap-4 text-sm">
              <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-100">
                <div className="text-[11px] font-medium text-[#788B9A] uppercase">
                  Client
                </div>
                <div className="font-semibold text-[#06152B] mt-1">
                  {selectedBooking.user_name || '—'}
                </div>
                <div className="text-xs text-[#788B9A] truncate">
                  {selectedBooking.user_email || '—'}
                </div>
              </div>

              <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-100">
                <div className="text-[11px] font-medium text-[#788B9A] uppercase">
                  Total Cost
                </div>
                <div className="text-[17px] font-bold text-[#D4AF37] mt-1">
                  ₦{Number(selectedBooking.total_cost || 0).toLocaleString()}
                </div>
                <div className="text-xs text-[#788B9A]">
                  {formatDurationLabel(selectedBooking)}
                </div>
              </div>

              <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-100">
                <div className="text-[11px] font-medium text-[#788B9A] uppercase">
                  Date &amp; Time
                </div>
                <div className="font-medium text-[#06152B] mt-1">
                  {formatRowDate(selectedBooking)}
                </div>
                <div className="text-xs text-[#788B9A]">
                  {formatRowTime(selectedBooking)}
                </div>
              </div>

              <div className="bg-[#F8FAFC] rounded-xl p-3.5 border border-slate-100">
                <div className="text-[11px] font-medium text-[#788B9A] uppercase">
                  Screen / Package
                </div>
                <div className="font-medium text-[#06152B] mt-1 truncate">
                  {selectedBooking.screen_name ||
                    selectedBooking.campaign_name ||
                    '—'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
              {!['cancelled', 'completed', 'ended'].includes(
                (selectedBooking.status || '').toLowerCase()
              ) ? (
                <button
                  type="button"
                  onClick={() => {
                    setCancelTarget(selectedBooking);
                    setCancelReason('');
                  }}
                  className="inline-flex items-center gap-1.5 px-4 h-[42px] rounded-[8px] border border-red-200 bg-red-50/70 text-red-600 hover:bg-red-100/70 text-xs font-medium cursor-pointer transition-colors"
                >
                  <Ban size={14} />
                  <span>Cancel &amp; Refund</span>
                </button>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="px-6 h-[42px] rounded-[8px] bg-[#FED757] hover:bg-[#fecb2e] text-sm font-medium text-[#000000] cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: DELETE CONFIRMATION MODAL (Consistent 383x276px Figma Spec) ── */}
      {deleteTarget && (
        <div
          onClick={() => !deleting && setDeleteTarget(null)}
          className="fixed inset-0 bg-black/15 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[383px] h-[276px] bg-white rounded-[20px] px-5 pt-[39px] pb-[49px] shadow-2xl flex flex-col justify-between animate-in fade-in zoom-in-95 font-sans"
          >
            <h3 className="text-[20px] font-semibold leading-[30px] text-[#16151C] text-center">
              Are you sure you want to delete this booking?
            </h3>

            <div className="flex items-center gap-[11px]">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="flex-1 h-[50px] rounded-[10px] border border-[rgba(162,161,168,0.2)] bg-white hover:bg-slate-50 text-[16px] font-normal leading-[21px] text-[#16151C] flex items-center justify-center cursor-pointer transition-colors"
              >
                No
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteBooking}
                className="flex-1 h-[50px] rounded-[6px] bg-[#D4AF37] hover:bg-[#c5a02c] text-[16px] font-normal leading-[21px] text-[#000000] flex items-center justify-center cursor-pointer transition-colors active:scale-[0.98] disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Yes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 4: CANCEL & REFUND BOOKING MODAL ── */}
      {cancelTarget && (
        <div
          onClick={() => !cancelling && setCancelTarget(null)}
          className="fixed inset-0 bg-black/20 backdrop-blur-md z-[60] flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] bg-white rounded-[20px] p-6 shadow-2xl animate-in fade-in zoom-in-95 font-sans"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[18px] font-semibold text-[#16151C]">
                Cancel Booking {cancelTarget.booking_number}
              </h3>
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="p-1 text-[#788B9A] hover:text-[#16151C] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCancelBooking} className="space-y-4">
              <p className="text-xs text-[#788B9A] leading-relaxed">
                Cancelling this booking will automatically refund eligible wallet
                credit to the client.
              </p>

              <div>
                <label className="block text-xs font-medium text-[#16151C] mb-1.5">
                  Cancellation reason
                </label>
                <input
                  type="text"
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Requested by client or screen maintenance"
                  className="w-full h-[44px] px-3.5 rounded-[10px] border border-[rgba(162,161,168,0.25)] text-sm text-[#16151C] outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelTarget(null)}
                  className="flex-1 h-[46px] rounded-[10px] border border-[rgba(162,161,168,0.2)] bg-white hover:bg-slate-50 text-sm font-medium text-[#16151C] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={cancelling}
                  className="flex-1 h-[46px] rounded-[6px] bg-[#D4AF37] hover:bg-[#c5a02c] text-sm font-medium text-[#000000] cursor-pointer disabled:opacity-60"
                >
                  {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
