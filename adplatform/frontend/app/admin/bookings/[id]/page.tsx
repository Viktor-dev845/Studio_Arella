'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import { useToast } from '@/components/ui/ToastProvider';
import {
  User as UserIcon,
  Trash2,
  Search,
  Sun,
  RotateCcw,
  Bell,
  PanelRightClose,
  Star,
  Layout,
} from 'lucide-react';

interface BookingDetailData {
  id: string;
  booking_number: string;
  booking_type: 'podcast' | 'ad' | string;
  user_id?: string | null;
  user_name?: string | null;
  user_business_name?: string | null;
  user_email?: string | null;
  user_avatar?: string | null;
  total_cost: number | string;
  status: string;
  start_time?: string | null;
  end_time?: string | null;
  duration_minutes?: number | null;
  package_type?: string | null;
  notes?: string | null;
  series_id?: string | null;
  is_recurring?: boolean;
  screen_name?: string | null;
  screen_location?: string | null;
  campaign_id?: string | null;
  campaign_name?: string | null;
  campaign_description?: string | null;
  campaign_budget?: number | string | null;
  campaign_start_date?: string | null;
  campaign_end_date?: string | null;
  creative_title?: string | null;
  creative_description?: string | null;
  created_at?: string;
}

function formatCompactTime(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  let hours = d.getHours();
  const mins = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${hours}:${mins}${ampm}`;
}

function formatScheduleDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatBookingDuration(b: BookingDetailData): string {
  if (b.booking_type === 'ad') {
    const rangeStart = b.campaign_start_date || b.start_time;
    const rangeEnd = b.campaign_end_date || b.end_time;
    if (rangeStart && rangeEnd) {
      const diffMs = new Date(rangeEnd).getTime() - new Date(rangeStart).getTime();
      const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays >= 28) {
        const months = Math.max(1, Math.round(diffDays / 30));
        return `${months} ${months === 1 ? 'month' : 'months'}`;
      }
      if (diffDays >= 7 && diffDays % 7 === 0) {
        const weeks = diffDays / 7;
        return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
      }
      if (diffDays >= 1) {
        return `${diffDays} ${diffDays === 1 ? 'day' : 'days'}`;
      }
      const mins = Math.round(diffMs / 60000);
      if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        const hrLabel = `${hrs} ${hrs === 1 ? 'hour' : 'hours'}`;
        return rem > 0 ? `${hrLabel} ${rem} mins` : hrLabel;
      }
      if (mins > 0) return `${mins} mins`;
    }
    return 'Standard slot';
  }

  let mins = Number(b.duration_minutes || 0);
  if (!mins && b.start_time && b.end_time) {
    const diff = Math.round(
      (new Date(b.end_time).getTime() - new Date(b.start_time).getTime()) / 60000
    );
    if (diff > 0) mins = diff;
  }
  if (mins <= 0) return 'Standard slot';
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    const hrLabel = `${hrs}${hrs === 1 ? 'hour' : 'hours'}`;
    return rem > 0 ? `${hrLabel} ${rem}mins` : hrLabel;
  }
  return `${mins}mins`;
}

function buildDescription(b: BookingDetailData): string {
  if (b.booking_type === 'podcast') {
    if (b.notes && b.notes.trim()) return b.notes.trim();
    const pkg = b.package_type || 'Podcast';
    return `${pkg} studio session (${b.booking_number}). Booked via Studio Arella podcast studio.`;
  }

  if (b.creative_description && b.creative_description.trim()) {
    return b.creative_description.trim();
  }
  if (b.campaign_description && b.campaign_description.trim()) {
    return b.campaign_description.trim();
  }

  const parts: string[] = [];
  if (b.campaign_name) parts.push(`Campaign: ${b.campaign_name}.`);
  if (b.creative_title) parts.push(`Creative: ${b.creative_title}.`);
  if (b.screen_name) {
    parts.push(
      `Digital screen placement on ${b.screen_name}${
        b.screen_location ? ` (${b.screen_location})` : ''
      }.`
    );
  }
  return parts.length > 0
    ? parts.join(' ')
    : `Digital screen ad booking (${b.booking_number}).`;
}

export default function AdminBookingDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const bookingId = params?.id as string;
  const typeParam = searchParams?.get('type') || '';

  const [booking, setBooking] = useState<BookingDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [startingSession, setStartingSession] = useState(false);

  const fetchBookingDetails = useCallback(() => {
    if (!bookingId) return;
    setLoading(true);
    setNotFound(false);
    const querySuffix = typeParam
      ? `?type=${encodeURIComponent(typeParam)}`
      : '';
    api
      .get(`/admin/bookings/${bookingId}${querySuffix}`)
      .then((res) => {
        if (res.data?.booking) {
          setBooking(res.data.booking);
        } else {
          setNotFound(true);
        }
      })
      .catch(() => {
        setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [bookingId, typeParam]);

  useEffect(() => {
    fetchBookingDetails();
  }, [fetchBookingDetails]);

  const handleRemoveBooking = async () => {
    if (!booking || removing) return;
    setRemoving(true);
    try {
      await api.delete(
        `/admin/bookings/${booking.id}?type=${encodeURIComponent(
          booking.booking_type || 'ad'
        )}`
      );
      toast('Booking removed successfully', 'success');
      setRemoveModalOpen(false);
      router.push('/admin/bookings');
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to remove booking', 'error');
    } finally {
      setRemoving(false);
    }
  };

  const handleKickStartSession = async () => {
    if (!booking || startingSession) return;
    setStartingSession(true);
    try {
      await api.put(`/admin/bookings/${booking.id}/status`, {
        status: 'active',
        type: booking.booking_type || 'ad',
      });
      setBooking((prev) =>
        prev
          ? {
              ...prev,
              status: prev.booking_type === 'podcast' ? 'confirmed' : 'active',
            }
          : prev
      );
      toast(
        booking.booking_type === 'podcast'
          ? 'Podcast session started successfully'
          : 'Advert campaign started successfully',
        'success'
      );
    } catch (err: any) {
      toast(
        err?.response?.data?.message ||
          (booking.booking_type === 'podcast'
            ? 'Failed to kick start session'
            : 'Failed to kick start advert campaign'),
        'error'
      );
    } finally {
      setStartingSession(false);
    }
  };

  const clientTitle =
    booking?.user_business_name ||
    booking?.user_name ||
    booking?.user_email ||
    'Client';

  const isPodcast = booking?.booking_type === 'podcast';
  const typeBadgeLabel = isPodcast ? 'Podcast' : 'Advertiser';
  const billingRowLabel = isPodcast ? 'Billing' : 'Budget';
  const kickStartLabel = isPodcast
    ? 'Kick start session'
    : 'Kick start advert campaign';
  const billingAmount = isPodcast
    ? Number(booking?.total_cost || 0)
    : Number(booking?.total_cost || booking?.campaign_budget || 0);

  const rawDate = booking?.start_time || booking?.campaign_start_date || booking?.created_at;
  const scheduleDateStr = formatScheduleDate(rawDate);
  const startTimeStr = formatCompactTime(booking?.start_time || booking?.created_at);
  const isRecurring = Boolean(booking?.is_recurring || booking?.series_id);
  const recurringSuffixLabel = isPodcast
    ? '(Recurring schedule)'
    : '(Recurring campaign)';

  const endDisplayStr = isPodcast
    ? formatCompactTime(booking?.end_time)
    : (() => {
        const rawEnd = booking?.campaign_end_date || booking?.end_time;
        if (!rawEnd) return '';
        const formatted = formatScheduleDate(rawEnd);
        return formatted === '—' ? '' : formatted;
      })();

  const statusRaw = (booking?.status || '').toLowerCase().trim();
  const isPendingStatus =
    !statusRaw || statusRaw === 'pending' || statusRaw === 'pending_payment';

  let statusWord = 'Pending';
  let statusColorClass = 'text-[#D2AB2B]';
  let statusTimeSuffix = '';

  if (statusRaw === 'confirmed' || statusRaw === 'active' || statusRaw === 'in_progress') {
    statusWord = 'Active';
    statusColorClass = 'text-[#03C5D2]';
    statusTimeSuffix = endDisplayStr ? ` (Ends by ${endDisplayStr})` : '';
  } else if (statusRaw === 'completed' || statusRaw === 'ended') {
    statusWord = 'Completed';
    statusColorClass = 'text-[#059669]';
    statusTimeSuffix = endDisplayStr ? ` (Ended by ${endDisplayStr})` : '';
  } else if (statusRaw === 'cancelled' || statusRaw === 'canceled') {
    statusWord = 'Cancelled';
    statusColorClass = 'text-[#E93131]';
    statusTimeSuffix = '';
  }

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto text-[#101828] font-sans pb-10">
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
              title="Refresh"
              onClick={fetchBookingDetails}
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

      {/* ── SUB-BREADCRUMB TITLE & < BACK LINK (Exact Figma Placement) ── */}
      <div className="pt-2 space-y-5">
        <div className="text-[16px] font-normal leading-[21px] text-[rgba(16,24,40,0.8)]">
          <Link href="/admin/users" className="hover:text-[#101828] transition-colors">
            All users
          </Link>{' '}
          &gt;{' '}
          {booking?.user_id ? (
            <Link
              href={`/admin/users/${booking.user_id}`}
              className="hover:text-[#101828] hover:underline transition-colors"
            >
              {loading ? '...' : clientTitle}
            </Link>
          ) : (
            <span>{loading ? '...' : clientTitle}</span>
          )}
        </div>

        <div>
          <Link
            href="/admin/bookings"
            className="inline-flex items-center text-[14px] font-normal leading-[18px] text-[rgba(16,24,40,0.8)] hover:text-[#101828] transition-colors"
          >
            &lt; BACK
          </Link>
        </div>
      </div>

      {/* ── MAIN BOOKING DETAIL CONTAINER (1080 × 561px Figma Spec) ── */}
      {loading ? (
        <div className="max-w-[1080px] min-h-[561px] bg-white/40 border border-[#D7D7D7] rounded-[8px] px-6 pt-6 pb-16 animate-pulse space-y-8">
          <div className="flex items-center justify-between max-w-[931px]">
            <div className="flex items-center gap-4">
              <div className="w-[58px] h-[58px] rounded-full bg-slate-200" />
              <div className="h-8 w-48 bg-slate-200 rounded" />
              <div className="h-6 w-16 bg-slate-200 rounded-full" />
            </div>
            <div className="w-[203px] h-[44px] rounded-[16px] bg-slate-200" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 max-w-[924px] gap-[20px]">
            <div className="h-[373px] bg-white rounded-[8px] border border-[#D7D7D7]" />
            <div className="h-[373px] bg-white rounded-[8px] border border-[#D7D7D7]" />
          </div>
        </div>
      ) : notFound || !booking ? (
        <div className="max-w-[1080px] bg-white border border-[#D7D7D7] rounded-[8px] p-12 text-center space-y-4">
          <p className="text-base font-medium text-[#101828]">
            Booking could not be found.
          </p>
          <Link
            href="/admin/bookings"
            className="inline-flex items-center justify-center px-5 h-[42px] rounded-[10px] bg-[#FED757] hover:bg-[#fecb2e] text-sm font-normal text-black transition-colors"
          >
            Return to All Bookings
          </Link>
        </div>
      ) : (
        <div className="max-w-[1080px] min-h-[561px] bg-white/40 border border-[#D7D7D7] rounded-[8px] px-5 sm:px-[24px] pt-[24px] pb-[73px]">
          {/* Header Row: Wireframe Avatar + Client Name + Cyan Type Pill + Remove Button */}
          <div className="max-w-[931px] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center flex-wrap gap-y-3">
              {/* 58px Wireframe Avatar (#5F6D7E) */}
              <div className="w-[58px] h-[58px] rounded-full bg-[#5F6D7E] flex items-center justify-center shrink-0 overflow-hidden">
                <UserIcon size={25} className="text-white stroke-[1.8]" />
              </div>

              <h1 className="ml-[16px] text-[28px] font-bold leading-[36px] text-[#101828]">
                {clientTitle}
              </h1>

              {/* Cyan Type Pill ("Podcast" / "Screen Ad") */}
              <span className="ml-4 sm:ml-[39px] inline-flex items-center justify-center px-2.5 h-[24.2px] rounded-[16.53px] bg-[rgba(3,197,210,0.2)] text-[#005055] text-[13.54px] font-normal leading-[18px]">
                {typeBadgeLabel}
              </span>
            </div>

            {/* White Outlined Remove Button (203 × 44px, radius 16px, #E93131) */}
            <button
              type="button"
              onClick={() => setRemoveModalOpen(true)}
              className="w-[203px] h-[44px] bg-white hover:bg-rose-50 border border-[#D7D7D7] hover:border-rose-200 rounded-[16px] flex items-center justify-center gap-[10px] text-[16px] font-normal leading-[21px] text-[#E93131] transition-colors cursor-pointer self-start sm:self-auto shrink-0"
            >
              <Trash2 size={21} className="text-[#E93131] stroke-[1.6]" />
              <span>Remove</span>
            </button>
          </div>

          {/* Two Side-by-Side Inner White Cards (452 × 373px each, 20px gap) */}
          <div className="mt-[33px] sm:ml-[7px] max-w-[924px] grid grid-cols-1 lg:grid-cols-2 gap-[20px]">
            {/* ── CARD 1: SESSION INFO ── */}
            <div className="min-h-[373px] bg-white border border-[#D7D7D7] rounded-[8px] shadow-[1px_1px_2px_rgba(0,0,0,0.08)] px-[16px] pt-[18px] pb-[28px] flex flex-col justify-between">
              <div>
                <h2 className="text-[17px] font-medium leading-[22px] tracking-[0.01em] text-[#D2AB2B]">
                  Session info
                </h2>

                <div className="mt-[30px] space-y-[16px] text-[14px] font-normal leading-[18px] text-[#101828]">
                  {/* Schedule */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
                    <span className="w-[104px] shrink-0 text-[#101828]">
                      Schedule
                    </span>
                    <span className="text-[#101828]">
                      {scheduleDateStr}
                      {startTimeStr ? `\u00A0\u00A0${startTimeStr}` : ''}
                      {isRecurring ? `\u00A0\u00A0${recurringSuffixLabel}` : ''}
                    </span>
                  </div>

                  {/* Billing (Podcast) / Budget (Advertiser) */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
                    <span className="w-[104px] shrink-0 text-[#101828]">
                      {billingRowLabel}
                    </span>
                    <span className="text-[#101828]">
                      NGN{billingAmount.toLocaleString()}
                    </span>
                  </div>

                  {/* Duration */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
                    <span className="w-[104px] shrink-0 text-[#101828]">
                      Duration
                    </span>
                    <span className="text-[#101828]">
                      {formatBookingDuration(booking)}
                    </span>
                  </div>

                  {/* Status */}
                  <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-3">
                    <span className="w-[104px] shrink-0 text-[#101828]">
                      Status
                    </span>
                    <span className="text-[#101828]">
                      <span className={statusColorClass}>{statusWord}</span>
                      {statusTimeSuffix}
                    </span>
                  </div>
                </div>
              </div>

              {/* Kick start session / advert campaign CTA (Visible only when Pending, 242 × 41px, radius 16px) */}
              {isPendingStatus && (
                <div className="pt-8 flex justify-end sm:pr-[14px]">
                  <button
                    type="button"
                    disabled={startingSession}
                    onClick={handleKickStartSession}
                    className="w-[242px] h-[41px] bg-white hover:bg-[#FEF9E7]/60 border border-[#D7D7D7] hover:border-[#D2AB2B] rounded-[16px] flex items-center justify-center text-[16px] font-normal leading-[21px] text-[#101828] transition-colors cursor-pointer active:scale-[0.99] disabled:opacity-60"
                  >
                    {startingSession ? 'Starting...' : kickStartLabel}
                  </button>
                </div>
              )}
            </div>

            {/* ── CARD 2: DESCRIPTION ── */}
            <div className="min-h-[373px] bg-white border border-[#D7D7D7] rounded-[8px] shadow-[1px_1px_2px_rgba(0,0,0,0.08)] px-[16px] pt-[24px] pb-6">
              <h2 className="text-[17px] font-medium leading-[22px] tracking-[0.01em] text-[#D2AB2B]">
                Description
              </h2>

              <p className="mt-[24px] max-w-[290px] text-[14px] font-normal leading-[18px] text-[#101828] whitespace-pre-line">
                {buildDescription(booking)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── REMOVE CONFIRMATION MODAL (Exact 383 × 276px Figma Spec) ── */}
      {removeModalOpen && booking && (
        <div
          onClick={() => !removing && setRemoveModalOpen(false)}
          className="fixed inset-0 bg-black/15 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[383px] h-[276px] bg-white rounded-[20px] px-5 pt-[39px] pb-[49px] shadow-2xl flex flex-col justify-between animate-in fade-in zoom-in-95 font-sans"
          >
            <h3 className="text-[20px] font-semibold leading-[30px] text-[#16151C] text-center">
              Are you sure you want to remove this booking?
            </h3>

            <div className="flex items-center gap-[11px]">
              <button
                type="button"
                disabled={removing}
                onClick={() => setRemoveModalOpen(false)}
                className="flex-1 h-[50px] rounded-[10px] border border-[rgba(162,161,168,0.2)] bg-white hover:bg-slate-50 text-[16px] font-normal leading-[21px] text-[#16151C] flex items-center justify-center cursor-pointer transition-colors"
              >
                No
              </button>
              <button
                type="button"
                disabled={removing}
                onClick={handleRemoveBooking}
                className="flex-1 h-[50px] rounded-[6px] bg-[#D4AF37] hover:bg-[#c5a02c] text-[16px] font-normal leading-[21px] text-[#000000] flex items-center justify-center cursor-pointer transition-colors active:scale-[0.98] disabled:opacity-60"
              >
                {removing ? 'Removing...' : 'Yes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
