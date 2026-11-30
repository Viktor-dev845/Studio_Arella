'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import { useToast } from '@/components/ui/ToastProvider';
import {
  Search,
  SlidersHorizontal,
  Link2,
  Download,
  MoreVertical,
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
  FileText,
  Send,
  ExternalLink,
  Phone,
  Mail,
  Briefcase,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface CreativeRequestRecord {
  id: string;
  business_name: string;
  user_name?: string;
  user_email?: string;
  contact_phone?: string;
  ad_type: string;
  service_request?: string;
  description?: string;
  target_audience?: string;
  preferred_dates?: string;
  budget_range?: string;
  reference_links?: string | null;
  admin_notes?: string | null;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled' | string;
  created_at: string;
  files_count?: number;
  isMock?: boolean;
}

const DEFAULT_FIGMA_REQUESTS: CreativeRequestRecord[] = [
  {
    id: 'cr-mock-1',
    service_request: 'Ad banner design',
    ad_type: 'Ad banner design',
    business_name: 'Bemsoft group',
    user_name: 'Bemsoft group',
    user_email: 'hello@bemsoftgroup.com',
    contact_phone: '+234 908 765 3489',
    description:
      'We need a 5ft by 6ft banner design for our product advert placement on Bemsoft junction. Key details are brand gold typography, high-contrast layout, and clear call to action.',
    target_audience: 'Young professionals & urban commuters',
    budget_range: '₦150,000 - ₦250,000',
    reference_links: 'https://studioarella.com',
    status: 'completed',
    created_at: '2026-10-23T10:00:00Z',
    files_count: 2,
    isMock: true,
  },
  {
    id: 'cr-mock-2',
    service_request: 'Ad banner design',
    ad_type: 'Ad banner design',
    business_name: 'Bemsoft group',
    user_name: 'Bemsoft group',
    user_email: 'hello@bemsoftgroup.com',
    contact_phone: '+234 908 765 3489',
    description:
      'Animated 15-second promotional banner spotlighting Bemsoft enterprise ERP suite for downtown roadside screens.',
    target_audience: 'SME owners and corporate executives',
    budget_range: '₦200,000',
    reference_links: 'https://studioarella.com',
    status: 'pending',
    created_at: '2026-10-23T10:00:00Z',
    files_count: 2,
    isMock: true,
  },
  {
    id: 'cr-mock-3',
    service_request: 'Ad banner design',
    ad_type: 'Ad banner design',
    business_name: 'Bemsoft group',
    user_name: 'Bemsoft group',
    user_email: 'hello@bemsoftgroup.com',
    contact_phone: '+234 908 765 3489',
    description:
      'Holiday sale campaign banner with bold typography legible from 50 meters on prime LED screens.',
    target_audience: 'General retail shoppers',
    budget_range: '₦120,000',
    reference_links: 'https://studioarella.com',
    status: 'in_progress',
    created_at: '2026-10-23T10:00:00Z',
    files_count: 2,
    isMock: true,
  },
  {
    id: 'cr-mock-4',
    service_request: 'Ad banner design',
    ad_type: 'Ad banner design',
    business_name: 'Bemsoft group',
    user_name: 'Bemsoft group',
    user_email: 'hello@bemsoftgroup.com',
    contact_phone: '+234 908 765 3489',
    description:
      'Minimal corporate brand awareness billboard creative (no reference files uploaded).',
    target_audience: 'Enterprise clients',
    budget_range: '₦100,000',
    reference_links: null,
    status: 'completed',
    created_at: '2026-10-23T10:00:00Z',
    files_count: 0,
    isMock: true,
  },
  {
    id: 'cr-mock-5',
    service_request: 'Ad banner design',
    ad_type: 'Ad banner design',
    business_name: 'Bemsoft group',
    user_name: 'Bemsoft group',
    user_email: 'hello@bemsoftgroup.com',
    contact_phone: '+234 908 765 3489',
    description:
      'Event launch announcement creative with QR scan call-to-action for Umuahia screen network.',
    target_audience: 'Tech & creative community',
    budget_range: '₦180,000',
    reference_links: 'https://studioarella.com',
    status: 'completed',
    created_at: '2026-10-23T10:00:00Z',
    files_count: 2,
    isMock: true,
  },
  {
    id: 'cr-mock-6',
    service_request: 'Ad banner design',
    ad_type: 'Ad banner design',
    business_name: 'Bemsoft group',
    user_name: 'Bemsoft group',
    user_email: 'hello@bemsoftgroup.com',
    contact_phone: '+234 908 765 3489',
    description:
      'New branch opening creative package in landscape 16:9 and portrait formats.',
    target_audience: 'Local residents',
    budget_range: '₦150,000',
    reference_links: 'https://studioarella.com',
    status: 'pending',
    created_at: '2026-10-23T10:00:00Z',
    files_count: 2,
    isMock: true,
  },
  {
    id: 'cr-mock-7',
    service_request: 'Ad banner design',
    ad_type: 'Ad banner design',
    business_name: 'Bemsoft group',
    user_name: 'Bemsoft group',
    user_email: 'hello@bemsoftgroup.com',
    contact_phone: '+234 908 765 3489',
    description:
      'Seasonal brand spotlight design with custom Studio Arella motion accents.',
    target_audience: 'All demographics',
    budget_range: '₦175,000',
    reference_links: 'https://studioarella.com',
    status: 'pending',
    created_at: '2026-10-23T10:00:00Z',
    files_count: 2,
    isMock: true,
  },
];

function formatOrdinalDate(dateStr?: string) {
  if (!dateStr) return '23rd October, 2026';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '23rd October, 2026';
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11
      ? 'st'
      : day % 10 === 2 && day !== 12
      ? 'nd'
      : day % 10 === 3 && day !== 13
      ? 'rd'
      : 'th';
  const month = d.toLocaleString('en-US', { month: 'long' });
  return `${day}${suffix} ${month}, ${d.getFullYear()}`;
}

function formatServiceLabel(req: CreativeRequestRecord) {
  if (req.service_request) return req.service_request;
  const t = (req.ad_type || '').toLowerCase();
  if (t === 'image') return 'Ad banner design';
  if (t === 'video') return 'Video ad production';
  if (t === 'animated') return 'Motion graphic ad';
  return req.ad_type ? req.ad_type.charAt(0).toUpperCase() + req.ad_type.slice(1) : 'Ad banner design';
}

function getBriefFilesCount(req: CreativeRequestRecord) {
  if (typeof req.files_count === 'number') return req.files_count;
  if (!req.reference_links) return 0;
  return req.reference_links
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean).length;
}

const FILTER_STATUS_OPTIONS = [
  { key: 'completed', label: 'Completed' },
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'all', label: 'All creatives' },
];

export default function AdminCreativeRequestsPage() {
  const { toast } = useToast();
  const [requests, setRequests] = useState<CreativeRequestRecord[]>([]);
  const [usingMockData, setUsingMockData] = useState(false);
  const [loading, setLoading] = useState(true);

  // Search inputs (input draft + applied search so clicking Search or typing both work smoothly)
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Filter popup modal state (matching Figma Filter Popup family)
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState('');
  const [activeStatusFilters, setActiveStatusFilters] = useState<string[]>([]);
  const [draftStatusFilters, setDraftStatusFilters] = useState<string[]>(['completed']);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 7;

  // Row 3-dot action dropdown
  const [openActionId, setOpenActionId] = useState<string | null>(null);

  // View brief modal
  const [selectedRequest, setSelectedRequest] = useState<CreativeRequestRecord | null>(null);
  const [briefImageIndex, setBriefImageIndex] = useState(0);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Extract real attached image URLs from reference_links or fall back to crisp visual showcase samples
  const briefGalleryImages = useMemo(() => {
    const fallbackGallery = [
      {
        title: 'Modern Capsule Exterior',
        url:
          'data:image/svg+xml;utf8,' +
          encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#87C5F5"/><stop offset="100%" stop-color="#E5F3FD"/></linearGradient></defs><rect width="300" height="300" fill="url(#sky)"/><rect y="205" width="300" height="95" fill="#4A7C32"/><polygon points="85,300 185,205 265,205 225,300" fill="#DDE2E8"/><rect x="45" y="108" width="165" height="108" rx="14" fill="#1F242A"/><rect x="82" y="124" width="108" height="78" rx="6" fill="#C48B4E"/><rect x="92" y="132" width="42" height="62" rx="3" fill="#2A333D"/><rect x="142" y="132" width="40" height="62" rx="3" fill="#3B4856"/><circle cx="265" cy="110" r="55" fill="#3A6B27" opacity="0.9"/><circle cx="35" cy="95" r="48" fill="#4B8335" opacity="0.85"/></svg>`),
      },
      {
        title: 'Executive Lounge Display',
        url:
          'data:image/svg+xml;utf8,' +
          encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><defs><linearGradient id="wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#4A3B31"/><stop offset="100%" stop-color="#9A816B"/></linearGradient></defs><rect width="300" height="300" fill="url(#wall)"/><rect x="0" y="0" width="300" height="58" fill="#E6DAC8"/><rect x="24" y="80" width="170" height="105" rx="6" fill="#1B1918"/><rect x="30" y="86" width="158" height="93" rx="3" fill="#2D2825"/><rect x="15" y="196" width="195" height="22" rx="4" fill="#C9B79E"/><polygon points="75,245 235,232 270,275 100,290" fill="#1E1A17"/><circle cx="245" cy="160" r="34" fill="#D5C4AE"/></svg>`),
      },
      {
        title: 'Luxury Living Showcase',
        url:
          'data:image/svg+xml;utf8,' +
          encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#EAE2D7"/><rect x="155" y="25" width="120" height="175" fill="#D7E6F2" stroke="#5A4B3F" stroke-width="5"/><line x1="215" y1="25" x2="215" y2="200" stroke="#5A4B3F" stroke-width="4"/><line x1="155" y1="112" x2="275" y2="112" stroke="#5A4B3F" stroke-width="4"/><circle cx="150" cy="45" r="34" fill="#F5DE9E" opacity="0.65"/><rect x="20" y="180" width="135" height="65" rx="22" fill="#D4C2AE"/><rect x="185" y="185" width="75" height="65" rx="18" fill="#8C2621"/><ellipse cx="145" cy="255" rx="70" ry="22" fill="#D4AF37" opacity="0.85"/></svg>`),
      },
      {
        title: 'Billboard Brand Mockup',
        url:
          'data:image/svg+xml;utf8,' +
          encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#0D1526"/><rect x="30" y="55" width="240" height="150" rx="10" fill="#17233B" stroke="#D4AF37" stroke-width="4"/><text x="150" y="138" font-family="sans-serif" font-size="22" font-weight="bold" fill="#FED757" text-anchor="middle">STUDIO ARELLA</text><rect x="138" y="205" width="24" height="75" fill="#475569"/></svg>`),
      },
    ];

    if (!selectedRequest) return fallbackGallery;

    const extractedUrls = (selectedRequest.reference_links || '')
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(s));

    if (extractedUrls.length > 0) {
      return extractedUrls.map((url, idx) => ({
        title: `Attachment ${idx + 1}`,
        url,
      }));
    }

    return fallbackGallery;
  }, [selectedRequest]);

  useEffect(() => {
    setBriefImageIndex(0);
  }, [selectedRequest]);

  // Inbox invoice modal (Figma Frame 2121459601 — live editable invoice sheet)
  interface InvoiceLineItem {
    id: string;
    description: string;
    qty: number;
    amount: number;
  }

  const [invoiceTarget, setInvoiceTarget] = useState<CreativeRequestRecord | null>(null);
  const [invoiceNumber, setInvoiceNumber] = useState('202501');
  const [invoiceIssuedOn, setInvoiceIssuedOn] = useState('August 5, 2025.');
  const [invoicePaymentDue, setInvoicePaymentDue] = useState('August 12, 2025.');
  const [invoiceCurrency, setInvoiceCurrency] = useState<'USD' | 'NGN'>('USD');
  const [invoiceLineItems, setInvoiceLineItems] = useState<InvoiceLineItem[]>([
    { id: 'li-1', description: 'Line Item 1', qty: 1, amount: 4000 },
  ]);
  const [sendingInvoice, setSendingInvoice] = useState(false);
  const [invoiceSentOpen, setInvoiceSentOpen] = useState(false);

  const openInvoiceModal = (reqItem: CreativeRequestRecord) => {
    const today = new Date();
    const due = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    const fmt = (d: Date) =>
      `${d.toLocaleString('en-US', { month: 'long' })} ${d.getDate()}, ${d.getFullYear()}.`;

    setInvoiceTarget(reqItem);
    setInvoiceNumber(reqItem.isMock ? '202501' : `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}`);
    setInvoiceIssuedOn(reqItem.isMock ? 'August 5, 2025.' : fmt(today));
    setInvoicePaymentDue(reqItem.isMock ? 'August 12, 2025.' : fmt(due));
    setInvoiceCurrency(reqItem.isMock ? 'USD' : 'NGN');
    setInvoiceLineItems([
      {
        id: 'li-1',
        description: reqItem.isMock ? 'Line Item 1' : formatServiceLabel(reqItem),
        qty: 1,
        amount: reqItem.isMock ? 4000 : 150000,
      },
    ]);
    setOpenActionId(null);
  };

  const invoiceSubtotal = useMemo(
    () =>
      invoiceLineItems.reduce(
        (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.amount) || 0),
        0
      ),
    [invoiceLineItems]
  );

  const updateLineItem = (
    id: string,
    field: 'description' | 'qty' | 'amount',
    value: string
  ) => {
    setInvoiceLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (field === 'description') return { ...item, description: value };
        const num = parseFloat(value);
        return { ...item, [field]: isNaN(num) ? 0 : Math.max(0, num) };
      })
    );
  };

  const addLineItem = () => {
    setInvoiceLineItems((prev) => [
      ...prev,
      {
        id: `li-${Date.now()}`,
        description: `Line Item ${prev.length + 1}`,
        qty: 1,
        amount: 0,
      },
    ]);
  };

  const formatMoney = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fetchRequests = () => {
    setLoading(true);
    api
      .get('/creative-requests/all')
      .then((r) => {
        const liveData: CreativeRequestRecord[] = Array.isArray(r.data) ? r.data : [];
        if (liveData.length > 0) {
          setRequests(liveData);
          setUsingMockData(false);
        } else {
          setRequests(DEFAULT_FIGMA_REQUESTS);
          setUsingMockData(true);
        }
      })
      .catch(() => {
        setRequests(DEFAULT_FIGMA_REQUESTS);
        setUsingMockData(true);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedSearch(searchInput);
    setCurrentPage(1);
  };

  const openFilterModal = () => {
    setDraftStatusFilters(activeStatusFilters.length > 0 ? [...activeStatusFilters] : ['completed']);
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

  const updateStatus = async (reqItem: CreativeRequestRecord, newStatus: string) => {
    setUpdatingStatus(true);
    if (reqItem.isMock || usingMockData) {
      setRequests((prev) =>
        prev.map((r) => (r.id === reqItem.id ? { ...r, status: newStatus } : r))
      );
      if (selectedRequest?.id === reqItem.id) {
        setSelectedRequest({ ...selectedRequest, status: newStatus });
      }
      toast(`Status updated to ${newStatus.replace('_', ' ')}`, 'success');
      setUpdatingStatus(false);
      return;
    }

    try {
      await api.put(`/creative-requests/${reqItem.id}/status`, {
        status: newStatus,
        admin_notes: reqItem.admin_notes || '',
      });
      setRequests((prev) =>
        prev.map((r) => (r.id === reqItem.id ? { ...r, status: newStatus } : r))
      );
      if (selectedRequest?.id === reqItem.id) {
        setSelectedRequest({ ...selectedRequest, status: newStatus });
      }
      toast(`Status updated to ${newStatus.replace('_', ' ')}`, 'success');
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to update status', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleSendInvoice = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!invoiceTarget) return;
    if (invoiceSubtotal <= 0) {
      toast('Please enter a valid invoice amount greater than 0', 'error');
      return;
    }

    const itemsSummary = invoiceLineItems
      .map((li) => `${li.description} (x${li.qty}: ${formatMoney(li.qty * li.amount)} ${invoiceCurrency})`)
      .join('; ');

    setSendingInvoice(true);
    if (invoiceTarget.isMock || usingMockData) {
      const nextStatus = invoiceTarget.status === 'pending' ? 'in_progress' : invoiceTarget.status;
      setRequests((prev) =>
        prev.map((r) => (r.id === invoiceTarget.id ? { ...r, status: nextStatus } : r))
      );
      setInvoiceTarget(null);
      setInvoiceSentOpen(true);
      setSendingInvoice(false);
      return;
    }

    try {
      await api.post(`/creative-requests/${invoiceTarget.id}/invoice`, {
        amount: invoiceSubtotal,
        due_date: invoicePaymentDue,
        note: `Invoice #${invoiceNumber} (${invoiceCurrency}) — ${itemsSummary}`,
      });
      setInvoiceTarget(null);
      setInvoiceSentOpen(true);
      fetchRequests();
    } catch (err: any) {
      toast(err?.response?.data?.message || 'Failed to send invoice', 'error');
    } finally {
      setSendingInvoice(false);
    }
  };

  const handleDownloadBrief = (reqItem: CreativeRequestRecord) => {
    const filesCount = getBriefFilesCount(reqItem);
    if (filesCount === 0) return;

    const lines = [
      `STUDIO ARELLA — CREATIVE BRIEF`,
      `==============================`,
      `Service Request: ${formatServiceLabel(reqItem)}`,
      `Client: ${reqItem.business_name || reqItem.user_name || 'Client'}`,
      `Email: ${reqItem.user_email || 'N/A'}`,
      `Phone: ${reqItem.contact_phone || 'N/A'}`,
      `Date: ${formatOrdinalDate(reqItem.created_at)}`,
      `Status: ${reqItem.status.toUpperCase()}`,
      `Budget Range: ${reqItem.budget_range || 'Not specified'}`,
      `Target Audience: ${reqItem.target_audience || 'Not specified'}`,
      ``,
      `Brief Description:`,
      reqItem.description || 'No description provided.',
      ``,
      `Reference Links / Files (${filesCount}):`,
      reqItem.reference_links || 'None',
    ].join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `creative_brief_${(reqItem.business_name || 'client').toLowerCase().replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast('Creative brief downloaded', 'success');
  };

  // Live filtered requests
  const filteredRequests = useMemo(() => {
    const q = (appliedSearch || searchInput).trim().toLowerCase();
    return requests.filter((r) => {
      const serviceLabel = formatServiceLabel(r).toLowerCase();
      const matchesSearch =
        !q ||
        serviceLabel.includes(q) ||
        (r.business_name || '').toLowerCase().includes(q) ||
        (r.user_name || '').toLowerCase().includes(q) ||
        (r.user_email || '').toLowerCase().includes(q) ||
        (r.ad_type || '').toLowerCase().includes(q);

      const matchesStatus =
        activeStatusFilters.length === 0 ||
        activeStatusFilters.includes((r.status || '').toLowerCase());

      return matchesSearch && matchesStatus;
    });
  }, [requests, appliedSearch, searchInput, activeStatusFilters]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));
  const displayTotalPages = usingMockData && filteredRequests.length <= pageSize ? 6 : totalPages;
  const paginatedRequests = filteredRequests.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const visibleFilterOptions = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    if (!q) return FILTER_STATUS_OPTIONS;
    return FILTER_STATUS_OPTIONS.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [filterSearch]);

  const renderStatusPill = (status: string) => {
    const s = (status || 'pending').toLowerCase();
    if (s === 'completed') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[rgba(3,197,210,0.2)] text-[#005055] text-[10.5px] font-medium tracking-wide uppercase">
          COMPLETED
        </span>
      );
    }
    if (s === 'in_progress') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[#FEF9E7] text-[#D4AF37] text-[10.5px] font-medium tracking-wide uppercase">
          IN PROGRESS
        </span>
      );
    }
    if (s === 'cancelled') {
      return (
        <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[rgba(243,184,164,0.25)] text-[#E31818] text-[10.5px] font-medium tracking-wide uppercase">
          CANCELLED
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-[rgba(3,36,210,0.18)] text-[#24438E] text-[10.5px] font-medium tracking-wide uppercase">
        PENDING
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto text-[#06152B] font-sans">
      {/* ── TOP HEADER / BREADCRUMB BAR (Figma SnowUI Specification) ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-black/10">
        {/* Left: Breadcrumbs */}
        <div className="flex items-center gap-2.5 text-xs text-[#000000]/60">
          <button className="p-1 hover:text-[#06152B] transition-colors" title="Toggle Sidebar">
            <Layout size={16} />
          </button>
          <button className="p-1 hover:text-[#06152B] transition-colors" title="Favorites">
            <Star size={16} />
          </button>
          <span className="text-[#000000]/40">/</span>
          <Link href="/admin" className="text-[#000000] font-medium hover:underline">
            Admin
          </Link>
          <span className="text-[#000000]/40">/</span>
          <span className="text-[#000000]/40">Creative Request</span>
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
            <button className="p-1.5 hover:bg-black/5 rounded-full transition-colors" title="Theme">
              <Sun size={16} />
            </button>
            <button
              className="p-1.5 hover:bg-black/5 rounded-full transition-colors cursor-pointer"
              title="Refresh Requests"
              onClick={fetchRequests}
            >
              <RotateCcw size={16} />
            </button>
            <button className="p-1.5 hover:bg-black/5 rounded-full transition-colors" title="Notifications">
              <Bell size={16} />
            </button>
            <button className="p-1.5 hover:bg-black/5 rounded-full transition-colors" title="Toggle Panel">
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
          Creative Request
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
            }}
            placeholder="Search by service request or client"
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
            onClick={() => setActiveStatusFilters([])}
            className="text-xs font-medium text-[#788B9A] hover:text-[#06152B] underline cursor-pointer"
          >
            Clear filter
          </button>
        )}
      </form>

      {/* ── REQUEST HISTORY TABLE CARD WITH GOLD GRADIENT HEADER ── */}
      <div className="bg-white rounded-[12px] border border-slate-200/70 shadow-xs overflow-hidden">
        {/* Gold Gradient Banner (Matches media_1796030263119_6dfeadfc.png) */}
        <div
          className="px-6 py-4"
          style={{
            background:
              'linear-gradient(90deg, #D5AA2B 0%, #CCA43B 45%, #C6AE77 82%, #C5B38F 100%)',
          }}
        >
          <h2 className="text-[17px] font-bold text-white leading-tight">
            Request history
          </h2>
          <p className="text-[13px] font-normal text-white/90 mt-0.5">
            View all creative request
          </p>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="text-[13px] font-normal text-[#5F6D7E] border-b border-slate-100">
                <th className="py-4 px-6 font-normal">Service request</th>
                <th className="py-4 px-4 font-normal text-center">Client</th>
                <th className="py-4 px-4 font-normal text-center">Creative brief</th>
                <th className="py-4 px-4 font-normal text-center">Date</th>
                <th className="py-4 px-4 font-normal text-center">Status</th>
                <th className="py-4 px-6 font-normal text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13.5px]">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-6">
                      <div className="h-3.5 bg-slate-200 rounded w-32" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 bg-slate-100 rounded w-28 mx-auto" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 bg-slate-100 rounded w-20 mx-auto" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 bg-slate-100 rounded w-28 mx-auto" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-5 bg-slate-100 rounded-full w-20 mx-auto" />
                    </td>
                    <td className="py-4 px-6">
                      <div className="h-4 bg-slate-100 rounded w-4 mx-auto" />
                    </td>
                  </tr>
                ))
              ) : paginatedRequests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-14 text-center text-sm text-[#788B9A]">
                    No creative requests match your search or filter.
                  </td>
                </tr>
              ) : (
                paginatedRequests.map((reqItem) => {
                  const filesCount = getBriefFilesCount(reqItem);
                  const isActionOpen = openActionId === reqItem.id;

                  return (
                    <tr
                      key={reqItem.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      {/* Service request */}
                      <td className="py-4 px-6 font-medium text-[#101828] whitespace-nowrap">
                        {formatServiceLabel(reqItem)}
                      </td>

                      {/* Client */}
                      <td className="py-4 px-4 font-medium text-[#101828] text-center whitespace-nowrap">
                        {reqItem.business_name || reqItem.user_name || 'Bemsoft group'}
                      </td>

                      {/* Creative brief (Gold link icon + Files count + Gold/Gray download icon) */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2 text-[13px] text-[#788B9A]">
                          <Link2 size={15} className="text-[#FED757] -rotate-45 stroke-[2.2]" />
                          <span>
                            {filesCount} {filesCount === 1 ? 'File' : 'Files'}
                          </span>
                          <button
                            type="button"
                            disabled={filesCount === 0}
                            onClick={() => handleDownloadBrief(reqItem)}
                            title={filesCount > 0 ? 'Download creative brief' : 'No files attached'}
                            className={`p-1 rounded transition-colors ${
                              filesCount > 0
                                ? 'text-[#FED757] hover:text-[#D4AF37] hover:bg-[#FED757]/10 cursor-pointer'
                                : 'text-[#94A3B8]/60 cursor-not-allowed'
                            }`}
                          >
                            <Download size={15} className="stroke-[2.2]" />
                          </button>
                        </div>
                      </td>

                      {/* Date */}
                      <td className="py-4 px-4 font-medium text-[#101828] text-center whitespace-nowrap">
                        {formatOrdinalDate(reqItem.created_at)}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        {renderStatusPill(reqItem.status)}
                      </td>

                      {/* Action (3-dot menu with View brief & Inbox invoice) */}
                      <td className="py-4 px-6 text-center whitespace-nowrap relative">
                        <button
                          type="button"
                          onClick={() => setOpenActionId(isActionOpen ? null : reqItem.id)}
                          className="p-1.5 text-[#5F6D7E] hover:text-[#06152B] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          aria-label="Request actions"
                        >
                          <MoreVertical size={16} />
                        </button>

                        {isActionOpen && (
                          <div className="absolute right-10 top-10 w-40 bg-white rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.12)] border border-slate-100 py-2 z-30 text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedRequest(reqItem);
                                setOpenActionId(null);
                              }}
                              className="w-full px-4 py-2 text-[13px] text-[#101828] hover:bg-slate-50 transition-colors cursor-pointer text-left"
                            >
                              View brief
                            </button>
                            <button
                              type="button"
                              onClick={() => openInvoiceModal(reqItem)}
                              className="w-full px-4 py-2 text-[13px] text-[#101828] hover:bg-slate-50 transition-colors cursor-pointer text-left"
                            >
                              Inbox invoice
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── PAGINATION BAR (← Prev | 1 2 ... 5 6 | Next →) ── */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 text-xs text-[#06152B]">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1.5 font-medium text-[#5F6D7E] hover:text-[#06152B] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Prev</span>
          </button>

          <div className="flex items-center gap-1.5">
            {displayTotalPages <= 5 ? (
              Array.from({ length: displayTotalPages }, (_, i) => i + 1).map((pg) => (
                <button
                  key={pg}
                  type="button"
                  onClick={() => setCurrentPage(Math.min(pg, totalPages))}
                  className={`w-7 h-7 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    currentPage === pg
                      ? 'bg-[#FED757]/25 text-[#06152B] font-bold'
                      : 'text-[#5F6D7E] hover:bg-slate-100'
                  }`}
                >
                  {pg}
                </button>
              ))
            ) : (
              <>
                {[1, 2].map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setCurrentPage(Math.min(pg, totalPages))}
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
                {[displayTotalPages - 1, displayTotalPages].map((pg) => (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setCurrentPage(Math.min(pg, totalPages))}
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
            )}
          </div>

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

      {/* ── MODAL: FILTER POPUP (Consistent Figma Filter Popup Spec) ── */}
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

              {/* Request Status Checkboxes */}
              <div className="mt-5 space-y-4">
                <h3 className="text-[16px] font-semibold leading-6 text-[#16151C]">
                  All creative request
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
                          {isChecked && <Check size={14} className="text-white stroke-[2.8]" />}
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

      {/* ── MODAL: VIEW CREATIVE BRIEF (Exact Figma Spec: 625px, radius 32px) ── */}
      {selectedRequest && (
        <div
          onClick={() => setSelectedRequest(null)}
          className="fixed inset-0 bg-black/20 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[625px] bg-white rounded-[32px] shadow-2xl overflow-hidden max-h-[94vh] flex flex-col animate-in fade-in zoom-in-95 font-sans"
          >
            {/* Top Header: Back Arrow | Centered Service Title | Close X */}
            <div className="px-6 sm:px-7 pt-7 pb-4 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="p-1.5 text-[#000000] hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                aria-label="Back to creative requests"
              >
                <ArrowLeft size={22} className="stroke-[2.5]" />
              </button>

              <h2 className="text-[20px] font-medium leading-[30px] tracking-[-0.01em] text-[#101828] text-center truncate">
                {formatServiceLabel(selectedRequest)}
              </h2>

              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="p-1.5 text-[#344053] hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                aria-label="Close brief modal"
              >
                <X size={22} className="stroke-[2]" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="px-6 sm:px-8 pt-4 pb-9 overflow-y-auto flex-1 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                {/* Description Section */}
                <div className="space-y-3">
                  <h3 className="text-[22px] sm:text-[24px] font-semibold leading-[150%] text-[#323C4D]">
                    Description
                  </h3>
                  <p className="text-[16px] sm:text-[18px] font-medium leading-[150%] text-[#7A8699] whitespace-pre-wrap">
                    {selectedRequest.description ||
                      'We need a 5ft by 6ft banner design for our product advert placement on Bemsoft junction.'}
                  </p>
                </div>

                {/* Images Section */}
                <div className="space-y-5">
                  <h4 className="text-[18px] font-semibold leading-[22px] text-[#323C4D]">
                    Images
                  </h4>

                  {/* Bordered Rounded Image Gallery Frame (border 2px #BDBDBD, radius 20px) */}
                  {(() => {
                    const maxStart = Math.max(0, briefGalleryImages.length - 3);
                    const canScrollLeft = briefImageIndex > 0;
                    const canScrollRight = briefImageIndex < maxStart;
                    const visibleImgs = briefGalleryImages.slice(
                      briefImageIndex,
                      briefImageIndex + 3
                    );

                    return (
                      <div className="bg-white border-2 border-[#BDBDBD] rounded-[20px] px-3 sm:px-4 py-6 sm:py-8 flex items-center justify-between gap-3">
                        {/* Left Circular Anchor (24x24px) */}
                        <button
                          type="button"
                          disabled={!canScrollLeft}
                          onClick={() => setBriefImageIndex((i) => Math.max(0, i - 1))}
                          aria-label="Previous image"
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                            canScrollLeft
                              ? 'bg-[rgba(212,175,55,0.15)] text-[#D4AF37] hover:bg-[rgba(212,175,55,0.25)] cursor-pointer'
                              : 'bg-[#D8D8D8] text-[#707070] cursor-default'
                          }`}
                        >
                          <ChevronLeft size={14} className="stroke-[2.5]" />
                        </button>

                        {/* 3-Up Square Thumbnails (150x150px, border 1px #838383, radius 6px) */}
                        <div className="flex-1 grid grid-cols-3 gap-3 sm:gap-4">
                          {visibleImgs.map((img, idx) => (
                            <div
                              key={`${img.title}-${idx}`}
                              onClick={() => {
                                if (!img.url.startsWith('data:')) {
                                  window.open(img.url, '_blank', 'noopener,noreferrer');
                                }
                              }}
                              className="aspect-square max-h-[150px] w-full rounded-[6px] border border-[#838383] overflow-hidden bg-slate-100 cursor-pointer group"
                              title={img.title}
                            >
                              <img
                                src={img.url}
                                alt={img.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </div>
                          ))}
                        </div>

                        {/* Right Circular Anchor (24x24px, gold tint rgba(212,175,55,0.1) + #FECF38) */}
                        <button
                          type="button"
                          disabled={!canScrollRight}
                          onClick={() => setBriefImageIndex((i) => Math.min(maxStart, i + 1))}
                          aria-label="Next image"
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                            canScrollRight
                              ? 'bg-[rgba(212,175,55,0.12)] text-[#FECF38] hover:bg-[rgba(212,175,55,0.25)] cursor-pointer'
                              : 'bg-[#D8D8D8] text-[#707070] cursor-default'
                          }`}
                        >
                          <ChevronRight size={14} className="stroke-[2.5]" />
                        </button>
                      </div>
                    );
                  })()}
                </div>

                {/* Client Row */}
                <div className="flex items-center gap-16 text-[14px] font-normal leading-[18px] text-[#101828] pt-1">
                  <span className="text-[#101828]">Client</span>
                  <span className="font-normal text-[#101828]">
                    {selectedRequest.business_name || selectedRequest.user_name || 'Bemsoft global'}
                  </span>
                </div>
              </div>

              {/* Stacked Full-Width Action Buttons (510x56px, radius 6px) */}
              <div className="w-full max-w-[510px] mx-auto space-y-[18px] pt-4">
                {/* Mark as "complete" (Gold Outline #D4AF37) */}
                <button
                  type="button"
                  disabled={updatingStatus || selectedRequest.status === 'completed'}
                  onClick={() => updateStatus(selectedRequest, 'completed')}
                  className="w-full h-[56px] bg-white hover:bg-[#FDF7E6] border border-[#D4AF37] rounded-[6px] text-[16px] font-medium leading-[21px] text-[#D4AF37] flex items-center justify-center transition-all cursor-pointer disabled:opacity-50"
                >
                  {updatingStatus ? 'Updating...' : 'Mark as “complete”'}
                </button>

                {/* Mark as "In progress" (Solid Gold #D4AF37) */}
                <button
                  type="button"
                  disabled={updatingStatus || selectedRequest.status === 'in_progress'}
                  onClick={() => updateStatus(selectedRequest, 'in_progress')}
                  className="w-full h-[56px] bg-[#D4AF37] hover:bg-[#c5a028] rounded-[6px] text-[16px] font-medium leading-[21px] text-[#000000] flex items-center justify-center transition-all cursor-pointer active:scale-[0.99] disabled:opacity-50"
                >
                  {updatingStatus ? 'Updating...' : 'Mark as “In progress”'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: INBOX INVOICE (Exact Figma Frame 2121459601: 625px, radius 32px) ── */}
      {invoiceTarget && (
        <div
          onClick={() => setInvoiceTarget(null)}
          className="fixed inset-0 bg-black/20 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[625px] bg-white rounded-[32px] shadow-2xl overflow-hidden max-h-[94vh] flex flex-col animate-in fade-in zoom-in-95 font-sans"
          >
            {/* Top Header: Back Arrow | Centered "Inbox invoice" | Close X */}
            <div className="px-6 sm:px-7 pt-7 pb-4 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setInvoiceTarget(null)}
                className="p-1.5 text-[#000000] hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                aria-label="Back to creative requests"
              >
                <ArrowLeft size={22} className="stroke-[2.5]" />
              </button>

              <h2 className="text-[20px] font-medium leading-[30px] tracking-[-0.01em] text-[#101828] text-center">
                Inbox invoice
              </h2>

              <button
                type="button"
                onClick={() => setInvoiceTarget(null)}
                className="p-1.5 text-[#344053] hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
                aria-label="Close invoice modal"
              >
                <X size={22} className="stroke-[2]" />
              </button>
            </div>

            {/* Scrollable Invoice Document Body */}
            <form
              onSubmit={handleSendInvoice}
              className="px-4 sm:px-6 pt-6 pb-9 overflow-y-auto flex-1 flex flex-col justify-between gap-10"
            >
              {/* Inner Invoice Card (595px max, radius 22px) */}
              <div className="w-full max-w-[595px] mx-auto bg-white rounded-[22px] space-y-2.5">
                {/* Soft Slate-Blue Invoice Header Card (#F2F5F9, radius 12px, p-5) */}
                <div className="bg-[#F2F5F9] rounded-[12px] p-5 space-y-5">
                  {/* Top Row: Invoice & Invoice No. */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="text-[20px] font-bold leading-[26px] text-[#121722]">
                      Invoice
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[10px] font-normal leading-[13px] text-[#60737D]">
                        Invoice No.
                      </span>
                      <input
                        type="text"
                        value={invoiceNumber}
                        onChange={(e) => setInvoiceNumber(e.target.value)}
                        aria-label="Invoice number"
                        className="w-24 text-right text-[13px] font-bold leading-[17px] text-[#121722] bg-transparent outline-none focus:bg-white/70 rounded px-1 -mr-1 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Bottom Row: Billed To & Issued/Due Dates */}
                  <div className="flex items-start justify-between gap-4">
                    {/* Billed To */}
                    <div className="space-y-2">
                      <div className="text-[10px] font-normal leading-[13px] text-[#60737D]">
                        Billed To:
                      </div>
                      <div className="space-y-1">
                        <div className="text-[14px] font-semibold leading-[18px] text-[#121722]">
                          {invoiceTarget.isMock
                            ? 'Bemsoft Global'
                            : invoiceTarget.business_name || invoiceTarget.user_name || 'Bemsoft Global'}
                        </div>
                        <div className="text-[10px] font-normal leading-[13px] text-[#121722]">
                          {invoiceTarget.isMock
                            ? 'Finbars road, Umuahia, Abia state'
                            : invoiceTarget.user_email || 'Finbars road, Umuahia, Abia state'}
                        </div>
                      </div>
                    </div>

                    {/* Dates */}
                    <div className="flex flex-col items-end gap-3 text-right">
                      <div className="flex flex-col items-end gap-0.5">
                        <span className="text-[10px] font-normal leading-[13px] text-[#60737D]">
                          Issued on
                        </span>
                        <input
                          type="text"
                          value={invoiceIssuedOn}
                          onChange={(e) => setInvoiceIssuedOn(e.target.value)}
                          aria-label="Issued on date"
                          className="w-28 text-right text-[10px] font-normal leading-[13px] text-[#121722] bg-transparent outline-none focus:bg-white/70 rounded px-1 -mr-1 transition-colors"
                        />
                      </div>

                      <div className="flex flex-col items-end gap-0.5">
                        <span className="text-[10px] font-normal leading-[13px] text-[#60737D]">
                          Payment Due
                        </span>
                        <input
                          type="text"
                          value={invoicePaymentDue}
                          onChange={(e) => setInvoicePaymentDue(e.target.value)}
                          aria-label="Payment due date"
                          className="w-28 text-right text-[10px] font-normal leading-[13px] text-[#121722] bg-transparent outline-none focus:bg-white/70 rounded px-1 -mr-1 transition-colors"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Line Items Table Header */}
                <div className="flex items-center justify-between gap-4 px-5 pt-5 pb-1">
                  <div className="flex-1 text-[13px] font-bold leading-[17px] text-[#121722]">
                    Description
                  </div>
                  <div className="w-12 text-right text-[10px] font-normal leading-[13px] text-[#60737D]">
                    Qty.
                  </div>
                  <div className="w-24 text-right text-[10px] font-normal leading-[13px] text-[#60737D]">
                    Amount
                  </div>
                  <div className="w-24 text-right text-[10px] font-normal leading-[13px] text-[#60737D]">
                    Total
                  </div>
                </div>

                {/* Editable Line Items List */}
                <div className="px-5 pt-2 pb-4 min-h-[106px] space-y-3">
                  {invoiceLineItems.map((item) => {
                    const lineTotal = (Number(item.qty) || 0) * (Number(item.amount) || 0);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 group"
                      >
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(item.id, 'description', e.target.value)
                          }
                          aria-label="Line item description"
                          className="flex-1 text-[11px] font-normal leading-[14px] text-[#121722] bg-transparent outline-none focus:bg-[#F2F5F9]/70 rounded px-1 -ml-1 py-0.5 transition-colors"
                        />

                        <input
                          type="number"
                          min="1"
                          value={item.qty}
                          onChange={(e) => updateLineItem(item.id, 'qty', e.target.value)}
                          aria-label="Line item quantity"
                          className="w-12 text-right text-[11px] font-normal leading-[14px] text-[#60737D] bg-transparent outline-none focus:bg-[#F2F5F9]/70 rounded px-1 py-0.5 transition-colors"
                        />

                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.amount}
                          onChange={(e) =>
                            updateLineItem(item.id, 'amount', e.target.value)
                          }
                          aria-label="Line item unit amount"
                          className="w-24 text-right text-[11px] font-normal leading-[14px] text-[#60737D] bg-transparent outline-none focus:bg-[#F2F5F9]/70 rounded px-1 py-0.5 transition-colors"
                        />

                        <div className="w-24 text-right text-[11px] font-normal leading-[14px] text-[#121722] tabular-nums">
                          {formatMoney(lineTotal)}
                        </div>
                      </div>
                    );
                  })}

                  {/* Subtle inline button to add another line item without breaking clean Figma look */}
                  <button
                    type="button"
                    onClick={addLineItem}
                    className="text-[10px] font-medium text-[#60737D]/70 hover:text-[#D4AF37] transition-colors cursor-pointer pt-1"
                  >
                    + Add line item
                  </button>
                </div>

                {/* Footer Summary Row: 1px #F2F5F9 Divider + 243px #F2F5F9 Total Box */}
                <div className="flex items-start px-5 pt-2">
                  {/* Left Horizontal Divider */}
                  <div className="flex-1 h-[1px] bg-[#F2F5F9]" />

                  {/* Right Summary Box (border-radius: 0px 12px 12px 12px) */}
                  <div className="w-full max-w-[243px] bg-[#F2F5F9] rounded-tr-[12px] rounded-br-[12px] rounded-bl-[12px] p-5 space-y-2.5">
                    {/* Subtotal */}
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-[10px] font-normal leading-[13px] text-[#60737D]">
                        Subtotal
                      </span>
                      <span className="text-[11px] font-normal leading-[14px] text-[#121722] tabular-nums">
                        {formatMoney(invoiceSubtotal)}
                      </span>
                    </div>

                    {/* Total (Currency) */}
                    <div className="flex items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          setInvoiceCurrency((c) => (c === 'USD' ? 'NGN' : 'USD'))
                        }
                        title="Click to switch currency (USD / NGN)"
                        className="inline-flex items-center gap-1 text-[10px] leading-[13px] text-[#60737D] hover:text-[#121722] cursor-pointer transition-colors"
                      >
                        <span>Total</span>
                        <span className="inline-flex items-center gap-0.5">
                          <span>(</span>
                          <span className="font-medium text-[#121722]">{invoiceCurrency}</span>
                          <span>)</span>
                        </span>
                      </button>

                      <span className="text-[16px] font-bold leading-[21px] text-[#121722] tabular-nums">
                        {formatMoney(invoiceSubtotal)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Gold CTA Button (510x56px, #D4AF37, radius 6px) */}
              <div className="w-full max-w-[510px] mx-auto pt-2">
                <button
                  type="submit"
                  disabled={sendingInvoice}
                  className="w-full h-[56px] bg-[#D4AF37] hover:bg-[#c5a028] rounded-[6px] text-[16px] font-medium leading-[21px] text-[#000000] flex items-center justify-center transition-all cursor-pointer active:scale-[0.99] disabled:opacity-50"
                >
                  {sendingInvoice ? 'Sending invoice...' : 'Send invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL: INVOICE SENT CONFIRMATION (Exact Figma Frame 2121459675: 625x565px, radius 32px) ── */}
      {invoiceSentOpen && (
        <div
          onClick={() => setInvoiceSentOpen(false)}
          className="fixed inset-0 bg-black/20 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[625px] min-h-[565px] bg-white rounded-[32px] shadow-2xl px-6 sm:px-10 py-12 flex flex-col items-center justify-center animate-in fade-in zoom-in-95 font-sans"
          >
            {/* Top-Right Close X */}
            <button
              type="button"
              onClick={() => setInvoiceSentOpen(false)}
              className="absolute top-6 right-7 p-1.5 text-[#344053] hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
              aria-label="Close confirmation"
            >
              <X size={22} className="stroke-[2]" />
            </button>

            {/* Layered Radial-Gold Success Checkmark Medallion (70x70px + concentric blurred halos) */}
            <div className="relative w-[70px] h-[70px] flex items-center justify-center mt-8">
              <div
                className="absolute -inset-9 rounded-full opacity-10 blur-[5px] pointer-events-none"
                style={{
                  background:
                    'radial-gradient(116.28% 116.28% at 0% -16.28%, #443A18 4.69%, #D4AF37 98.31%)',
                }}
              />
              <div
                className="absolute -inset-5 rounded-full opacity-15 blur-[5px] pointer-events-none"
                style={{
                  background:
                    'radial-gradient(116.28% 116.28% at 0% -16.28%, #443A18 4.69%, #D4AF37 98.31%)',
                }}
              />
              <div
                className="relative w-[70px] h-[70px] rounded-full flex items-center justify-center shadow-sm"
                style={{
                  background:
                    'radial-gradient(116.28% 116.28% at 0% -16.28%, #443A18 4.69%, #D4AF37 98.31%)',
                }}
              >
                <Check size={28} className="text-white stroke-[2.5]" />
              </div>
            </div>

            {/* Title: Invoice sent */}
            <h2 className="mt-14 text-[20px] font-semibold leading-[30px] text-[#16151C] text-center">
              Invoice sent
            </h2>

            {/* Bottom Button: Go back (468x56px, #D4AF37, radius 6px) */}
            <div className="w-full max-w-[468px] mt-16">
              <button
                type="button"
                onClick={() => setInvoiceSentOpen(false)}
                className="w-full h-[56px] bg-[#D4AF37] hover:bg-[#c5a028] rounded-[6px] text-[16px] font-medium leading-[21px] text-[#000000] flex items-center justify-center transition-all cursor-pointer active:scale-[0.99]"
              >
                Go back
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
