import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  ImagePlus,
  LogOut,
  Mail,
  Phone,
  Plus,
  Printer,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { buildAdminHeaders } from '../lib/firebase';
import { readJsonSafe } from '../lib/http';
import {
  CATEGORY_LABELS,
  createServiceItem,
  deleteServiceItem,
  getCachedJobImageUrl,
  PRESET_JOB_IMAGES,
  resolveJobImageFallbackUrl,
  ServiceMutationPayload,
  updateServiceItem,
  uploadJobImage,
} from '../services/catalogService';
import {
  deleteDiwaankaOrder,
  fetchDiwaankaOrders,
  updateDiwaankaOrderStatus,
} from '../services/orderService';
import {
  JobOrder,
  ORDER_STATUS_META,
  OrderStatus,
  ServiceCategory,
  ServicePackage,
} from '../types/order';

interface AdminPageProps {
  services: ServicePackage[];
  onRefreshServices: () => Promise<void>;
}

type AdminTab = 'diwaanka' | 'shaqooyinka' | 'telegram';

interface TelegramStatusInfo {
  tokenConfigured: boolean;
  chatIdConfigured: boolean;
  webhookSecretConfigured: boolean;
  appUrlHttps: boolean;
  pollingDisabled: boolean;
  webhookPath: string;
}

const STATUS_FILTERS: { id: 'all' | OrderStatus; label: string }[] = [
  { id: 'all', label: 'Dhammaan' },
  { id: 'cusub', label: 'Cusub' },
  { id: 'socda', label: 'Socda' },
  { id: 'dib_u_eegis', label: 'Dib-u-eegis' },
  { id: 'dhammaaday', label: 'Dhammaaday' },
];

const JOB_TYPE_OPTIONS = [
  'Waqti Buuxa',
  'Waqti Dhiman',
  'Shaqo Online ah',
  'Mashruuc',
  '2 maalmood',
  '3 maalmood',
  '4 maalmood',
  '5 maalmood',
];

const CUSTOM_CATEGORIES_STORAGE_KEY = 'ob_custom_job_categories_v1';

const STANDARD_CATEGORY_OPTIONS: Array<{ category: ServiceCategory; label: string }> = [
  { category: 'maamul', label: CATEGORY_LABELS.maamul },
  { category: 'ganacsi', label: CATEGORY_LABELS.ganacsi },
  { category: 'suuqgeyn', label: CATEGORY_LABELS.suuqgeyn },
];

function resolveCategoryBucket(
  label: string,
  fallback: ServiceCategory = 'ganacsi',
): ServiceCategory {
  const normalized = label.trim().toLowerCase();
  const matched = STANDARD_CATEGORY_OPTIONS.find(
    (item) => item.label.toLowerCase() === normalized,
  );
  return matched ? matched.category : fallback;
}

function loadStoredCustomCategories(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_CATEGORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter((item) => item.length >= 2 && item.length <= 60);
  } catch {
    return [];
  }
}

function saveStoredCustomCategories(categories: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      CUSTOM_CATEGORIES_STORAGE_KEY,
      JSON.stringify(categories.slice(0, 40)),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function formatDateTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

function buildDialHref(rawPhone: string): string {
  const cleaned = rawPhone.replace(/[^+0-9]/g, '');
  return `tel:${cleaned}`;
}

function buildWhatsAppHref(rawWhatsapp: string, orderCode: string, customerName: string): string {
  const digits = rawWhatsapp.replace(/[^0-9]/g, '').replace(/^00/, '');
  const message = encodeURIComponent(
    `Asc ${customerName}, waxaan kaala soo xiriirayaa Online business ee ku saabsan dalabkaaga ${orderCode}.`,
  );
  return `https://wa.me/${digits}?text=${message}`;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function downloadOrdersCsv(orders: JobOrder[]): void {
  const headers = [
    'Koodhka',
    'Taariikhda',
    'Magaca',
    'Shirkadda',
    'Goobta',
    'Taleefanka',
    'WhatsApp',
    'Shaqada',
    'Xawaaraha',
    'Qiimaha ($)',
    'Xaaladda',
    'Faahfaahin kooban',
  ];

  const rows = orders.map((o) => [
    o.orderCode,
    formatDateTime(o.createdAtMs),
    o.customerName,
    o.companyName || '-',
    o.location,
    o.phone,
    o.whatsapp,
    o.serviceName,
    o.speedTier === 'degdeg' ? 'Degdeg ah' : 'Caadi ah',
    o.totalPrice,
    ORDER_STATUS_META[o.status].label,
    o.brief,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `diwaanka-dalabyada-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function compressImageFileToDataUrl(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Sawirka lama akhrin karin.'));
    reader.readAsDataURL(file);
  });

  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const MAX_DIM = 1400;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        resolve(rawDataUrl);
        return;
      }

      if (width > MAX_DIM || height > MAX_DIM) {
        if (width >= height) {
          height = Math.round((height * MAX_DIM) / width);
          width = MAX_DIM;
        } else {
          width = Math.round((width * MAX_DIM) / height);
          height = MAX_DIM;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      const targetMime =
        file.type === 'image/png' && file.size <= 450 * 1024
          ? 'image/png'
          : file.type === 'image/webp'
            ? 'image/webp'
            : 'image/jpeg';
      const compressed = canvas.toDataURL(targetMime, 0.85);
      resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function AdminServiceThumb({
  imageUrl,
  alt,
  emptyLabel,
  containerClass,
  imgClass,
}: {
  imageUrl: string;
  alt: string;
  emptyLabel?: string;
  containerClass: string;
  imgClass: string;
}) {
  const initialResolved = getCachedJobImageUrl(imageUrl) || imageUrl;
  const [src, setSrc] = useState(initialResolved);
  const [failed, setFailed] = useState(false);
  const [triedFallback, setTriedFallback] = useState(false);

  useEffect(() => {
    setSrc(getCachedJobImageUrl(imageUrl) || imageUrl);
    setFailed(false);
    setTriedFallback(false);
  }, [imageUrl]);

  if (failed || !src) {
    if (!emptyLabel) return null;
    return (
      <div className="w-full py-10 bg-surface-container-low border-b border-outline-variant flex items-center justify-center text-xs text-on-surface-variant">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => {
          if (!triedFallback && imageUrl.startsWith('/api/job-images/')) {
            setTriedFallback(true);
            void resolveJobImageFallbackUrl(imageUrl).then((fallbackDataUrl) => {
              if (fallbackDataUrl) {
                setSrc(fallbackDataUrl);
              } else {
                setFailed(true);
              }
            });
            return;
          }
          setFailed(true);
        }}
        className={imgClass}
      />
    </div>
  );
}

export function AdminPage({ services, onRefreshServices }: AdminPageProps) {
  const {
    adminToken,
    isAdminAuthenticated,
    authError,
    authLoading,
    loginWithAdminGmail,
    logoutAdmin,
  } = useAuth();

  // Admin workspace tabs
  const [activeTab, setActiveTab] = useState<AdminTab>('diwaanka');

  // Diwaanka orders state
  const [orders, setOrders] = useState<JobOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [expandedBriefId, setExpandedBriefId] = useState<string | null>(null);

  // Jobs management modal/drawer state
  const jobFormRef = useRef<HTMLFormElement | null>(null);
  const [editingService, setEditingService] = useState<ServicePackage | null>(null);
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobTitle, setJobTitle] = useState('');
  const [jobSubtitle, setJobSubtitle] = useState('');
  const [jobCategory, setJobCategory] = useState<ServiceCategory>('ganacsi');
  const [jobCategoryLabel, setJobCategoryLabel] = useState<string>(CATEGORY_LABELS.ganacsi);
  const [customCategories, setCustomCategories] = useState<string[]>(() =>
    loadStoredCustomCategories(),
  );
  const [addingCustomCategory, setAddingCustomCategory] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');
  const [jobDuration, setJobDuration] = useState('Waqti Buuxa');
  const [jobExpert, setJobExpert] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [jobDeliverables, setJobDeliverables] = useState('');
  const [jobImageUrl, setJobImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingJob, setSavingJob] = useState(false);
  const [jobFormError, setJobFormError] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [confirmDeleteJobId, setConfirmDeleteJobId] = useState<string | null>(null);

  // Telegram Bot readiness & conflict protection state
  const [telegramStatus, setTelegramStatus] = useState<TelegramStatusInfo | null>(null);
  const [telegramBusy, setTelegramBusy] = useState(false);
  const [telegramNotice, setTelegramNotice] = useState<string | null>(null);
  const [telegramError, setTelegramError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!adminToken) return;
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const list = await fetchDiwaankaOrders(adminToken);
      setOrders(list);
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : 'Diwaanka lama soo akhrin karin.',
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [adminToken]);

  const loadTelegramStatus = useCallback(async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/telegram/status', {
        headers: await buildAdminHeaders(adminToken),
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as TelegramStatusInfo;
        setTelegramStatus(data);
      }
    } catch {
      // Ignore transient status fetch error
    }
  }, [adminToken]);

  useEffect(() => {
    if (isAdminAuthenticated) {
      void loadOrders();
      void loadTelegramStatus();
    } else {
      setOrders([]);
      setTelegramStatus(null);
    }
  }, [isAdminAuthenticated, loadOrders, loadTelegramStatus]);

  const handleTestTelegram = async () => {
    if (!adminToken) return;
    setTelegramBusy(true);
    setTelegramNotice(null);
    setTelegramError(null);
    try {
      const res = await fetch('/api/telegram/test', {
        method: 'POST',
        headers: await buildAdminHeaders(adminToken),
      });
      const data = await readJsonSafe<{ botUsername?: string; error?: string }>(
        res,
        'Tijaabada Telegram way fashilantay.',
      );
      if (!res.ok) {
        setTelegramError(data.error || 'Tijaabada Telegram way fashilantay.');
      } else {
        setTelegramNotice(
          `Xiriirka ${data.botUsername || 'Bot'} wuu guuleystay. Fariin tijaabo ah ayaa laguugu soo diray Telegram.`,
        );
      }
    } catch (err) {
      setTelegramError(
        err instanceof Error ? err.message : 'Xiriirka server-ka waa la gaari waayey.',
      );
    } finally {
      setTelegramBusy(false);
    }
  };

  const handleSyncTelegramWebhook = async () => {
    if (!adminToken) return;
    setTelegramBusy(true);
    setTelegramNotice(null);
    setTelegramError(null);
    try {
      const res = await fetch('/api/telegram/sync-webhook', {
        method: 'POST',
        headers: await buildAdminHeaders(adminToken),
      });
      const data = await readJsonSafe<{ ok?: boolean; error?: string }>(
        res,
        'Webhook-ka lama dejin karin.',
      );
      if (!res.ok) {
        setTelegramError(data.error || 'Webhook-ka lama dejin karin.');
      } else {
        setTelegramNotice(
          'Webhook-ka Telegram si ammaan ah ayaa loo xiray (iska hor imaansho 409 ma dhici doono).',
        );
      }
    } catch (err) {
      setTelegramError(
        err instanceof Error ? err.message : 'Xiriirka server-ka waa la gaari waayey.',
      );
    } finally {
      setTelegramBusy(false);
    }
  };

  const filteredOrders = useMemo(() => {
    const q = orderSearch.toLowerCase().trim();
    return orders.filter((o) => {
      const matchStatus = statusFilter === 'all' || o.status === statusFilter;
      const matchQuery =
        q === '' ||
        o.orderCode.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.location.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.whatsapp.toLowerCase().includes(q) ||
        o.serviceName.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [orders, statusFilter, orderSearch]);

  const allCategoryOptions = useMemo(() => {
    const list: string[] = [];
    const seen = new Set<string>();
    const pushUnique = (raw: string) => {
      const cleaned = raw.trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(cleaned);
      }
    };

    for (const std of STANDARD_CATEGORY_OPTIONS) pushUnique(std.label);
    for (const c of customCategories) pushUnique(c);
    for (const svc of services) pushUnique(svc.categoryLabel);
    pushUnique(jobCategoryLabel);
    return list;
  }, [customCategories, services, jobCategoryLabel]);

  const registerCustomCategory = (rawLabel: string): string => {
    const cleaned = rawLabel.trim();
    const key = cleaned.toLowerCase();
    const existingMatch = allCategoryOptions.find(
      (opt) => opt.toLowerCase() === key,
    );
    if (existingMatch) return existingMatch;

    setCustomCategories((prev) => {
      const next = prev.some((c) => c.toLowerCase() === key)
        ? prev
        : [...prev, cleaned];
      saveStoredCustomCategories(next);
      return next;
    });
    return cleaned;
  };

  const handleSelectCategoryLabel = (value: string) => {
    setJobFormError(null);
    if (value === '__custom__') {
      setAddingCustomCategory(true);
      setCustomCategoryInput('');
      return;
    }
    setAddingCustomCategory(false);
    setCustomCategoryInput('');
    setJobCategoryLabel(value);
    setJobCategory(
      resolveCategoryBucket(value, editingService?.category || 'ganacsi'),
    );
  };

  const handleConfirmCustomCategory = () => {
    const trimmed = customCategoryInput.trim();
    if (trimmed.length < 2 || trimmed.length > 60) {
      setJobFormError('Magaca qaybta cusub waa inuu ahaadaa 2 ilaa 60 xaraf.');
      return;
    }
    setJobFormError(null);
    const registered = registerCustomCategory(trimmed);
    setJobCategoryLabel(registered);
    setJobCategory(
      resolveCategoryBucket(registered, editingService?.category || 'ganacsi'),
    );
    setCustomCategoryInput('');
    setAddingCustomCategory(false);
  };

  const scrollToJobForm = () => {
    requestAnimationFrame(() => {
      jobFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const openNewJobForm = () => {
    setEditingService(null);
    setJobTitle('');
    setJobSubtitle('');
    setJobCategory('ganacsi');
    setJobCategoryLabel(CATEGORY_LABELS.ganacsi);
    setAddingCustomCategory(false);
    setCustomCategoryInput('');
    setJobDuration('Waqti Buuxa');
    setJobExpert('');
    setJobDescription('');
    setJobDeliverables('');
    setJobImageUrl('');
    setJobFormError(null);
    setShowJobForm(true);
    scrollToJobForm();
  };

  const openEditJobForm = (svc: ServicePackage) => {
    const resolvedLabel = (svc.categoryLabel || CATEGORY_LABELS[svc.category]).trim();
    setEditingService(svc);
    setJobTitle(svc.title);
    setJobSubtitle(svc.subtitle);
    setJobCategory(svc.category);
    setJobCategoryLabel(resolvedLabel);
    setAddingCustomCategory(false);
    setCustomCategoryInput('');
    setJobDuration(svc.durationDays || 'Waqti Buuxa');
    setJobExpert(svc.expertName);
    setJobDescription(svc.description);
    setJobDeliverables(svc.deliverables.join('\n'));
    setJobImageUrl(svc.imageUrl || '');
    setJobFormError(null);
    setShowJobForm(true);
    scrollToJobForm();
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !adminToken) return;
    setJobFormError(null);

    if (file.size > 12 * 1024 * 1024) {
      setJobFormError('Cabirka sawirku waa inuu ka yaraadaa 12MB.');
      return;
    }

    setUploadingImage(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      const uploadedUrl = await uploadJobImage(dataUrl, adminToken);
      setJobImageUrl(uploadedUrl);
    } catch (err) {
      setJobFormError(
        err instanceof Error ? err.message : 'Sawirka lama soo gelin karin.',
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveJob = async (e: FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setJobFormError(null);

    let finalCategoryLabel = jobCategoryLabel.trim();
    if (addingCustomCategory && customCategoryInput.trim().length > 0) {
      const pendingCustom = customCategoryInput.trim();
      if (pendingCustom.length < 2 || pendingCustom.length > 60) {
        setJobFormError('Magaca qaybta cusub waa inuu ahaadaa 2 ilaa 60 xaraf.');
        return;
      }
      finalCategoryLabel = registerCustomCategory(pendingCustom);
      setJobCategoryLabel(finalCategoryLabel);
      setAddingCustomCategory(false);
      setCustomCategoryInput('');
    }
    const finalCategory = resolveCategoryBucket(
      finalCategoryLabel,
      editingService?.category || jobCategory,
    );

    const preservedPrice =
      editingService && editingService.price >= 1 && editingService.price <= 50000
        ? Math.round(editingService.price)
        : 250;

    const payload: ServiceMutationPayload = {
      title: jobTitle.trim(),
      subtitle: jobSubtitle.trim(),
      description: jobDescription.trim(),
      category: finalCategory,
      categoryLabel: finalCategoryLabel,
      price: preservedPrice,
      durationDays: jobDuration.trim(),
      expertName: jobExpert.trim(),
      imageUrl: jobImageUrl.trim(),
      deliverables: jobDeliverables
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0),
    };

    setSavingJob(true);
    try {
      if (editingService) {
        await updateServiceItem(editingService.id, payload, adminToken);
      } else {
        await createServiceItem(payload, adminToken);
      }
      await onRefreshServices();
      setShowJobForm(false);
    } catch (err) {
      setJobFormError(
        err instanceof Error ? err.message : 'Shaqada lama kaydin karin.',
      );
    } finally {
      setSavingJob(false);
    }
  };

  const handleDeleteJob = async (svc: ServicePackage) => {
    if (!adminToken) return;
    if (confirmDeleteJobId !== svc.id) {
      setConfirmDeleteJobId(svc.id);
      return;
    }
    setJobFormError(null);
    setConfirmDeleteJobId(null);
    try {
      await deleteServiceItem(svc.id, adminToken);
      await onRefreshServices();
    } catch (err) {
      setJobFormError(
        err instanceof Error ? err.message : 'Shaqada lama tirtiri karin.',
      );
    }
  };

  const handleOrderStatusChange = async (orderId: string, status: OrderStatus) => {
    if (!adminToken) return;
    try {
      const updated = await updateDiwaankaOrderStatus(orderId, status, adminToken);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : 'Xaaladda lama beddeli karin.',
      );
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (!adminToken) return;
    if (confirmDeleteOrderId !== orderId) {
      setConfirmDeleteOrderId(orderId);
      return;
    }
    setConfirmDeleteOrderId(null);
    try {
      await deleteDiwaankaOrder(orderId, adminToken);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err) {
      setOrdersError(
        err instanceof Error ? err.message : 'Dalabka lama tirtiri karin.',
      );
    }
  };

  // Unauthenticated Gate: ONLY Authorized Admin Gmail can see Diwaanka & Job Management
  if (!isAdminAuthenticated) {
    return (
      <div className="bg-surface min-h-[calc(100vh-120px)] py-8 px-4 sm:px-5 flex items-center justify-center">
        <div className="max-w-md w-full bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <img
              src="/assets/aistudio/376f2aa4-1050-40a1-b6c4-e868bd74aea3_d1120cc7.jpeg"
              alt="Online business logo"
              className="h-14 w-auto object-contain rounded-lg bg-white border border-outline-variant p-1 self-start"
            />
            <span className="text-xs font-semibold text-primary">
              Qaybta Maamulka oo keliya
            </span>
            <h1 className="font-headline text-2xl font-bold text-on-surface">
              Gal Diwaanka &amp; Maamulka
            </h1>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Qaybtan waxaa geli kara oo keliya maamulaha isagoo adeegsanaya Gmail-ka maamulka.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void loginWithAdminGmail()}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-60 transition-colors min-h-[44px]"
            >
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>
                {authLoading ? 'Waa la hubinayaa...' : 'Ku gal Gmail-ka Maamulka'}
              </span>
            </button>

            {authError && (
              <p
                role="alert"
                className="p-3 rounded-md bg-error-container text-on-error-container text-xs font-medium leading-relaxed"
              >
                {authError}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface min-h-[calc(100vh-120px)] py-6 md:py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-5 flex flex-col gap-5">
        {/* Admin Top Header */}
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/376f2aa4-1050-40a1-b6c4-e868bd74aea3_d1120cc7.jpeg"
              alt="Online business logo"
              className="h-12 w-auto object-contain rounded-lg bg-white border border-outline-variant p-0.5 shrink-0"
            />
            <div className="flex flex-col gap-0.5">
              <h1 className="font-headline text-xl sm:text-2xl font-bold text-on-surface">
                Maamulka — Diwaanka &amp; Shaqooyinka
              </h1>
              <p className="text-xs sm:text-sm text-on-surface-variant">
                Waxaad ku jirtaa:{' '}
                <span className="font-semibold text-primary">
                  Gmail-ka Maamulka
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-surface rounded-lg border border-outline-variant">
              <button
                type="button"
                onClick={() => setActiveTab('diwaanka')}
                className={`whitespace-nowrap px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                  activeTab === 'diwaanka'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Diwaanka ({orders.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('shaqooyinka')}
                className={`whitespace-nowrap px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                  activeTab === 'shaqooyinka'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Maamulka Shaqooyinka ({services.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('telegram')}
                className={`whitespace-nowrap px-4 py-2 rounded-md text-xs sm:text-sm font-semibold transition-colors ${
                  activeTab === 'telegram'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Telegram Bot
              </button>
            </div>

            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md bg-surface border border-outline-variant text-xs font-semibold text-on-surface hover:text-error transition-colors min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ka bax</span>
            </button>
          </div>
        </div>

        {/* TAB 1: DIWAANKA (Document Table + WhatsApp/Phone Direct Buttons + Download) */}
        {activeTab === 'diwaanka' && (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-outline-variant flex flex-col gap-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="font-headline text-lg font-bold text-on-surface flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-primary" aria-hidden="true" />
                    <span>Diwaanka Dalabyada Shaqada</span>
                  </h2>
                  <p className="text-xs text-on-surface-variant">
                    Qof kasta oo buuxiya foomka shaqada halkan ayuu si nidaamsan ugu soo dhacayaa.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <button
                    type="button"
                    disabled={filteredOrders.length === 0}
                    onClick={() => downloadOrdersCsv(filteredOrders)}
                    className="whitespace-nowrap inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-primary text-on-primary text-xs sm:text-sm font-semibold hover:bg-primary-container disabled:opacity-50 transition-colors min-h-[40px]"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Daji Xogta (CSV / Excel)</span>
                  </button>

                  <button
                    type="button"
                    disabled={filteredOrders.length === 0}
                    onClick={() => window.print()}
                    className="whitespace-nowrap inline-flex items-center gap-2 px-3.5 py-2.5 rounded-md bg-surface border border-outline-variant text-xs sm:text-sm font-semibold text-on-surface hover:border-primary disabled:opacity-50 transition-colors min-h-[40px]"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>Daabac</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 print:hidden">
                <div className="flex flex-wrap items-center gap-1.5">
                  {STATUS_FILTERS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`whitespace-nowrap px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        statusFilter === tab.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface text-on-surface-variant border border-outline-variant hover:border-primary'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <label className="relative flex items-center md:w-72">
                  <span className="sr-only">Raadi Diwaanka</span>
                  <Search
                    className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Raadi magac, goob, lambar..."
                    className="w-full pl-9 pr-3 py-2 rounded-md bg-surface border border-outline-variant text-xs text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
                  />
                </label>
              </div>
            </div>

            {ordersError && (
              <div className="m-5 p-3.5 rounded-md bg-error-container text-on-error-container text-sm">
                {ordersError}
              </div>
            )}

            {ordersLoading ? (
              <div className="p-6 flex flex-col gap-3">
                <div className="h-10 bg-surface-container rounded animate-pulse" />
                <div className="h-10 bg-surface-container rounded animate-pulse" />
                <div className="h-10 bg-surface-container rounded animate-pulse" />
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="p-12 text-center flex flex-col items-center gap-2">
                <p className="font-headline text-base font-bold text-on-surface">
                  Diwaanku wuu madhan yahay
                </p>
                <p className="text-sm text-on-surface-variant">
                  Marka macaamiishu soo buuxiyaan foomka shaqada, xogtooda oo saxan ayaa halkan ka soo muuqan doonta.
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Structured Document Table */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-surface border-b border-outline-variant text-xs font-semibold text-on-surface-variant">
                        <th className="py-3 px-4 whitespace-nowrap">Koodhka &amp; Waqtiga</th>
                        <th className="py-3 px-4 whitespace-nowrap">Magaca</th>
                        <th className="py-3 px-4 whitespace-nowrap">Goobta</th>
                        <th className="py-3 px-4 whitespace-nowrap">Shaqada</th>
                        <th className="py-3 px-4 whitespace-nowrap">Taleefanka</th>
                        <th className="py-3 px-4 whitespace-nowrap">WhatsApp</th>
                        <th className="py-3 px-4">Faahfaahin kooban</th>
                        <th className="py-3 px-4 whitespace-nowrap">Xaaladda</th>
                        <th className="py-3 px-4 text-right print:hidden">Tirtir</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant text-xs">
                      {filteredOrders.map((order) => (
                        <tr key={order.id} className="align-top hover:bg-surface/60">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-mono font-semibold text-primary tabular-nums">
                                {order.orderCode}
                              </span>
                              <span className="text-[11px] text-on-surface-variant tabular-nums">
                                {formatDateTime(order.createdAtMs)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 min-w-[140px]">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold text-on-surface text-sm">
                                {order.customerName}
                              </span>
                              {order.companyName && (
                                <span className="text-[11px] text-on-surface-variant">
                                  {order.companyName}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 min-w-[110px] text-on-surface">
                            {order.location}
                          </td>
                          <td className="py-3.5 px-4 min-w-[160px]">
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold text-on-surface">
                                {order.serviceName}
                              </span>
                              <span className="font-mono text-primary font-semibold tabular-nums">
                                ${order.totalPrice}
                                {order.speedTier === 'degdeg' ? ' · Degdeg' : ''}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <a
                              href={buildDialHref(order.phone)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-surface border border-outline-variant text-on-surface font-mono font-medium hover:border-primary hover:text-primary transition-colors"
                              title="Wac lambarka taleefanka"
                            >
                              <Phone className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                              <span>{order.phone}</span>
                            </a>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <a
                              href={buildWhatsAppHref(
                                order.whatsapp,
                                order.orderCode,
                                order.customerName,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-secondary-container text-on-secondary-container font-mono font-medium hover:bg-primary hover:text-on-primary transition-colors"
                              title="Fariin ugu dir WhatsApp"
                            >
                              <span>{order.whatsapp}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                          </td>
                          <td className="py-3.5 px-4 max-w-[240px]">
                            <p
                              className={`text-on-surface leading-relaxed ${
                                expandedBriefId === order.id ? '' : 'line-clamp-2'
                              }`}
                            >
                              {order.brief}
                            </p>
                            {order.brief.length > 75 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedBriefId((prev) =>
                                    prev === order.id ? null : order.id,
                                  )
                                }
                                className="mt-1 text-[11px] font-semibold text-primary hover:underline print:hidden"
                              >
                                {expandedBriefId === order.id ? 'Yaree' : 'Akhri dhammaan'}
                              </button>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <select
                              aria-label={`Xaaladda ${order.orderCode}`}
                              value={order.status}
                              onChange={(e) =>
                                void handleOrderStatusChange(
                                  order.id,
                                  e.target.value as OrderStatus,
                                )
                              }
                              className="px-2.5 py-1.5 rounded-md bg-surface border border-outline-variant text-xs font-semibold text-on-surface focus:border-primary focus:outline-none"
                            >
                              <option value="cusub">Cusub</option>
                              <option value="socda">Socda</option>
                              <option value="dib_u_eegis">Dib-u-eegis</option>
                              <option value="dhammaaday">Dhammaaday</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap print:hidden">
                            {confirmDeleteOrderId === order.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteOrder(order.id)}
                                  className="px-2 py-1 rounded bg-error text-on-error text-[11px] font-semibold"
                                >
                                  Hubi
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteOrderId(null)}
                                  className="px-2 py-1 rounded bg-surface border border-outline-variant text-[11px] font-semibold text-on-surface"
                                >
                                  Maya
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleDeleteOrder(order.id)}
                                aria-label={`Tirtir ${order.orderCode}`}
                                className="inline-flex items-center justify-center w-8 h-8 rounded-md text-on-surface-variant hover:bg-error-container hover:text-on-error-container transition-colors"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile & Tablet Cards */}
                <div className="lg:hidden divide-y divide-outline-variant">
                  {filteredOrders.map((order) => (
                    <article key={order.id} className="p-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-col">
                          <span className="font-mono text-xs font-semibold text-primary tabular-nums">
                            {order.orderCode} · {formatDateTime(order.createdAtMs)}
                          </span>
                          <h3 className="font-headline text-base font-bold text-on-surface">
                            {order.customerName}
                          </h3>
                          <span className="text-xs text-on-surface-variant">
                            Goobta: {order.location}
                          </span>
                        </div>
                        <span className="font-mono text-sm font-bold text-primary tabular-nums">
                          ${order.totalPrice}
                        </span>
                      </div>

                      <div className="text-xs font-semibold text-on-surface">
                        Shaqada: {order.serviceName}
                      </div>

                      <p className="text-xs text-on-surface-variant leading-relaxed bg-surface p-3 rounded-lg border border-outline-variant">
                        {order.brief}
                      </p>

                      <div className="grid grid-cols-2 gap-2">
                        <a
                          href={buildDialHref(order.phone)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-md bg-surface border border-outline-variant text-xs font-semibold text-on-surface hover:border-primary min-h-[42px]"
                        >
                          <Phone className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                          <span className="truncate">Wac: {order.phone}</span>
                        </a>
                        <a
                          href={buildWhatsAppHref(
                            order.whatsapp,
                            order.orderCode,
                            order.customerName,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-md bg-secondary-container text-on-secondary-container text-xs font-semibold hover:bg-primary hover:text-on-primary min-h-[42px]"
                        >
                          <span className="truncate">WhatsApp</span>
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <select
                          aria-label={`Xaaladda ${order.orderCode}`}
                          value={order.status}
                          onChange={(e) =>
                            void handleOrderStatusChange(
                              order.id,
                              e.target.value as OrderStatus,
                            )
                          }
                          className="px-3 py-2 rounded-md bg-surface border border-outline-variant text-xs font-semibold text-on-surface"
                        >
                          <option value="cusub">Cusub</option>
                          <option value="socda">Socda</option>
                          <option value="dib_u_eegis">Dib-u-eegis</option>
                          <option value="dhammaaday">Dhammaaday</option>
                        </select>
                        {confirmDeleteOrderId === order.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDeleteOrder(order.id)}
                              className="px-3 py-1.5 rounded-md bg-error text-on-error text-xs font-semibold"
                            >
                              Hubi tirtiridda
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOrderId(null)}
                              className="px-3 py-1.5 rounded-md bg-surface border border-outline-variant text-xs font-semibold text-on-surface"
                            >
                              Maya
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleDeleteOrder(order.id)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-md text-xs font-semibold text-error hover:bg-error-container"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Tirtir</span>
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 2: MAAMULKA SHAQOOYINKA (Add / Edit / Delete + Photo Upload) */}
        {activeTab === 'shaqooyinka' && (
          <section className="flex flex-col gap-6">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-headline text-lg font-bold text-on-surface">
                  Maamulka Shaqooyinka &amp; Sawirrada
                </h2>
                <p className="text-xs sm:text-sm text-on-surface-variant">
                  Ku dar shaqo cusub oo leh sawir, wax ka beddel kuwa jira, ama tirtir shaqo.
                </p>
              </div>
              <button
                type="button"
                onClick={openNewJobForm}
                className="whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors min-h-[44px]"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Ku dar shaqo cusub</span>
              </button>
            </div>

            {jobFormError && !showJobForm && (
              <p
                role="alert"
                className="p-3.5 rounded-md bg-error-container text-on-error-container text-sm font-medium"
              >
                {jobFormError}
              </p>
            )}

            {showJobForm && (
              <form
                ref={jobFormRef}
                onSubmit={handleSaveJob}
                className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 sm:p-6 flex flex-col gap-4 scroll-mt-20"
              >
                <div className="flex items-center justify-between pb-3 border-b border-outline-variant">
                  <h3 className="font-headline text-lg sm:text-xl font-bold text-on-surface">
                    {editingService ? `Wax ka Beddel: ${editingService.title}` : 'Ku Dar Shaqo Cusub'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowJobForm(false)}
                    className="text-sm font-semibold text-on-surface-variant hover:text-on-surface transition-colors px-2 py-1"
                  >
                    Ka Noqo
                  </button>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-on-surface">
                    Cinwaanka Shaqada
                  </span>
                  <input
                    type="text"
                    required
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Tusaale: Naqshadeeye Garaafika ah"
                    className="px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none min-h-[44px]"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-on-surface">
                    Shirkadda / Qaybta
                  </span>
                  <input
                    type="text"
                    required
                    value={jobSubtitle}
                    onChange={(e) => setJobSubtitle(e.target.value)}
                    placeholder="Tusaale: Hilaac Media"
                    className="px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none min-h-[44px]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="admin-job-category-select"
                        className="text-sm font-semibold text-on-surface"
                      >
                        Qaybta Shaqada
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setJobFormError(null);
                          setAddingCustomCategory((prev) => !prev);
                          setCustomCategoryInput('');
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{addingCustomCategory ? 'Xir' : 'Ku dar qayb'}</span>
                      </button>
                    </div>
                    <select
                      id="admin-job-category-select"
                      value={addingCustomCategory ? '__custom__' : jobCategoryLabel}
                      onChange={(e) => handleSelectCategoryLabel(e.target.value)}
                      className="px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none min-h-[44px]"
                    >
                      {allCategoryOptions.map((catLabel) => (
                        <option key={catLabel} value={catLabel}>
                          {catLabel}
                        </option>
                      ))}
                      <option value="__custom__">+ Ku dar qayb cusub...</option>
                    </select>

                    {addingCustomCategory && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={customCategoryInput}
                          onChange={(e) => setCustomCategoryInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleConfirmCustomCategory();
                            }
                          }}
                          placeholder="Geli qayb cusub (tusaale: Teknoolojiyad)"
                          maxLength={60}
                          autoFocus
                          className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-surface-container-lowest border border-primary text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none min-h-[40px]"
                        />
                        <button
                          type="button"
                          onClick={handleConfirmCustomCategory}
                          className="shrink-0 px-3.5 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors min-h-[40px]"
                        >
                          Ku dar
                        </button>
                      </div>
                    )}
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-sm font-semibold text-on-surface">
                      Nooca Shaqada
                    </span>
                    <select
                      value={jobDuration}
                      onChange={(e) => setJobDuration(e.target.value)}
                      className="px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface focus:border-primary focus:outline-none min-h-[44px]"
                    >
                      {!JOB_TYPE_OPTIONS.includes(jobDuration) && jobDuration.trim() && (
                        <option value={jobDuration}>{jobDuration}</option>
                      )}
                      {JOB_TYPE_OPTIONS.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-on-surface">
                    Goobta Shaqada
                  </span>
                  <input
                    type="text"
                    required
                    value={jobExpert}
                    onChange={(e) => setJobExpert(e.target.value)}
                    placeholder="Tusaale: Muqdisho · Taleex"
                    className="px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none min-h-[44px]"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-on-surface">
                    Faahfaahinta Shaqada
                  </span>
                  <textarea
                    rows={4}
                    required
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    placeholder="Sharax waxa uu qabanayo qofka shaqadan hela..."
                    className="px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-sm font-semibold text-on-surface">
                    Shuruudaha (Halkii sadarba hal shuruud)
                  </span>
                  <textarea
                    rows={3}
                    value={jobDeliverables}
                    onChange={(e) => setJobDeliverables(e.target.value)}
                    placeholder={'Khibrad ugu yaraan 1 sano ah\nWaqti dhowris iyo daacadnimo'}
                    className="px-3.5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none"
                  />
                </label>

                {/* Image Picker: Phone Upload, Preset Thumbnails, or HTTPS Link */}
                <div className="flex flex-col gap-3 p-4 rounded-xl bg-surface border border-outline-variant">
                  <span className="text-sm font-semibold text-on-surface">
                    Sawirka Shaqada (Ka soo qaad taleefankaaga, dooro mid, ama geli link)
                  </span>

                  <div className="flex flex-wrap items-center gap-3">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs sm:text-sm font-semibold text-on-surface hover:border-primary transition-colors min-h-[42px]">
                      <ImagePlus className="w-4 h-4 text-primary" aria-hidden="true" />
                      <span>
                        {uploadingImage ? 'Waa la soo gelinayaa...' : 'Ka Soo Qaad Taleefankaaga'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploadingImage}
                        onChange={(e) => void handleImageUpload(e)}
                        className="sr-only"
                      />
                    </label>
                    {jobImageUrl && (
                      <button
                        type="button"
                        onClick={() => setJobImageUrl('')}
                        className="px-3 py-2 rounded-lg text-xs font-semibold text-error hover:bg-error-container transition-colors"
                      >
                        Ka saar sawirka
                      </button>
                    )}
                  </div>

                  {jobImageUrl && (
                    <AdminServiceThumb
                      imageUrl={jobImageUrl}
                      alt={jobTitle || 'Sawirka shaqada'}
                      containerClass="w-full max-w-[260px] rounded-lg bg-surface-container-low border border-outline-variant overflow-hidden"
                      imgClass="w-full h-32 object-cover block"
                    />
                  )}

                  <div className="flex items-center gap-2.5 overflow-x-auto py-1">
                    {PRESET_JOB_IMAGES.map((preset) => {
                      const isSelected = jobImageUrl === preset.url;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setJobImageUrl(preset.url)}
                          title={preset.label}
                          aria-label={`Dooro sawirka ${preset.label}`}
                          className={`relative shrink-0 w-24 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                            isSelected
                              ? 'border-primary ring-2 ring-primary/25'
                              : 'border-outline-variant hover:border-primary/60'
                          }`}
                        >
                          <img
                            src={preset.url}
                            alt={preset.label}
                            className="w-full h-full object-cover block"
                          />
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="url"
                    value={jobImageUrl.startsWith('/') ? '' : jobImageUrl}
                    onChange={(e) => setJobImageUrl(e.target.value)}
                    placeholder="Ama geli link sawir (https://...)"
                    className="w-full px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none min-h-[40px]"
                  />
                </div>

                {jobFormError && (
                  <p
                    role="alert"
                    className="p-3 rounded-lg bg-error-container text-on-error-container text-xs font-medium"
                  >
                    {jobFormError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-3 pt-2 pb-10 sm:pb-2">
                  <button
                    type="button"
                    onClick={() => setShowJobForm(false)}
                    className="px-4 py-2.5 rounded-lg bg-surface border border-outline-variant text-sm font-semibold text-on-surface hover:border-primary transition-colors min-h-[44px]"
                  >
                    Ka Noqo
                  </button>
                  <button
                    type="submit"
                    disabled={savingJob || uploadingImage}
                    className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-60 transition-colors min-h-[44px]"
                  >
                    {savingJob
                      ? 'Waa la kaydinayaa...'
                      : editingService
                        ? 'Kaydi Isbeddelka'
                        : 'Kaydi Shaqada'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {services.map((svc) => (
                <article
                  key={svc.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col justify-between"
                >
                  <div className="flex flex-col">
                    {svc.imageUrl ? (
                      <AdminServiceThumb
                        imageUrl={svc.imageUrl}
                        alt={svc.title}
                        emptyLabel="Sawir la’aan"
                        containerClass="w-full bg-surface-container-low border-b border-outline-variant overflow-hidden"
                        imgClass="w-full h-auto block"
                      />
                    ) : (
                      <div className="w-full py-10 bg-surface-container-low border-b border-outline-variant flex items-center justify-center text-xs text-on-surface-variant">
                        Sawir la’aan
                      </div>
                    )}
                    <div className="p-5 flex flex-col gap-2">
                      <div className="flex items-center justify-between text-xs text-on-surface-variant">
                        <span>{svc.categoryLabel} · {svc.durationDays}</span>
                        <span className="font-mono font-semibold text-primary tabular-nums">
                          ${svc.price}
                        </span>
                      </div>
                      <h3 className="font-headline text-base font-bold text-on-surface">
                        {svc.title}
                      </h3>
                      <p className="text-xs font-medium text-on-surface-variant">
                        {svc.subtitle}
                        {svc.expertName ? ` · ${svc.expertName}` : ''}
                      </p>
                      <p className="text-xs text-on-surface-variant line-clamp-2">
                        {svc.description}
                      </p>
                    </div>
                  </div>

                  <footer className="px-5 py-3 border-t border-outline-variant bg-surface/60 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEditJobForm(svc)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-on-surface hover:border-primary hover:text-primary"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Wax ka badal</span>
                    </button>
                    {confirmDeleteJobId === svc.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDeleteJob(svc)}
                          className="px-2.5 py-1.5 rounded-md bg-error text-on-error text-xs font-semibold"
                        >
                          Hubi
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteJobId(null)}
                          className="px-2.5 py-1.5 rounded-md bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-on-surface"
                        >
                          Maya
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleDeleteJob(svc)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-error hover:bg-error-container"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tirtir</span>
                      </button>
                    )}
                  </footer>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: TELEGRAM BOT (Conflict Protection & Connection Readiness) */}
        {activeTab === 'telegram' && (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-xl p-5 sm:p-6 flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-outline-variant">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-lg font-bold text-on-surface flex items-center gap-2">
                  <Send className="w-5 h-5 text-primary" aria-hidden="true" />
                  <span>Xiriirka Telegram Bot &amp; Ilaalinta Iska Hor Imaanshaha</span>
                </h2>
                <p className="text-xs sm:text-sm text-on-surface-variant">
                  Nidaamku wuxuu diyaar u yahay inuu dalabyada cusub toos ugu soo diro Telegram isagoon khalkhal gelin kaydka, sawirrada, ama foomamka.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary-container text-on-secondary-container text-xs font-semibold shrink-0 self-start sm:self-auto">
                <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Ilaalinta 409 waa firfircoon tahay</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-lg bg-surface border border-outline-variant flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant">TELEGRAM_BOT_TOKEN</span>
                <span
                  className={`text-sm font-bold ${
                    telegramStatus?.tokenConfigured ? 'text-primary' : 'text-on-surface'
                  }`}
                >
                  {telegramStatus?.tokenConfigured ? 'Diyaar (Waa ku jiraa)' : 'Weli lama gelin'}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-surface border border-outline-variant flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant">TELEGRAM_CHAT_ID</span>
                <span
                  className={`text-sm font-bold ${
                    telegramStatus?.chatIdConfigured ? 'text-primary' : 'text-on-surface'
                  }`}
                >
                  {telegramStatus?.chatIdConfigured ? 'Diyaar (Waa ku jiraa)' : 'Weli lama gelin'}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-surface border border-outline-variant flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant">TELEGRAM_WEBHOOK_SECRET</span>
                <span
                  className={`text-sm font-bold ${
                    telegramStatus?.webhookSecretConfigured ? 'text-primary' : 'text-on-surface'
                  }`}
                >
                  {telegramStatus?.webhookSecretConfigured ? 'Diyaar (Waa ku jiraa)' : 'Ikhtiyaari / Ma jiro'}
                </span>
              </div>
              <div className="p-3.5 rounded-lg bg-surface border border-outline-variant flex flex-col gap-1">
                <span className="text-xs text-on-surface-variant">Habka Shaqada</span>
                <span className="text-sm font-bold text-primary">
                  Webhook + SendMessage (Polling la’aan)
                </span>
              </div>
            </div>

            <div className="bg-surface border border-outline-variant rounded-xl p-4 flex flex-col gap-2">
              <h3 className="text-sm font-bold text-on-surface">
                Waxyaabaha laga ilaaliyey iska hor imaanshaha:
              </h3>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-on-surface-variant">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Ma jiro getUpdates polling — xiriirka Dev iyo Shared isma qabsan doonaan (409 ma dhacayo).</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Dalab kasta hal mar keliya ayaa loo diraa Telegram si looga fogaado fariimo soo noqnoqda.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Haddii Telegram gaabiyo ama go’o, dalabka macmiilka iyo Diwaanku weli si caadi ah ayay u shaqeynayaan.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Furaha Bot-ka wuxuu ku egyahay server-ka (Secrets), marnaba laguma muujiyo bogga.</span>
                </li>
              </ul>
            </div>

            {telegramError && (
              <p
                role="alert"
                className="p-3 rounded-md bg-error-container text-on-error-container text-xs sm:text-sm font-medium"
              >
                {telegramError}
              </p>
            )}

            {telegramNotice && (
              <p className="p-3 rounded-md bg-secondary-container text-on-secondary-container text-xs sm:text-sm font-medium">
                {telegramNotice}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={telegramBusy}
                onClick={() => void handleTestTelegram()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-primary text-on-primary text-xs sm:text-sm font-semibold hover:bg-primary-container disabled:opacity-60 transition-colors min-h-[42px]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{telegramBusy ? 'Waa la hubinayaa...' : 'Tijaabi Xiriirka Telegram'}</span>
              </button>

              <button
                type="button"
                disabled={telegramBusy}
                onClick={() => void handleSyncTelegramWebhook()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-surface border border-outline-variant text-xs sm:text-sm font-semibold text-on-surface hover:border-primary hover:text-primary disabled:opacity-60 transition-colors min-h-[42px]"
              >
                <ShieldCheck className="w-4 h-4 text-primary" aria-hidden="true" />
                <span>Diyaari Webhook (Iska ilaali 409)</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
