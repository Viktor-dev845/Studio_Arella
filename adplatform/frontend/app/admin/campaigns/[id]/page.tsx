'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Search,
  Layout,
  Star,
  Sun,
  RotateCcw,
  Bell,
  PanelRightClose,
  ChevronLeft,
  Play,
  Trash2,
} from 'lucide-react';

interface CampaignDetail {
  id: string;
  name: string;
  description?: string | null;
  user_name?: string | null;
  user_email?: string | null;
  budget?: number | string;
  spent?: number | string;
  impressions?: number | string | null;
  clicks?: number | string | null;
  status: string;
  start_date?: string | null;
  end_date?: string | null;
  created_at?: string;
}

interface CampaignMaterial {
  id: string;
  title: string;
  description?: string | null;
  media_url?: string | null;
  file_url?: string | null;
  file_type?: string | null;
  media_type?: string | null;
  duration_seconds?: number | null;
  status?: string | null;
  created_at?: string;
  isSample?: boolean;
}

function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:')
  ) {
    return url;
  }
  const base = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/api\/?$/, '');
  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return base ? `${base}${cleanPath}` : cleanPath;
}

function isVideoMaterial(m?: CampaignMaterial | null): boolean {
  if (!m) return false;
  const type = (m.file_type || m.media_type || '').toLowerCase();
  if (type === 'video') return true;
  const url = (m.file_url || m.media_url || '').toLowerCase();
  return /\.(mp4|mov|webm|m4v)(\?.*)?$/.test(url);
}

// Crisp editorial fallback materials shown only when a campaign has 0 uploaded creatives yet
const SAMPLE_MATERIALS: CampaignMaterial[] = [
  {
    id: 'sample-1',
    title: 'Banner graphics',
    media_type: 'image',
    isSample: true,
    file_url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#3A3A3D"/><stop offset="50%" stop-color="#58595E"/><stop offset="100%" stop-color="#27272A"/></linearGradient><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1"/></pattern></defs><rect width="800" height="450" fill="url(#g1)"/><rect width="800" height="450" fill="url(#grid)"/><rect x="120" y="295" width="560" height="75" rx="6" fill="#18181B" opacity="0.65"/><circle cx="400" cy="185" r="78" fill="#18181B" opacity="0.55"/><rect x="332" y="165" width="136" height="140" rx="22" fill="#111113" opacity="0.85"/><text x="400" y="340" font-family="sans-serif" font-size="18" letter-spacing="4" fill="#E4E4E7" opacity="0.65" text-anchor="middle">STUDIO ARELLA CAMPAIGN</text></svg>`),
  },
  {
    id: 'sample-2',
    title: 'Banner graphics',
    media_type: 'image',
    isSample: true,
    file_url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#DDD5C7"/><rect width="165" height="600" fill="#D5AF28"/><circle cx="385" cy="270" r="135" fill="#2A2B2E" opacity="0.9"/><circle cx="385" cy="240" r="46" fill="#EFE8DC"/><path d="M295 450 Q385 330 475 450 Z" fill="#1D1F22"/><rect x="355" y="330" width="60" height="12" rx="4" fill="#FED757"/></svg>`),
  },
  {
    id: 'sample-3',
    title: 'Banner graphics',
    media_type: 'image',
    isSample: true,
    file_url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><defs><linearGradient id="g3" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#D4D8DD"/><stop offset="100%" stop-color="#8B929B"/></linearGradient></defs><rect width="600" height="600" fill="url(#g3)"/><polygon points="340,60 600,190 600,600 180,600" fill="#D92626" opacity="0.88"/><circle cx="240" cy="245" r="115" fill="#1E2024" opacity="0.78"/><text x="410" y="470" font-family="sans-serif" font-size="44" font-weight="800" fill="#111113" text-anchor="middle" transform="rotate(-14 410 470)">SPOTLIGHT</text></svg>`),
  },
  {
    id: 'sample-4',
    title: 'Banner graphics',
    media_type: 'image',
    isSample: true,
    file_url:
      'data:image/svg+xml;utf8,' +
      encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#0B6BA8"/><rect x="46" y="46" width="508" height="420" rx="10" fill="#F8F3DF"/><circle cx="300" cy="230" r="110" fill="#9BC9E8" opacity="0.7"/><path d="M120 390 Q300 265 480 390 Z" fill="#4D8A4F" opacity="0.85"/><rect x="46" y="388" width="508" height="166" fill="#FFFFFF" opacity="0.85"/><text x="300" y="458" font-family="sans-serif" font-size="38" font-weight="800" letter-spacing="4" fill="#C9A86A" text-anchor="middle">DELUXE</text><text x="300" y="510" font-family="sans-serif" font-size="34" font-weight="700" letter-spacing="5" fill="#C9A86A" text-anchor="middle">EDITION</text></svg>`),
  },
];

function formatNumber(val?: number | string | null): string {
  const n = Number(val || 0);
  return isNaN(n) ? '0' : n.toLocaleString('en-US');
}

function renderStatusBadge(status?: string | null) {
  const s = (status || 'active').toLowerCase().trim();

  if (s === 'active') {
    return (
      <span className="inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-[#C8FFE0] text-[#059669] text-[12px] font-medium leading-4">
        Active
      </span>
    );
  }
  if (s === 'ended' || s === 'completed') {
    return (
      <span className="inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-[rgba(243,184,164,0.28)] text-[#E34D4D] text-[12px] font-medium leading-4">
        Ended
      </span>
    );
  }
  if (s === 'cancelled' || s === 'canceled') {
    return (
      <span className="inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-[#FEF9E7] text-[#D4AF37] text-[12px] font-medium leading-4">
        Cancelled
      </span>
    );
  }
  if (s === 'paused') {
    return (
      <span className="inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-[#FEF9E7] text-[#B8921F] text-[12px] font-medium leading-4">
        Paused
      </span>
    );
  }

  return (
    <span className="inline-flex items-center justify-center px-3.5 py-1 rounded-full bg-[#FEF9E7] text-[#D4AF37] text-[12px] font-medium leading-4">
      Pending
    </span>
  );
}

function isPendingCampaign(status?: string | null): boolean {
  const s = (status || '').toLowerCase().trim();
  return s === 'pending' || s === 'draft';
}

function isEndedCampaign(status?: string | null): boolean {
  const s = (status || '').toLowerCase().trim();
  return s === 'ended' || s === 'completed' || s === 'cancelled' || s === 'canceled';
}

export default function AdminCampaignDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const campaignId = String(params?.id || '');

  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [materials, setMaterials] = useState<CampaignMaterial[]>([]);
  const [selectedMaterialIndex, setSelectedMaterialIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [startingCampaign, setStartingCampaign] = useState(false);
  const [removeModalOpen, setRemoveModalOpen] = useState(false);
  const [removingCampaign, setRemovingCampaign] = useState(false);

  const handleStartCampaign = async () => {
    if (!campaign || startingCampaign) return;
    setStartingCampaign(true);
    try {
      await api.put(`/campaigns/${campaign.id}`, { status: 'active' });
      setCampaign((prev) => (prev ? { ...prev, status: 'active' } : prev));
      toast('Campaign started and is now active', 'success');
    } catch (err: any) {
      toast(
        err?.response?.data?.message || 'Failed to start campaign',
        'error'
      );
    } finally {
      setStartingCampaign(false);
    }
  };

  const handleRemoveCampaign = async () => {
    if (!campaign || removingCampaign) return;
    setRemovingCampaign(true);
    try {
      await api.delete(`/campaigns/${campaign.id}`);
      toast('Campaign removed successfully', 'success');
      setRemoveModalOpen(false);
      router.push('/admin/campaigns');
    } catch (err: any) {
      toast(
        err?.response?.data?.message || 'Failed to remove campaign',
        'error'
      );
    } finally {
      setRemovingCampaign(false);
    }
  };

  const fetchCampaignDetails = useCallback(() => {
    if (!campaignId) return;
    setLoading(true);
    setNotFound(false);

    api
      .get(`/admin/campaigns/${campaignId}`)
      .then((res) => {
        setCampaign(res.data?.campaign || null);
        setMaterials(
          Array.isArray(res.data?.materials) ? res.data.materials : []
        );
        setSelectedMaterialIndex(0);
      })
      .catch((err) => {
        if (err?.response?.status === 404) {
          setNotFound(true);
        }
        setCampaign(null);
        setMaterials([]);
      })
      .finally(() => setLoading(false));
  }, [campaignId]);

  useEffect(() => {
    fetchCampaignDetails();
  }, [fetchCampaignDetails]);

  const displayedMaterials = useMemo(() => {
    const base = materials.length > 0 ? materials : SAMPLE_MATERIALS;
    const q = headerSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((m) => (m.title || '').toLowerCase().includes(q));
  }, [materials, headerSearch]);

  const activeMaterial =
    displayedMaterials[selectedMaterialIndex] ||
    displayedMaterials[0] ||
    SAMPLE_MATERIALS[0];

  const heroMediaSrc = resolveMediaUrl(
    activeMaterial?.file_url || activeMaterial?.media_url
  );
  const heroIsVideo = isVideoMaterial(activeMaterial);

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto text-[#06152B] font-sans pb-10">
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
          <Link
            href="/admin/campaigns"
            className="text-[#000000]/40 hover:text-[#06152B] transition-colors"
          >
            All Campaigns
          </Link>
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
              value={headerSearch}
              onChange={(e) => {
                setHeaderSearch(e.target.value);
                setSelectedMaterialIndex(0);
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
              title="Refresh Campaign"
              onClick={fetchCampaignDetails}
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

      {/* ── BACK NAVIGATION ROW ("< Back   Campaign") ── */}
      <div className="flex items-center gap-8 pt-1 px-1">
        <button
          type="button"
          onClick={() => router.push('/admin/campaigns')}
          className="inline-flex items-center gap-1.5 text-[14px] font-normal text-[#16151C] hover:text-[#D4AF37] transition-colors cursor-pointer"
        >
          <ChevronLeft size={16} className="stroke-[1.8]" />
          <span>Back</span>
        </button>
        <h1 className="text-[15px] font-bold text-[#06152B] tracking-tight">
          Campaign
        </h1>
      </div>

      {loading ? (
        <div className="space-y-8 animate-pulse">
          <div className="bg-white rounded-[24px] p-8 sm:p-12 shadow-[0_2px_16px_rgba(6,21,43,0.03)]">
            <div className="w-full h-[300px] sm:h-[400px] rounded-[16px] bg-slate-200" />
            <div className="mt-8 flex flex-col items-center gap-3">
              <div className="h-7 w-64 bg-slate-200 rounded" />
              <div className="h-4 w-36 bg-slate-100 rounded" />
              <div className="h-6 w-20 bg-slate-100 rounded-full mt-1" />
            </div>
          </div>
          <div className="space-y-4 max-w-[752px]">
            <div className="h-4 w-36 bg-slate-200 rounded" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="space-y-2.5">
                  <div className="aspect-square rounded-[12px] bg-slate-200" />
                  <div className="h-3.5 w-24 bg-slate-200 rounded" />
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : notFound || !campaign ? (
        <div className="bg-white rounded-[24px] p-14 text-center shadow-[0_2px_16px_rgba(6,21,43,0.03)]">
          <h2 className="text-lg font-semibold text-[#06152B] mb-2">
            Campaign not found
          </h2>
          <p className="text-sm text-[#788B9A] mb-6">
            This campaign may have been removed or the link is no longer valid.
          </p>
          <Link
            href="/admin/campaigns"
            className="inline-flex items-center justify-center px-6 py-2.5 rounded-[8px] bg-[#FED757] hover:bg-[#fecb2e] text-sm font-medium text-[#000000] transition-colors"
          >
            Return to All Campaigns
          </Link>
        </div>
      ) : (
        <>
          {/* ── MAIN HERO CAMPAIGN SHOWCASE CARD (Exact Figma Spec) ── */}
          <div className="bg-white rounded-[24px] px-6 sm:px-11 py-8 sm:py-10 shadow-[0_2px_16px_rgba(6,21,43,0.03)]">
            {/* Hero Media Banner */}
            <div className="relative w-full h-[260px] sm:h-[360px] lg:h-[420px] rounded-[16px] overflow-hidden bg-[#18181B]">
              {heroIsVideo ? (
                <video
                  key={heroMediaSrc}
                  src={heroMediaSrc}
                  controls
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={heroMediaSrc}
                  alt={activeMaterial?.title || campaign.name}
                  className="w-full h-full object-cover"
                />
              )}

              {heroIsVideo && (
                <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/65 backdrop-blur-sm text-white text-[11px] font-semibold tracking-wider uppercase pointer-events-none">
                  <Play size={11} className="fill-white" />
                  Video
                </span>
              )}
            </div>

            {/* Centered Campaign Title, Impressions, Status Pill & Pending CTA */}
            <div className="flex flex-col items-center text-center mt-8 pb-2">
              <h2 className="text-[22px] sm:text-[26px] font-bold leading-snug text-[#06152B]">
                {campaign.name}
              </h2>
              <p className="text-[15px] sm:text-[16px] font-normal text-[#A2A1A8] mt-2">
                {isPendingCampaign(campaign.status)
                  ? 'Impressions: Nil'
                  : `${formatNumber(campaign.impressions)} impressions`}
              </p>
              <div className="mt-4">{renderStatusBadge(campaign.status)}</div>

              {isPendingCampaign(campaign.status) && (
                <button
                  type="button"
                  disabled={startingCampaign}
                  onClick={handleStartCampaign}
                  className="mt-6 min-w-[144px] h-[42px] px-6 rounded-[6px] bg-[#D4AF37] hover:bg-[#c5a02c] text-[13.5px] font-medium text-[#16151C] inline-flex items-center justify-center transition-all cursor-pointer active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {startingCampaign ? 'Starting...' : 'Start Campaign'}
                </button>
              )}

              {isEndedCampaign(campaign.status) && (
                <button
                  type="button"
                  disabled={removingCampaign}
                  onClick={() => setRemoveModalOpen(true)}
                  className="mt-6 min-w-[144px] h-[42px] px-6 rounded-[6px] bg-[#D4AF37] hover:bg-[#c5a02c] text-[13.5px] font-medium text-[#16151C] inline-flex items-center justify-center transition-all cursor-pointer active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {removingCampaign ? 'Removing...' : 'Remove Campaign'}
                </button>
              )}
            </div>
          </div>

          {/* ── CAMPAIGN MATERIALS SECTION (Figma: 752px × 206px 4-up square thumbnails) ── */}
          <div className="pt-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <h3 className="text-[13.5px] font-semibold text-[#06152B]">
                Campaign materials
              </h3>
              {materials.length === 0 && (
                <span className="text-[11px] font-normal text-[#788B9A] bg-white/80 border border-slate-200/80 px-2.5 py-0.5 rounded-full">
                  Sample preview (no creatives uploaded yet)
                </span>
              )}
            </div>

            {displayedMaterials.length === 0 ? (
              <p className="text-sm text-[#788B9A]">
                No materials match &ldquo;{headerSearch}&rdquo;.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 max-w-[752px]">
                {displayedMaterials.map((item, idx) => {
                  const thumbSrc = resolveMediaUrl(item.file_url || item.media_url);
                  const isVid = isVideoMaterial(item);
                  const isSelected = idx === selectedMaterialIndex;

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedMaterialIndex(idx)}
                      className="group text-left focus:outline-none cursor-pointer"
                    >
                      <div
                        className={`relative aspect-square w-full rounded-[12px] overflow-hidden bg-slate-200 transition-all duration-200 ${
                          isSelected
                            ? 'ring-2 ring-[#D4AF37] ring-offset-2 ring-offset-[#F1F4FA] shadow-md'
                            : 'hover:opacity-95 hover:shadow-sm'
                        }`}
                      >
                        {isVid ? (
                          <>
                            <video
                              src={thumbSrc}
                              muted
                              playsInline
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                              <span className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shadow">
                                <Play
                                  size={16}
                                  className="text-[#06152B] fill-[#06152B] ml-0.5"
                                />
                              </span>
                            </div>
                          </>
                        ) : (
                          <img
                            src={thumbSrc}
                            alt={item.title || 'Banner graphics'}
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        )}
                      </div>
                      <p className="mt-2.5 text-[13.5px] font-normal text-[#06152B] truncate">
                        {item.title || 'Banner graphics'}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* ── REMOVE CAMPAIGN CONFIRMATION MODAL ── */}
      {removeModalOpen && campaign && (
        <div
          onClick={() => !removingCampaign && setRemoveModalOpen(false)}
          className="fixed inset-0 bg-black/20 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[400px] bg-white rounded-[24px] p-6 shadow-2xl text-center animate-in fade-in zoom-in-95 font-sans"
          >
            <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-4">
              <Trash2 size={22} className="text-red-500" />
            </div>
            <h3 className="text-[18px] font-semibold text-[#101828] mb-1.5">
              Remove Campaign?
            </h3>
            <p className="text-xs text-[#788B9A] leading-relaxed mb-6">
              &ldquo;{campaign.name}&rdquo; will be permanently removed from Studio Arella.
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={removingCampaign}
                onClick={() => setRemoveModalOpen(false)}
                className="flex-1 h-[44px] rounded-[10px] border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-[#16151C] cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={removingCampaign}
                onClick={handleRemoveCampaign}
                className="flex-1 h-[44px] rounded-[6px] bg-[#D4AF37] hover:bg-[#c5a02c] text-sm font-medium text-[#16151C] cursor-pointer transition-colors disabled:opacity-60"
              >
                {removingCampaign ? 'Removing...' : 'Remove Campaign'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
