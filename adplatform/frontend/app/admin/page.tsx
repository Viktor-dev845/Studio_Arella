'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import {
  Users,
  DollarSign,
  CalendarCheck,
  Megaphone,
  ChevronDown,
  MoreHorizontal,
} from 'lucide-react';

interface TrendPoint {
  day: string;
  date: string;
  bookings: number;
  revenue: number;
}

interface AnalyticsBreakdown {
  ad_bookings: number;
  campaigns: number;
  podcast_bookings: number;
  completed_rate: number;
  total_transactions: number;
}

interface DashboardStats {
  range: string;
  users: number;
  campaigns: number;
  bookings: number;
  screens: number;
  revenue: number;
  recent_users: any[];
  pending_ads: number;
  pending_requests: number;
  leads_count: number;
  booking_trend?: TrendPoint[];
  analytics_breakdown?: AnalyticsBreakdown;
}

const RANGE_OPTIONS = [
  { label: 'All Time', value: 'all' },
  { label: 'This Week', value: 'week' },
  { label: 'This Month', value: 'month' },
  { label: 'Last 30 Days', value: '30d' },
] as const;

function formatStatusLabel(status?: string | null): string {
  const s = (status || 'pending').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function getStatusBadgeClasses(status?: string | null): string {
  const s = (status || '').toLowerCase();
  if (s === 'confirmed' || s === 'active' || s === 'completed') {
    return 'bg-[rgba(152,255,197,0.5)] text-[#07BC56]';
  }
  if (s === 'cancelled' || s === 'rejected' || s === 'failed') {
    return 'bg-red-100 text-red-700';
  }
  return 'bg-[#FED757]/25 text-[#9A7409]';
}

function buildSmoothSplinePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x},${points[0].y}`;
  let d = `M ${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx},${p0.y} ${cx},${p1.y} ${p1.x},${p1.y}`;
  }
  return d;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentBookings, setRecentBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedRange, setSelectedRange] = useState<(typeof RANGE_OPTIONS)[number]>(
    RANGE_OPTIONS[0]
  );
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeDayIndex, setActiveDayIndex] = useState(6);

  const loadDashboard = useCallback(async (rangeVal: string) => {
    setLoading(true);
    try {
      const [statsRes, bookingsRes] = await Promise.all([
        api.get(`/admin/stats?range=${encodeURIComponent(rangeVal)}`).catch(() => null),
        api.get('/admin/bookings?limit=5').catch(() => null),
      ]);
      if (statsRes?.data) {
        setStats(statsRes.data);
        const trendLen = statsRes.data?.booking_trend?.length || 0;
        if (trendLen > 0) {
          // Focus on the highest-activity day in the 7-day window (or today)
          let bestIdx = trendLen - 1;
          let bestVal = -1;
          statsRes.data.booking_trend.forEach((pt: TrendPoint, i: number) => {
            if (pt.bookings >= bestVal) {
              bestVal = pt.bookings;
              bestIdx = i;
            }
          });
          setActiveDayIndex(bestIdx);
        }
      }
      if (bookingsRes?.data?.bookings) {
        setRecentBookings(bookingsRes.data.bookings);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(selectedRange.value);
  }, [selectedRange.value, loadDashboard]);

  // Real 7-day booking trend coordinates
  const trendData: TrendPoint[] = useMemo(() => {
    if (stats?.booking_trend && stats.booking_trend.length > 0) {
      return stats.booking_trend;
    }
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => ({
      day: d,
      date: '',
      bookings: 0,
      revenue: 0,
    }));
  }, [stats?.booking_trend]);

  const maxBookings = useMemo(() => {
    const rawMax = Math.max(...trendData.map((d) => d.bookings), 0);
    return Math.max(5, Math.ceil(rawMax * 1.25));
  }, [trendData]);

  const chartPoints = useMemo(() => {
    const xCoords = [45, 142, 239, 336, 433, 530, 625];
    const yBottom = 200;
    const yTop = 28;
    return trendData.map((pt, idx) => {
      const x = xCoords[idx] ?? 45 + idx * 95;
      const ratio = maxBookings > 0 ? pt.bookings / maxBookings : 0;
      const y = Math.round(yBottom - ratio * (yBottom - yTop));
      return { ...pt, x, y, idx };
    });
  }, [trendData, maxBookings]);

  const splinePath = useMemo(() => buildSmoothSplinePath(chartPoints), [chartPoints]);
  const areaPath = useMemo(() => {
    if (chartPoints.length === 0) return '';
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    return `${splinePath} L ${last.x},200 L ${first.x},200 Z`;
  }, [splinePath, chartPoints]);

  const yTicks = useMemo(() => {
    return [1, 0.75, 0.5, 0.25, 0].map((pct) => ({
      y: Math.round(200 - pct * (200 - 28)),
      label: String(Math.round(maxBookings * pct)),
    }));
  }, [maxBookings]);

  // Real Analytics Donut Breakdown
  const breakdown = stats?.analytics_breakdown || {
    ad_bookings: 0,
    campaigns: stats?.campaigns || 0,
    podcast_bookings: 0,
    completed_rate: 0,
    total_transactions: 0,
  };
  const donutSegments = useMemo(() => {
    const circumference = 2 * Math.PI * 38; // ~238.76
    const total =
      breakdown.ad_bookings + breakdown.campaigns + breakdown.podcast_bookings;
    if (total === 0) {
      return {
        adLen: 0,
        campLen: 0,
        podLen: 0,
        adOffset: 0,
        campOffset: 0,
        podOffset: 0,
        circumference,
        total,
      };
    }
    const adLen = (breakdown.ad_bookings / total) * circumference;
    const campLen = (breakdown.campaigns / total) * circumference;
    const podLen = (breakdown.podcast_bookings / total) * circumference;
    return {
      adLen,
      campLen,
      podLen,
      adOffset: 0,
      campOffset: -adLen,
      podOffset: -(adLen + campLen),
      circumference,
      total,
    };
  }, [breakdown]);

  const recentUsers = stats?.recent_users || [];
  const activePoint = chartPoints[activeDayIndex] || chartPoints[chartPoints.length - 1];

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto text-[#06152B]">
      {/* ── TOP HEADER: "Dashboard" + Date Range Filter ── */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl md:text-[26px] font-bold tracking-tight text-[#06152B]">
          Dashboard
        </h1>

        <div className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-3 px-5 py-2.5 bg-[#D4AF37] hover:bg-[#c9a32c] text-black text-[15px] font-medium rounded-[4px] transition-all cursor-pointer shadow-xs"
          >
            <span>{selectedRange.label}</span>
            <ChevronDown
              size={18}
              className={`transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-44 bg-white rounded-lg shadow-xl border border-slate-100 py-1.5 z-30">
              {RANGE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setSelectedRange(option);
                    setDropdownOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-sm hover:bg-slate-50 transition-colors cursor-pointer ${
                    selectedRange.value === option.value
                      ? 'text-[#D4AF37] font-semibold'
                      : 'text-slate-700'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── TOP 4 LIVE KPI STAT CARDS ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* 1. Total Users */}
        <Link
          href="/admin/users"
          className="bg-white rounded-[10px] p-5 flex items-center gap-4 border border-slate-100/80 shadow-xs hover:shadow-md transition-all group"
        >
          <div className="w-14 h-14 rounded-full bg-[rgba(96,92,255,0.18)] flex items-center justify-center text-[#6254FF] shrink-0 group-hover:scale-105 transition-transform">
            <Users size={22} className="stroke-[2.2]" />
          </div>
          <div>
            <div className="text-[22px] font-bold text-[#06152B] leading-tight tabular-nums">
              {loading && !stats ? '—' : Number(stats?.users ?? 0).toLocaleString()}
            </div>
            <div className="text-sm text-[#788B9A] font-normal mt-0.5">Total Users</div>
          </div>
        </Link>

        {/* 2. Total Revenue */}
        <Link
          href="/admin/finances"
          className="bg-white rounded-[10px] p-5 flex items-center gap-4 border border-slate-100/80 shadow-xs hover:shadow-md transition-all group"
        >
          <div className="w-14 h-14 rounded-full bg-[rgba(47,230,167,0.22)] flex items-center justify-center text-[#2FE5A7] shrink-0 group-hover:scale-105 transition-transform">
            <DollarSign size={24} className="stroke-[2.5]" />
          </div>
          <div>
            <div className="text-[22px] font-bold text-[#06152B] leading-tight tabular-nums">
              {loading && !stats ? '—' : `₦${Number(stats?.revenue ?? 0).toLocaleString()}`}
            </div>
            <div className="text-sm text-[#788B9A] font-normal mt-0.5">Total Revenue</div>
          </div>
        </Link>

        {/* 3. All Bookings */}
        <Link
          href="/admin/bookings"
          className="bg-white rounded-[10px] p-5 flex items-center gap-4 border border-slate-100/80 shadow-xs hover:shadow-md transition-all group"
        >
          <div className="w-14 h-14 rounded-full bg-[rgba(255,105,180,0.22)] flex items-center justify-center text-[#FF69B4] shrink-0 group-hover:scale-105 transition-transform">
            <CalendarCheck size={22} className="stroke-[2.2]" />
          </div>
          <div>
            <div className="text-[22px] font-bold text-[#06152B] leading-tight tabular-nums">
              {loading && !stats ? '—' : Number(stats?.bookings ?? 0).toLocaleString()}
            </div>
            <div className="text-sm text-[#788B9A] font-normal mt-0.5">All Bookings</div>
          </div>
        </Link>

        {/* 4. All Campaigns */}
        <Link
          href="/admin/campaigns"
          className="bg-white rounded-[10px] p-5 flex items-center gap-4 border border-slate-100/80 shadow-xs hover:shadow-md transition-all group"
        >
          <div className="w-14 h-14 rounded-full bg-[rgba(96,92,255,0.18)] flex items-center justify-center text-[#6254FF] shrink-0 group-hover:scale-105 transition-transform">
            <Megaphone size={22} className="stroke-[2.2]" />
          </div>
          <div>
            <div className="text-[22px] font-bold text-[#06152B] leading-tight tabular-nums">
              {loading && !stats ? '—' : Number(stats?.campaigns ?? 0).toLocaleString()}
            </div>
            <div className="text-sm text-[#788B9A] font-normal mt-0.5">All Campaigns</div>
          </div>
        </Link>
      </div>

      {/* ── MIDDLE ROW: 7-DAY BOOKINGS SPLINE CHART & LIVE ANALYTICS DONUT ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Live 7-Day Bookings Wave Chart */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white rounded-[10px] p-6 border border-slate-100/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-medium text-[#06152B]">Recent bookings</h2>
              <p className="text-xs text-[#788B9A] mt-0.5">
                Last 7 days booking volume (click any day for breakdown)
              </p>
            </div>
            <Link
              href="/admin/bookings"
              className="text-[#788B9A] hover:text-[#06152B] transition-colors p-1"
              aria-label="View all bookings"
            >
              <MoreHorizontal size={19} />
            </Link>
          </div>

          <div className="relative w-full h-[270px]">
            <svg viewBox="0 0 655 250" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="waveGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#DEB634" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#C1F8E5" stopOpacity="0.30" />
                </linearGradient>
                <filter id="dotShadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow
                    dx="0"
                    dy="4"
                    stdDeviation="2"
                    floodColor="#605BFF"
                    floodOpacity="0.17"
                  />
                </filter>
              </defs>

              {/* Dynamic Y-Axis Grid lines */}
              {yTicks.map((grid, i) => (
                <g key={i}>
                  <text
                    x="28"
                    y={grid.y + 4}
                    textAnchor="end"
                    className="text-[12px] fill-[#788B9A] font-sans font-normal"
                  >
                    {grid.label}
                  </text>
                  <line
                    x1="40"
                    y1={grid.y}
                    x2="635"
                    y2={grid.y}
                    stroke="#CFD9E0"
                    strokeOpacity="0.25"
                    strokeWidth="1"
                  />
                </g>
              ))}

              {/* Smooth Area Fill */}
              {areaPath && <path d={areaPath} fill="url(#waveGradient)" />}

              {/* Smooth Wave Line */}
              {splinePath && (
                <path
                  d={splinePath}
                  fill="none"
                  stroke="#DEB634"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}

              {/* Interactive Data Points */}
              {chartPoints.map((pt) => {
                const isActive = activeDayIndex === pt.idx;
                return (
                  <g
                    key={pt.idx}
                    className="cursor-pointer"
                    onClick={() => setActiveDayIndex(pt.idx)}
                  >
                    {isActive && (
                      <line
                        x1={pt.x}
                        y1={pt.y}
                        x2={pt.x}
                        y2={200}
                        stroke="#3A36DB"
                        strokeDasharray="3 3"
                        strokeWidth="1.2"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 7.5 : 6}
                      fill="#06152B"
                      stroke="#FDDD73"
                      strokeWidth="3"
                      filter="url(#dotShadow)"
                    />
                  </g>
                );
              })}

              {/* Dynamic Tooltip Badge for Selected Day */}
              {activePoint && (
                <g
                  transform={`translate(${Math.min(585, Math.max(70, activePoint.x))}, ${Math.max(
                    58,
                    activePoint.y - 14
                  )})`}
                  className="pointer-events-none"
                >
                  <rect
                    x="-54"
                    y="-52"
                    width="108"
                    height="52"
                    rx="10"
                    fill="#FED757"
                    filter="drop-shadow(0px 4px 7px rgba(3,2,41,0.07))"
                  />
                  <polygon points="0,4 -6,-1 6,-1" fill="#FED757" />
                  <text
                    x="0"
                    y="-33"
                    textAnchor="middle"
                    fill="#000000"
                    className="text-[11px] font-sans font-medium"
                  >
                    {activePoint.day}: {activePoint.bookings}{' '}
                    {activePoint.bookings === 1 ? 'booking' : 'bookings'}
                  </text>
                  <text
                    x="0"
                    y="-13"
                    textAnchor="middle"
                    fill="#000000"
                    className="text-[14px] font-sans font-bold"
                  >
                    ₦{activePoint.revenue.toLocaleString()}
                  </text>
                </g>
              )}

              {/* X-Axis Days Labels */}
              {chartPoints.map((pt) => (
                <text
                  key={pt.idx}
                  x={pt.x}
                  y="225"
                  textAnchor="middle"
                  onClick={() => setActiveDayIndex(pt.idx)}
                  className={`text-[12px] font-sans cursor-pointer ${
                    activeDayIndex === pt.idx
                      ? 'fill-[#06152B] font-semibold'
                      : 'fill-[#788B9A] font-normal'
                  }`}
                >
                  {pt.day}
                </text>
              ))}
            </svg>
          </div>
        </div>

        {/* Right: Live Analytics Donut Chart */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-[10px] p-6 border border-slate-100/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-medium text-[#06152B]">Analytics</h2>
            <Link
              href="/admin/finances"
              className="text-[#06152B] hover:opacity-75 transition-opacity p-1"
              aria-label="View revenue analytics"
            >
              <MoreHorizontal size={19} />
            </Link>
          </div>

          {/* Dynamic Donut Chart */}
          <div className="relative flex items-center justify-center my-4">
            <div className="relative w-52 h-52 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="38"
                  fill="transparent"
                  stroke="#F1F4FA"
                  strokeWidth="14"
                />

                {donutSegments.total > 0 && (
                  <>
                    {/* Ad bookings (#3A36DB) */}
                    {donutSegments.adLen > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        fill="transparent"
                        stroke="#3A36DB"
                        strokeWidth="14"
                        strokeDasharray={`${donutSegments.adLen} ${donutSegments.circumference}`}
                        strokeDashoffset={donutSegments.adOffset}
                        strokeLinecap="round"
                      />
                    )}

                    {/* Campaigns (#2FE6A7) */}
                    {donutSegments.campLen > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        fill="transparent"
                        stroke="#2FE6A7"
                        strokeWidth="14"
                        strokeDasharray={`${donutSegments.campLen} ${donutSegments.circumference}`}
                        strokeDashoffset={donutSegments.campOffset}
                        strokeLinecap="round"
                      />
                    )}

                    {/* Podcast bookings (#FED757) */}
                    {donutSegments.podLen > 0 && (
                      <circle
                        cx="50"
                        cy="50"
                        r="38"
                        fill="transparent"
                        stroke="#FED757"
                        strokeWidth="14"
                        strokeDasharray={`${donutSegments.podLen} ${donutSegments.circumference}`}
                        strokeDashoffset={donutSegments.podOffset}
                        strokeLinecap="round"
                      />
                    )}
                  </>
                )}
              </svg>

              {/* Center Live Completion Rate */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                <span className="text-[28px] font-bold text-[#06152B] leading-none tabular-nums">
                  {loading && !stats ? '—' : `${breakdown.completed_rate}%`}
                </span>
                <span className="text-[13px] font-medium text-[#06152B] mt-1">
                  Success Rate
                </span>
                <span className="text-[11px] text-[#788B9A] mt-0.5">
                  {breakdown.total_transactions} txns
                </span>
              </div>
            </div>
          </div>

          {/* Live Legend with Counts */}
          <div className="flex items-center justify-center gap-4 text-xs font-medium text-[#788B9A] pt-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] bg-[#3A36DB]" />
              <span>Ad booking ({breakdown.ad_bookings})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] bg-[#2FE6A7]" />
              <span>Campaigns ({breakdown.campaigns})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-[4px] bg-[#FED757]" />
              <span>Podcast ({breakdown.podcast_bookings})</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── BOTTOM ROW: RECENT USER REGISTRATION & RECENT BOOKINGS ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Live Recent User Registration Table */}
        <div className="lg:col-span-7 xl:col-span-8 bg-white rounded-[10px] p-6 border border-slate-100/80 shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-medium text-[#06152B]">Recent User Registration</h2>
            <Link
              href="/admin/users"
              className="text-xs font-semibold text-[#D4AF37] hover:underline"
            >
              View all →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[12px] font-normal text-[#06152B] border-b border-slate-100">
                  <th className="pb-3 font-medium">Name</th>
                  <th className="pb-3 font-medium">Email</th>
                  <th className="pb-3 font-medium">Role</th>
                  <th className="pb-3 font-medium">Credit</th>
                  <th className="pb-3 font-medium text-right">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-transparent">
                {recentUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-[#788B9A]">
                      {loading ? 'Loading recent users...' : 'No registered users yet.'}
                    </td>
                  </tr>
                ) : (
                  recentUsers.slice(0, 5).map((u: any, idx: number) => (
                    <tr
                      key={u.id}
                      onClick={() => router.push(`/admin/users/${u.id}`)}
                      className={`text-[12.5px] transition-colors cursor-pointer hover:bg-[#FED757]/10 ${
                        idx % 2 === 1 ? 'bg-[#F1F4FA] rounded-md' : 'bg-transparent'
                      }`}
                    >
                      <td className="py-3 px-2 font-medium text-[#06152B] whitespace-nowrap rounded-l-md">
                        {u.name || 'Unnamed User'}
                      </td>
                      <td className="py-3 px-2 font-normal text-[#788B9A] whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="py-3 px-2 font-normal text-[#788B9A] capitalize whitespace-nowrap">
                        {u.role || 'advertiser'}
                      </td>
                      <td className="py-3 px-2 whitespace-nowrap">
                        <span className="inline-block px-3 py-1 bg-[#D4AF37] text-white text-[12px] font-medium rounded-lg text-center shadow-xs tabular-nums">
                          ₦{Number(u.credits || 0).toLocaleString()}
                        </span>
                      </td>
                      <td className="py-3 px-2 font-normal text-[#788B9A] text-right whitespace-nowrap rounded-r-md">
                        {u.created_at ? new Date(u.created_at).toLocaleDateString('en-GB') : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Live Recent Bookings List */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-[10px] p-6 border border-slate-100/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-medium text-[#06152B]">Recent Bookings</h2>
              <Link
                href="/admin/bookings"
                className="text-[#06152B] hover:opacity-75 transition-opacity p-1"
                aria-label="More options"
              >
                <MoreHorizontal size={19} />
              </Link>
            </div>

            {recentBookings.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#788B9A]">
                {loading ? 'Loading bookings...' : 'No bookings recorded yet.'}
              </p>
            ) : (
              <div className="space-y-4">
                {recentBookings.slice(0, 3).map((b: any, idx: number) => {
                  const typeLabel = b.booking_type === 'podcast' ? 'Podcast' : 'Screen Ad';
                  const refLabel =
                    b.campaign_name ||
                    b.screen_name ||
                    b.booking_number ||
                    String(b.id).slice(0, 8);
                  return (
                    <Link
                      key={b.id || idx}
                      href={`/admin/bookings/${b.id}`}
                      className={`block group ${idx > 0 ? 'pt-4 border-t border-[#2FE6A7]/15' : ''}`}
                    >
                      <div className="text-[15.5px] font-medium text-[#06152B] group-hover:text-[#D4AF37] transition-colors leading-tight truncate">
                        {typeLabel} &middot; {refLabel}
                      </div>
                      <div className="flex items-center gap-2.5 my-1.5">
                        <span className="text-[15.5px] font-semibold text-[#D4AF37] tabular-nums">
                          ₦{Number(b.total_cost || 0).toLocaleString()}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 text-[11.5px] font-semibold rounded-full leading-none ${getStatusBadgeClasses(
                            b.status
                          )}`}
                        >
                          {formatStatusLabel(b.status)}
                        </span>
                      </div>
                      <div className="text-[12px] text-[#788B9A] truncate">
                        {b.user_name || b.user_email || 'Client'}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href="/admin/bookings"
            className="mt-5 text-center text-xs font-semibold text-[#D4AF37] hover:underline block"
          >
            View all bookings →
          </Link>
        </div>
      </div>
    </div>
  );
}
