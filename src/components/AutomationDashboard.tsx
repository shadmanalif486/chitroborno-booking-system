import React, { useState, useEffect, useMemo } from 'react';
import { 
  Send, 
  Clock, 
  CheckCircle2, 
  CheckCheck,
  XCircle, 
  AlertCircle, 
  RefreshCw, 
  Play, 
  Database,
  Search,
  Sparkles,
  FileText,
  Copy,
  Check,
  Zap,
  MessageSquare,
  Edit3,
  RotateCcw,
  Save,
  Info,
  Trash2,
  Users,
  Megaphone,
  CheckSquare,
  Square,
  Filter,
  Coins
} from 'lucide-react';
import { StorageService } from '../../services/storageService';
import { 
  buildDailyAutomationQueue, 
  generateWhatsAppUrl, 
  generateChitrobornoWhatsAppUrl,
  CHITROBORNO_DEFAULT_WHATSAPP,
  DEFAULT_TEMPLATES, 
  renderTemplate,
  calculateSmsParts,
  calculateSmsCost,
  DEFAULT_AUTOMAS_RATE_PER_SMS
} from '../../services/automationUtils';
import { BookingData, WorkerAssignment, User, AutomationQueueItem, MessageLog } from '../../types';

interface AutomationDashboardProps {
  onSelectBooking?: (booking: BookingData) => void;
}

const VARIABLE_DESCRIPTIONS: Record<string, string> = {
  '{clientName}': 'ক্লায়েন্টের নাম',
  '{eventTitle}': 'ইভেন্টের নাম',
  '{eventDate}': 'ইভেন্টের তারিখ',
  '{eventLocation}': 'লোকেশন',
  '{dueAmount}': 'বকেয়া টাকা',
  '{workerName}': 'ক্রুর নাম',
  '{todayDate}': 'আজকের তারিখ',
  '{tomorrowEventsCount}': 'কালকের ইভেন্ট সংখ্যা',
  '{tenDaysEventsCount}': '১০ দিন বাকি ইভেন্ট',
  '{anniversaryCount}': 'অ্যানিভার্সারি সংখ্যা',
  '{crewDutyCount}': 'ক্রু ডিউটি সংখ্যা',
  '{chitrobornoPhone}': 'চিত্রবর্ণ হটলাইন (01779491166)',
  '{chitrobornoWhatsApp}': 'চিত্রবর্ণ হোয়াটসঅ্যাপ (01779491166)'
};

export const AutomationDashboard: React.FC<AutomationDashboardProps> = ({ onSelectBooking }) => {
  const [activeTab, setActiveTab] = useState<'today_queue' | 'all_clients' | 'quick_send' | 'logs' | 'templates'>('today_queue');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [runningJob, setRunningJob] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  // Broadcast to All Clients State
  const [broadcastMessage, setBroadcastMessage] = useState(
    'প্রিয় {clientName}, চিত্রবর্ণ পরিবারের সাথে থাকার জন্য আন্তরিক ধন্যবাদ। যেকোনো বিশেষ আয়োজনে স্মৃতি ধরে রাখতে আমরা প্রস্তুত: 01779491166 - চিত্রবর্ণ'
  );
  const [selectedClientPhones, setSelectedClientPhones] = useState<Set<string>>(new Set());
  const [clientSearch, setClientSearch] = useState('');
  const [clientFilterCategory, setClientFilterCategory] = useState<'all' | 'valid' | 'has_event'>('all');
  const [extraPhoneNumbers, setExtraPhoneNumbers] = useState('');
  const [showExtraNumbers, setShowExtraNumbers] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [broadcastProgress, setBroadcastProgress] = useState<{ total: number; current: number; sent: number; failed: number } | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [broadcastResultSummary, setBroadcastResultSummary] = useState<{ total: number; sent: number; failed: number } | null>(null);

  // Automas Cost Rate Modal State
  const [showRateModal, setShowRateModal] = useState(false);
  const [rateInput, setRateInput] = useState('0.35');
  const [savingRate, setSavingRate] = useState(false);

  // Template Editing State
  const [customTemplates, setCustomTemplates] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('chitroborno_custom_templates');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.worker_1_day && parsed.worker_1_day.includes('ফুল গিয়ার')) {
          delete parsed.worker_1_day;
          localStorage.setItem('chitroborno_custom_templates', JSON.stringify(parsed));
        }
        if (parsed.client_1_month && parsed.client_1_month.includes('{eventTitle}')) {
          delete parsed.client_1_month;
          localStorage.setItem('chitroborno_custom_templates', JSON.stringify(parsed));
        }
        if (parsed.client_6_months && parsed.client_6_months.includes('{eventTitle}')) {
          delete parsed.client_6_months;
          localStorage.setItem('chitroborno_custom_templates', JSON.stringify(parsed));
        }
        return parsed;
      }
    } catch {}
    return {};
  });
  const [editingTemplateKey, setEditingTemplateKey] = useState<string | null>(null);
  const [templateDraftText, setTemplateDraftText] = useState('');
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Quick Direct SMS / WhatsApp State
  const [directPhone, setDirectPhone] = useState('');
  const [directName, setDirectName] = useState('');
  const [directRole, setDirectRole] = useState<'client' | 'worker' | 'admin'>('client');
  const [directMessage, setDirectMessage] = useState('');
  const [directSending, setDirectSending] = useState(false);
  const [logFilter, setLogFilter] = useState<'all' | 'automas_sent' | 'today' | 'failed'>('automas_sent');

  // Data
  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [assignments, setAssignments] = useState<WorkerAssignment[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [queue, setQueue] = useState<AutomationQueueItem[]>([]);
  const [serverStatus, setServerStatus] = useState<{ today: string; logsCount: number; dbStatus: string } | null>(null);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const sampleVars = useMemo(() => ({
    clientName: 'সাদমান আলিফ',
    eventTitle: 'Wedding (Premium)',
    eventDate: todayStr,
    eventLocation: 'গুলশান ক্লাব, ঢাকা',
    dueAmount: '২৫,০০০',
    workerName: 'আরিফ আহমেদ',
    todayDate: todayStr,
    tomorrowEventsCount: 2,
    tenDaysEventsCount: 3,
    anniversaryCount: 1,
    crewDutyCount: 4,
    milestoneCount: 2
  }), [todayStr]);

  const loadData = async (templatesToUse = customTemplates) => {
    setLoading(true);
    try {
      const [fetchedBookings, fetchedAssignments, fetchedUsers] = await Promise.all([
        StorageService.fetchBookings(),
        StorageService.fetchAssignments(),
        StorageService.fetchUsers()
      ]);

      setBookings(fetchedBookings);
      setAssignments(fetchedAssignments);
      setUsers(fetchedUsers);

      // Fetch server templates
      let mergedTemplates = { ...templatesToUse };
      try {
        const tplRes = await fetch('/api/automation/templates');
        if (tplRes.ok) {
          const tplData = await tplRes.json();
          if (tplData.success && tplData.templates) {
            mergedTemplates = { ...tplData.templates, ...templatesToUse };
            setCustomTemplates(mergedTemplates);
            localStorage.setItem('chitroborno_custom_templates', JSON.stringify(mergedTemplates));
          }
        }
      } catch (e) {
        console.warn('Could not fetch server templates:', e);
      }

      const dailyQueue = buildDailyAutomationQueue(
        fetchedBookings,
        fetchedAssignments,
        fetchedUsers,
        todayStr,
        mergedTemplates
      );
      setQueue(dailyQueue);

      try {
        const res = await fetch('/api/automation/status');
        if (res.ok) {
          const statusData = await res.json();
          setServerStatus(statusData);
          if (Array.isArray(statusData.logs)) {
            setLogs(statusData.logs);
          }
        }
      } catch (err) {
        console.warn('Could not fetch server automation status:', err);
      }
    } catch (error) {
      console.error('Error loading automation data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunDailyJobNow = async () => {
    setRunningJob(true);
    setStatusMessage({ type: 'info', text: 'অটোমেশন রান হচ্ছে...' });
    try {
      const res = await fetch('/api/automation/run-daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();
      if (data.success) {
        if (data.totalUpdatesToday === 0 || (data.sentCount === 0 && data.skippedCount === 0)) {
          setStatusMessage({
            type: 'info',
            text: 'আজকের জন্য কোনো ইভেন্ট আপডেট নেই (০টি)। অ্যাডমিনকে কোনো SMS পাঠানো হয়নি।'
          });
        } else {
          const adminNote = data.adminSummarySent ? ' (অ্যাডমিন SMS সহ)' : '';
          setStatusMessage({
            type: 'success',
            text: `সম্পন্ন! পাঠানো হয়েছে: ${data.sentCount}টি${adminNote}, স্কিপ: ${data.skippedCount}টি।`
          });
        }
        await loadData();
      } else {
        setStatusMessage({ type: 'error', text: `ব্যর্থ: ${data.error || 'সমস্যা হয়েছে'}` });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `ত্রুটি: ${err.message}` });
    } finally {
      setRunningJob(false);
    }
  };

  const handleSendSingleSms = async (item: AutomationQueueItem) => {
    setActionLoadingId(item.id);
    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientPhone: item.recipientPhone,
          message: item.messageDraft,
          bookingId: item.bookingId,
          recipientName: item.recipientName,
          recipientRole: item.recipientRole,
          messageType: item.type,
          channel: 'sms'
        })
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage({
          type: 'success',
          text: `SMS পাঠানো হয়েছে: ${item.recipientName}`
        });
        await loadData();
      } else {
        setStatusMessage({
          type: 'error',
          text: `SMS পাঠানো যায়নি: ${data.error || 'সমস্যা'}`
        });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `সংযোগ সমস্যা: ${err.message}` });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenWhatsApp = (item: AutomationQueueItem) => {
    const url = item.whatsappUrl || generateWhatsAppUrl(item.recipientPhone, item.messageDraft);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSendDirectSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directPhone.trim() || !directMessage.trim()) {
      setStatusMessage({ type: 'error', text: 'ফোন নম্বর ও মেসেজ পূরণ করুন।' });
      return;
    }
    setDirectSending(true);
    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientPhone: directPhone.trim(),
          message: directMessage.trim(),
          recipientName: directName.trim() || 'Direct Recipient',
          recipientRole: directRole,
          messageType: 'direct_admin_sms',
          channel: 'sms'
        })
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage({
          type: 'success',
          text: `SMS সফল: ${directPhone}`
        });
        setDirectMessage('');
        setDirectPhone('');
        setDirectName('');
        await loadData();
        setActiveTab('logs');
      } else {
        setStatusMessage({
          type: 'error',
          text: `ব্যর্থ: ${data.error || 'অজানা ত্রুটি'}`
        });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `সংযোগ সমস্যা: ${err.message}` });
    } finally {
      setDirectSending(false);
    }
  };

  const handleOpenDirectWhatsApp = () => {
    if (!directPhone.trim() || !directMessage.trim()) {
      setStatusMessage({ type: 'error', text: 'ফোন নম্বর ও মেসেজ পূরণ করুন।' });
      return;
    }
    const url = generateWhatsAppUrl(directPhone.trim(), directMessage.trim());
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Template Editing Handlers
  const handleStartEditTemplate = (key: string) => {
    const currentText = customTemplates[key] || DEFAULT_TEMPLATES[key as keyof typeof DEFAULT_TEMPLATES]?.templateText || '';
    setEditingTemplateKey(key);
    setTemplateDraftText(currentText);
  };

  const handleCancelEditTemplate = () => {
    setEditingTemplateKey(null);
    setTemplateDraftText('');
  };

  const handleInsertVariable = (variable: string) => {
    setTemplateDraftText(prev => prev + (prev.endsWith(' ') || prev.length === 0 ? '' : ' ') + variable);
  };

  const handleSaveTemplate = async (key: string) => {
    if (!templateDraftText.trim()) {
      setStatusMessage({ type: 'error', text: 'টেমপ্লেট খালি রাখা যাবে না।' });
      return;
    }

    setSavingTemplate(true);
    const updated = { ...customTemplates, [key]: templateDraftText.trim() };
    setCustomTemplates(updated);
    localStorage.setItem('chitroborno_custom_templates', JSON.stringify(updated));

    try {
      // 1. Save to backend API
      await fetch('/api/automation/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: key,
          templateText: templateDraftText.trim()
        })
      });

      // 2. Save via StorageService
      const def = DEFAULT_TEMPLATES[key as keyof typeof DEFAULT_TEMPLATES];
      if (def) {
        await StorageService.saveMessageTemplate({
          id: key,
          title: def.title,
          category: def.category,
          channel: 'sms',
          templateText: templateDraftText.trim(),
          variables: def.variables
        });
      }

      // 3. Immediately recompute daily queue
      const updatedQueue = buildDailyAutomationQueue(
        bookings,
        assignments,
        users,
        todayStr,
        updated
      );
      setQueue(updatedQueue);

      setStatusMessage({ type: 'success', text: 'টেমপ্লেট সফলভাবে আপডেট ও সেভ হয়েছে!' });
      setEditingTemplateKey(null);
    } catch (e: any) {
      setStatusMessage({ type: 'error', text: `টেমপ্লেট সেভ ত্রুটি: ${e.message}` });
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleResetTemplate = async (key: string) => {
    const def = DEFAULT_TEMPLATES[key as keyof typeof DEFAULT_TEMPLATES];
    if (!def) return;

    setSavingTemplate(true);
    const updated = { ...customTemplates };
    delete updated[key];
    setCustomTemplates(updated);
    localStorage.setItem('chitroborno_custom_templates', JSON.stringify(updated));

    try {
      await fetch('/api/automation/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: key,
          templateText: def.templateText
        })
      });

      const updatedQueue = buildDailyAutomationQueue(
        bookings,
        assignments,
        users,
        todayStr,
        updated
      );
      setQueue(updatedQueue);

      setTemplateDraftText(def.templateText);
      setStatusMessage({ type: 'info', text: 'টেমপ্লেট ডিফল্ট অবস্থায় ফিরিয়ে আনা হয়েছে।' });
      setEditingTemplateKey(null);
    } catch (e: any) {
      setStatusMessage({ type: 'error', text: `রিসেট সমস্যা: ${e.message}` });
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleUpdateRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(rateInput);
    if (isNaN(num) || num <= 0) {
      setStatusMessage({ type: 'error', text: 'অনুগ্রহ করে সঠিক রেট লিখুন (যেমন: 0.35)' });
      return;
    }
    setSavingRate(true);
    try {
      const res = await fetch('/api/automation/rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ratePerSms: num })
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage({ type: 'success', text: data.message });
        setShowRateModal(false);
        await loadData();
      } else {
        setStatusMessage({ type: 'error', text: data.error || 'রেট আপডেট ব্যর্থ হয়েছে' });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err.message });
    } finally {
      setSavingRate(false);
    }
  };

  // Preset Broadcast Templates
  const BROADCAST_PRESETS = [
    {
      id: 'thanks_general',
      label: '🌟 ধন্যবাদ ও স্মৃতিচারণ',
      text: 'প্রিয় {clientName}, চিত্রবর্ণ পরিবারের সাথে থাকার জন্য আন্তরিক ধন্যবাদ। আপনার যেকোনো বিশেষ আয়োজনে স্মৃতি ধরে রাখতে আমরা প্রস্তুত: 01779491166 - চিত্রবর্ণ'
    },
    {
      id: 'eid_wishes',
      label: '🌙 উৎসব ও ঈদের শুভেচ্ছা',
      text: 'চিত্রবর্ণের পক্ষ থেকে আপনাকে ও আপনার পরিবারকে জানাই আন্তরিক শুভেচ্ছা ও ভালোবাসা। সুন্দর ও আনন্দময় কাটুক প্রতিটি মুহূর্ত! - চিত্রবর্ণ'
    },
    {
      id: 'special_offer',
      label: '🏷️ স্পেশাল অফার ও ছাড়',
      text: 'প্রিয় {clientName}, চিত্রবর্ণে শুরু হয়েছে স্পেশাল অফার! যেকোনো ইভেন্ট ফটোগ্রাফি ও সিনেমাটোগ্রাফি বুকিংয়ে পাচ্ছেন আকর্ষণীয় ছাড়। কল/WhatsApp: 01779491166 - চিত্রবর্ণ'
    },
    {
      id: 'notice',
      label: '📢 অফিসিয়াল নোটিশ / যোগাযোগ',
      text: 'সম্মানিত গ্রাহক, চিত্রবর্ণের অফিসিয়াল কার্যক্রম ও নতুন ইভেন্ট বুকিং সংক্রান্ত তথ্যের জন্য ভিজিট করুন chitroborno.online অথবা যোগাযোগ করুন: 01779491166'
    }
  ];

  // Deduplicated clients extracted from Bookings and Users
  const clientList = useMemo(() => {
    const map = new Map<string, {
      id: string;
      phone: string;
      rawPhone: string;
      name: string;
      bookingCount: number;
      lastEventTitle?: string;
      lastEventDate?: string;
      status?: string;
      isValidPhone: boolean;
      source: 'booking' | 'user';
    }>();

    // 1. Process Bookings
    bookings.forEach(b => {
      const raw = (b.clientPhone || '').trim();
      if (!raw) return;

      // Convert Bangla digits to English
      let digits = raw.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
      digits = digits.replace(/[^\d]/g, '');
      if (digits.startsWith('8801') && digits.length === 13) {
        digits = digits.substring(2);
      } else if (digits.startsWith('88') && digits.length === 13) {
        digits = digits.substring(2);
      }

      const isValid = digits.length === 11 && digits.startsWith('01');
      const key = digits || raw;

      const existing = map.get(key);
      const eventDate = b.weddingDate || b.bookingDate || b.submissionDate || '';
      const eventTitle = b.weddingDate ? 'Wedding' : (b.packageName || 'Booking');

      if (!existing) {
        map.set(key, {
          id: b.id || key,
          phone: digits || raw,
          rawPhone: raw,
          name: b.clientName || 'ক্লায়েন্ট',
          bookingCount: 1,
          lastEventTitle: eventTitle,
          lastEventDate: eventDate,
          status: b.status,
          isValidPhone: isValid,
          source: 'booking'
        });
      } else {
        existing.bookingCount += 1;
        if ((!existing.name || existing.name === 'ক্লায়েন্ট') && b.clientName) {
          existing.name = b.clientName;
        }
        if (!existing.lastEventDate && eventDate) {
          existing.lastEventDate = eventDate;
          existing.lastEventTitle = eventTitle;
        }
      }
    });

    // 2. Process Users with role 'client'
    users.forEach(u => {
      if (u.role === 'client' && u.phone) {
        const raw = u.phone.trim();
        let digits = raw.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
        digits = digits.replace(/[^\d]/g, '');
        if (digits.startsWith('8801') && digits.length === 13) {
          digits = digits.substring(2);
        } else if (digits.startsWith('88') && digits.length === 13) {
          digits = digits.substring(2);
        }
        const isValid = digits.length === 11 && digits.startsWith('01');
        const key = digits || raw;

        if (!map.has(key)) {
          map.set(key, {
            id: u.id || key,
            phone: digits || raw,
            rawPhone: raw,
            name: u.name || 'ক্লায়েন্ট',
            bookingCount: 0,
            isValidPhone: isValid,
            source: 'user'
          });
        }
      }
    });

    return Array.from(map.values());
  }, [bookings, users]);

  // Extra manual numbers entered by user
  const extraClients = useMemo(() => {
    if (!extraPhoneNumbers.trim()) return [];
    const lines = extraPhoneNumbers.split(/[\n,;]+/);
    const result: Array<{
      id: string;
      phone: string;
      rawPhone: string;
      name: string;
      bookingCount: number;
      lastEventTitle?: string;
      lastEventDate?: string;
      status?: string;
      isValidPhone: boolean;
      source: 'manual';
    }> = [];

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      let digits = trimmed.replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
      digits = digits.replace(/[^\d]/g, '');
      if (digits.startsWith('8801') && digits.length === 13) {
        digits = digits.substring(2);
      } else if (digits.startsWith('88') && digits.length === 13) {
        digits = digits.substring(2);
      }
      const isValid = digits.length === 11 && digits.startsWith('01');
      if (digits) {
        result.push({
          id: `manual-${idx}-${digits}`,
          phone: digits,
          rawPhone: trimmed,
          name: 'সম্মানিত ক্লায়েন্ট',
          bookingCount: 0,
          isValidPhone: isValid,
          source: 'manual'
        });
      }
    });
    return result;
  }, [extraPhoneNumbers]);

  const combinedClients = useMemo(() => {
    const existingPhones = new Set(clientList.map(c => c.phone));
    const dedupedExtras = extraClients.filter(e => !existingPhones.has(e.phone));
    return [...clientList, ...dedupedExtras];
  }, [clientList, extraClients]);

  // Auto-select valid phones by default when list is populated
  useEffect(() => {
    if (combinedClients.length > 0 && selectedClientPhones.size === 0) {
      const valid = new Set(combinedClients.filter(c => c.isValidPhone).map(c => c.phone));
      setSelectedClientPhones(valid);
    }
  }, [combinedClients]);

  const filteredClients = useMemo(() => {
    return combinedClients.filter(c => {
      if (clientSearch.trim()) {
        const q = clientSearch.toLowerCase();
        const matchesName = c.name.toLowerCase().includes(q);
        const matchesPhone = c.phone.includes(q) || c.rawPhone.includes(q);
        if (!matchesName && !matchesPhone) return false;
      }
      if (clientFilterCategory === 'valid' && !c.isValidPhone) return false;
      if (clientFilterCategory === 'has_event' && c.bookingCount === 0) return false;
      return true;
    });
  }, [combinedClients, clientSearch, clientFilterCategory]);

  const handleToggleClient = (phone: string) => {
    setSelectedClientPhones(prev => {
      const next = new Set(prev);
      if (next.has(phone)) {
        next.delete(phone);
      } else {
        next.add(phone);
      }
      return next;
    });
  };

  const handleSelectAllClients = () => {
    const all = new Set(filteredClients.map(c => c.phone));
    setSelectedClientPhones(all);
  };

  const handleDeselectAllClients = () => {
    setSelectedClientPhones(new Set());
  };

  const handleSelectValidClientsOnly = () => {
    const valid = new Set(filteredClients.filter(c => c.isValidPhone).map(c => c.phone));
    setSelectedClientPhones(valid);
  };

  const handleExecuteBroadcast = async () => {
    const recipientsToSend = combinedClients.filter(c => selectedClientPhones.has(c.phone));
    if (recipientsToSend.length === 0) {
      setStatusMessage({ type: 'error', text: 'কমপক্ষে একজন ক্লায়েন্ট নির্বাচন করুন।' });
      return;
    }
    if (!broadcastMessage.trim()) {
      setStatusMessage({ type: 'error', text: 'এসএমএস এর বার্তা লিখুন।' });
      return;
    }

    setShowConfirmModal(false);
    setIsBroadcasting(true);
    setBroadcastResultSummary(null);
    setBroadcastProgress({ total: recipientsToSend.length, current: 0, sent: 0, failed: 0 });

    try {
      const payloadRecipients = recipientsToSend.map(c => ({
        phone: c.phone,
        name: c.name,
        bookingId: c.id && !c.id.startsWith('manual-') ? c.id : undefined,
        eventTitle: c.lastEventTitle || ''
      }));

      const res = await fetch('/api/sms/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipients: payloadRecipients,
          message: broadcastMessage.trim(),
          messageType: 'broadcast_all_clients'
        })
      });

      const data = await res.json();
      if (data.success) {
        setBroadcastResultSummary({
          total: data.total,
          sent: data.sentCount,
          failed: data.failedCount
        });
        setStatusMessage({
          type: 'success',
          text: `ব্রডকাস্ট সম্পন্ন! সফল: ${data.sentCount}টি, ব্যর্থ: ${data.failedCount}টি।`
        });
        await loadData();
      } else {
        setStatusMessage({
          type: 'error',
          text: `ব্রডকাস্ট ব্যর্থ: ${data.error || 'সমস্যা হয়েছে'}`
        });
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: `সংযোগ সমস্যা: ${err.message}` });
    } finally {
      setIsBroadcasting(false);
      setBroadcastProgress(null);
    }
  };

  // Quick stats
  const stats = useMemo(() => {
    const tomorrowCount = queue.filter(q => q.type === 'client_1_day').length;
    const tenDaysCount = queue.filter(q => q.type === 'client_10_days').length;
    const anniversaryCount = queue.filter(q => q.type === 'client_anniversary').length;
    const oneMonthCount = queue.filter(q => q.type === 'client_1_month').length;
    const sixMonthsCount = queue.filter(q => q.type === 'client_6_months').length;
    const crewCount = queue.filter(q => q.type === 'worker_1_day').length;
    const adminCount = queue.filter(q => q.type === 'admin_daily_summary').length;
    return {
      total: queue.length,
      tomorrowCount,
      tenDaysCount,
      anniversaryCount,
      oneMonthCount,
      sixMonthsCount,
      crewCount,
      adminCount
    };
  }, [queue]);

  // Filtered Queue
  const filteredQueue = useMemo(() => {
    return queue.filter(item => {
      if (filterType !== 'all' && item.type !== filterType) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          item.recipientName.toLowerCase().includes(q) ||
          item.recipientPhone.includes(q) ||
          item.eventTitle.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [queue, filterType, searchQuery]);

  // Map of successfully sent messages today
  const sentLogsMap = useMemo(() => {
    const map = new Map<string, MessageLog>();
    logs.forEach(log => {
      if (log.status === 'sent') {
        const phoneKey = `${log.recipient_phone}_${log.message_type}`;
        map.set(phoneKey, log);
        if (log.booking_id) {
          map.set(`${log.booking_id}_${log.message_type}`, log);
        }
      }
    });
    return map;
  }, [logs]);

  // Automas SMS Dedicated Delivery Statistics Summary
  const automasSummary = useMemo(() => {
    const serverAutomas = (serverStatus as any)?.automasStats;
    const smsLogs = logs.filter(l => (l.channel || 'sms') === 'sms');
    const sentLogs = smsLogs.filter(l => l.status === 'sent');
    const failedLogs = smsLogs.filter(l => l.status === 'failed');

    const isToday = (l: any) => {
      if (l.scheduled_date === todayStr) return true;
      if (l.created_at && String(l.created_at).startsWith(todayStr)) return true;
      return false;
    };

    const todaySent = sentLogs.filter(isToday);
    const todayFailed = failedLogs.filter(isToday);

    const ratePerSms = typeof serverAutomas?.ratePerSms === 'number'
      ? serverAutomas.ratePerSms
      : DEFAULT_AUTOMAS_RATE_PER_SMS;

    let computedTotalParts = 0;
    let computedTodayParts = 0;
    for (const log of sentLogs) {
      const parts = calculateSmsParts(log.message_content);
      computedTotalParts += parts;
      if (isToday(log)) {
        computedTodayParts += parts;
      }
    }

    const totalSmsParts = typeof serverAutomas?.totalSmsParts === 'number'
      ? serverAutomas.totalSmsParts
      : computedTotalParts;

    const todaySmsParts = typeof serverAutomas?.todaySmsParts === 'number'
      ? serverAutomas.todaySmsParts
      : computedTodayParts;

    const totalSpent = typeof serverAutomas?.totalSpent === 'number'
      ? serverAutomas.totalSpent
      : Number((totalSmsParts * ratePerSms).toFixed(2));

    const todaySpent = typeof serverAutomas?.todaySpent === 'number'
      ? serverAutomas.todaySpent
      : Number((todaySmsParts * ratePerSms).toFixed(2));

    const rateFormatted = serverAutomas?.gateway?.rateFormatted || `৳${ratePerSms.toFixed(2)}/SMS`;

    const totalSent = serverAutomas?.totalSent !== undefined 
      ? serverAutomas.totalSent 
      : sentLogs.length;

    const todaySentCount = serverAutomas?.todaySent !== undefined 
      ? serverAutomas.todaySent 
      : todaySent.length;

    const totalFailed = serverAutomas?.totalFailed !== undefined 
      ? serverAutomas.totalFailed 
      : failedLogs.length;

    const todayFailedCount = serverAutomas?.todayFailed !== undefined 
      ? serverAutomas.todayFailed 
      : todayFailed.length;

    const byType: Record<string, number> = serverAutomas?.byType ? { ...serverAutomas.byType } : {};
    if (Object.keys(byType).length === 0) {
      sentLogs.forEach(l => {
        const type = l.message_type || 'other';
        byType[type] = (byType[type] || 0) + 1;
      });
    }

    const lastSentLog = sentLogs[0] || serverAutomas?.lastSent || null;

    return {
      ratePerSms,
      rateFormatted,
      totalSmsParts,
      todaySmsParts,
      totalSpent,
      todaySpent,
      totalSent,
      todaySent: todaySentCount,
      totalFailed,
      todayFailed: todayFailedCount,
      lastSentLog,
      byType,
      sentLogs,
      failedLogs
    };
  }, [serverStatus, logs, todayStr]);

  // Extract Automas Gateway ID helper
  const getAutomasId = (log: any) => {
    const resp = log.response_data;
    if (!resp) return null;
    if (Array.isArray(resp)) {
      const found = resp.find((r: any) => r && r.id);
      if (found) return found.id;
    }
    if (Array.isArray(resp.response)) {
      const found = resp.response.find((r: any) => r && r.id);
      if (found) return found.id;
    }
    if (resp.id) return resp.id;
    return null;
  };

  // Filtered Logs for Tab 3 (Logs) - strictly deduplicated
  const filteredLogs = useMemo(() => {
    const list = logs.filter(log => {
      const isSms = (log.channel || 'sms') === 'sms';
      const isSent = log.status === 'sent';
      const isFailed = log.status === 'failed';
      const isToday = log.scheduled_date === todayStr || (log.created_at && String(log.created_at).startsWith(todayStr));

      if (logFilter === 'automas_sent') {
        return isSms && isSent;
      }
      if (logFilter === 'today') {
        return isToday && isSms;
      }
      if (logFilter === 'failed') {
        return isFailed;
      }
      return true; // 'all'
    });

    const seenIds = new Set<string>();
    const seenFp = new Set<string>();
    const deduplicated: MessageLog[] = [];

    for (const log of list) {
      const aId = getAutomasId(log);
      if (aId) {
        if (seenIds.has(String(aId))) continue;
        seenIds.add(String(aId));
      }
      const fp = `${log.recipient_phone}|${log.message_content?.substring(0, 30)}|${(log.scheduled_date || log.created_at || '').substring(0, 10)}`;
      if (seenFp.has(fp)) continue;
      seenFp.add(fp);
      deduplicated.push(log);
    }

    return deduplicated;
  }, [logs, logFilter, todayStr]);

  const getMessageTypeBadge = (type: string) => {
    switch (type) {
      case 'client_1_day':
        return { label: '১ দিন বাকি', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'client_10_days':
        return { label: '১০ দিন বাকি', color: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'client_anniversary':
        return { label: 'বিবাহবার্ষিকী', color: 'bg-pink-50 text-pink-700 border-pink-200' };
      case 'client_1_month':
        return { label: '১ মাস পূর্তি', color: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'client_6_months':
        return { label: '৬ মাস পূর্তি', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
      case 'worker_1_day':
        return { label: 'ক্রু ডিউটি', color: 'bg-amber-50 text-amber-700 border-amber-200' };
      case 'admin_daily_summary':
        return { label: 'অ্যাডমিন সামারি', color: 'bg-yellow-50 text-yellow-800 border-yellow-300' };
      case 'direct_admin_sms':
        return { label: 'সরাসরি SMS', color: 'bg-teal-50 text-teal-700 border-teal-200' };
      case 'broadcast_all_clients':
        return { label: 'সকল ক্লায়েন্ট ব্রডকাস্ট', color: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'custom_sms':
        return { label: 'কাস্টম SMS', color: 'bg-cyan-50 text-cyan-700 border-cyan-200' };
      default:
        return { label: type || 'SMS', color: 'bg-gray-100 text-gray-700 border-gray-200' };
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4 font-['Hind_Siliguri',sans-serif] text-gray-800 max-w-5xl mx-auto">
      {/* Top Header Card - Lightweight & Mobile Focused */}
      <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/90 p-3 sm:p-4 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight flex items-center gap-1.5">
                <Zap size={18} className="text-yellow-500 fill-yellow-500" />
                অটোমেশন ও মেসেজিং
              </h1>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Automas Active
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-gray-500">
              সকাল ৯টায় অটো রিমাইন্ডার • এসএমএস ও হোয়াটসঅ্যাপ সুবিধা • কাস্টম টেমপ্লেট
            </p>

            {/* ALWAYS VISIBLE: Automas Rate & Cost Breakdown Bar */}
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setRateInput(String(automasSummary.ratePerSms));
                  setShowRateModal(true);
                }}
                className="inline-flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 px-2 py-1 rounded-lg font-bold transition cursor-pointer shadow-2xs group"
                title="Automas প্রতি SMS চার্জ রেট পরিবর্তন করতে ক্লিক করুন"
              >
                <Coins size={13} className="text-amber-600 shrink-0" />
                <span>চার্জ: <strong>৳{automasSummary.ratePerSms.toFixed(2)}</strong>/SMS</span>
                <span className="text-[10px] bg-amber-200/80 text-amber-900 px-1 py-0.2 rounded font-normal group-hover:bg-amber-300">
                  পরিবর্তন
                </span>
              </button>

              <div className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-900 border border-emerald-200 px-2 py-1 rounded-lg font-semibold shadow-2xs">
                <span>আজকের খরচ: <strong>৳{automasSummary.todaySpent.toFixed(2)}</strong></span>
                <span className="text-[10px] text-emerald-700 font-normal">({automasSummary.todaySmsParts} SMS)</span>
              </div>

              <div className="inline-flex items-center gap-1 bg-gray-50 text-gray-800 border border-gray-200 px-2 py-1 rounded-lg font-semibold shadow-2xs">
                <span>মোট কাটা হয়েছে: <strong>৳{automasSummary.totalSpent.toFixed(2)}</strong></span>
                <span className="text-[10px] text-gray-500 font-normal">({automasSummary.totalSmsParts} SMS পার্ট)</span>
              </div>
            </div>
          </div>

          {/* Quick Trigger Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleRunDailyJobNow}
              disabled={runningJob}
              className="flex-1 sm:flex-initial bg-yellow-400 hover:bg-yellow-500 active:scale-95 text-gray-950 font-bold px-3.5 py-2 rounded-xl text-xs shadow-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Play size={13} className={runningJob ? 'animate-spin' : ''} />
              <span>{runningJob ? 'রান হচ্ছে...' : 'এখনই অটো চালান'}</span>
            </button>
            <button
              onClick={() => loadData()}
              disabled={loading}
              className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition cursor-pointer"
              title="রিফ্রেশ"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin text-gray-900' : ''} />
            </button>
          </div>
        </div>

        {/* 1-line Smart Rule Bar */}
        <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center gap-1.5 text-[11px] text-gray-600">
          <Sparkles size={12} className="text-amber-600 shrink-0" />
          <span className="truncate">
            <strong className="text-gray-800">স্মার্ট রুল:</strong> আপডেট থাকলে তবেই অ্যাডমিনকে সামারি SMS যাবে।
          </span>
        </div>

        {/* Status Toast Notification */}
        {statusMessage && (
          <div
            className={`mt-2.5 p-2.5 rounded-lg text-xs flex items-center justify-between transition-all ${
              statusMessage.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                : statusMessage.type === 'error'
                ? 'bg-rose-50 border border-rose-200 text-rose-900'
                : 'bg-blue-50 border border-blue-200 text-blue-900'
            }`}
          >
            <div className="flex items-center gap-1.5">
              {statusMessage.type === 'success' && <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />}
              {statusMessage.type === 'error' && <XCircle size={14} className="text-rose-600 shrink-0" />}
              {statusMessage.type === 'info' && <AlertCircle size={14} className="text-blue-600 shrink-0" />}
              <span>{statusMessage.text}</span>
            </div>
            <button
              onClick={() => setStatusMessage(null)}
              className="text-gray-400 hover:text-gray-700 text-[11px] ml-2 font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Clean Segmented Tab Control - Full Width & Mobile Responsive */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1 bg-gray-100/90 p-1 rounded-xl text-xs font-semibold">
        <button
          onClick={() => setActiveTab('today_queue')}
          className={`py-2 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'today_queue' ? 'bg-white text-gray-950 font-bold shadow-xs' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Clock size={13} className="shrink-0" />
          <span className="truncate">কিউ ({queue.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('all_clients')}
          className={`py-2 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === 'all_clients' ? 'bg-yellow-400 text-gray-950 font-bold shadow-xs' : 'text-gray-700 hover:text-gray-900'
          }`}
        >
          <Megaphone size={13} className="shrink-0 text-gray-900" />
          <span className="truncate">সকল ক্লায়েন্ট ({combinedClients.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('quick_send')}
          className={`py-2 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'quick_send' ? 'bg-white text-gray-950 font-bold shadow-xs' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Send size={13} className="shrink-0" />
          <span className="truncate">সরাসরি</span>
        </button>

        <button
          onClick={() => setActiveTab('logs')}
          className={`py-2 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 ${
            activeTab === 'logs' ? 'bg-white text-gray-950 font-bold shadow-xs' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Database size={13} className="shrink-0" />
          <span className="truncate">Automas লগ ({automasSummary.totalSent})</span>
        </button>

        <button
          onClick={() => setActiveTab('templates')}
          className={`py-2 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 col-span-2 sm:col-span-1 ${
            activeTab === 'templates' ? 'bg-white text-gray-950 font-bold shadow-xs' : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          <Edit3 size={13} className="shrink-0 text-amber-600" />
          <span className="truncate">টেমপ্লেট এডিট</span>
        </button>
      </div>

      {/* TAB 1: Today Queue */}
      {activeTab === 'today_queue' && (
        <div className="space-y-2.5">
          {/* Filter Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'all', label: 'সকল কিউ', count: stats.total },
              { id: 'client_1_day', label: '১ দিন বাকি', count: stats.tomorrowCount },
              { id: 'client_10_days', label: '১০ দিন বাকি', count: stats.tenDaysCount },
              { id: 'worker_1_day', label: 'ক্রু ডিউটি', count: stats.crewCount },
              { id: 'client_1_month', label: '১ মাস পূর্তি', count: stats.oneMonthCount },
              { id: 'client_6_months', label: '৬ মাস পূর্তি', count: stats.sixMonthsCount },
              { id: 'client_anniversary', label: 'বিবাহবার্ষিকী', count: stats.anniversaryCount },
              ...(stats.adminCount > 0 ? [{ id: 'admin_daily_summary', label: 'অ্যাডমিন', count: stats.adminCount }] : [])
            ].map(tab => {
              const isSelected = filterType === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setFilterType(tab.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-gray-900 text-white shadow-xs'
                      : 'bg-white hover:bg-gray-100 border border-gray-200 text-gray-700'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                    isSelected ? 'bg-gray-700 text-white' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quick Search */}
          <div className="relative">
            <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="নাম, ফোন বা ইভেন্ট দিয়ে খুঁজুন..."
              className="w-full text-xs pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-xl outline-none focus:border-yellow-500 transition shadow-2xs"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          {/* Queue List */}
          {filteredQueue.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center border border-gray-200 shadow-2xs">
              <CheckCircle2 size={24} className="text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-gray-800">আজকের কোনো পেন্ডিং মেসেজ নেই</p>
              <p className="text-xs text-gray-400 mt-0.5">সব রিমাইন্ডার আপডেট রয়েছে।</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredQueue.map((item, idx) => {
                const isItemLoading = actionLoadingId === item.id;
                const phoneWithPrefix = item.recipientPhone.startsWith('88') ? item.recipientPhone : `88${item.recipientPhone}`;
                const phonePlain = item.recipientPhone.replace(/^88/, '');
                const sentLog = (item.bookingId ? sentLogsMap.get(`${item.bookingId}_${item.type}`) : null) ||
                                sentLogsMap.get(`${phoneWithPrefix}_${item.type}`) ||
                                sentLogsMap.get(`${phonePlain}_${item.type}`) ||
                                sentLogsMap.get(`${item.recipientPhone}_${item.type}`);
                const isAlreadySent = Boolean(sentLog);
                const charCount = item.messageDraft.length;
                const matchedBooking = bookings.find(b => String(b.id) === String(item.bookingId));

                return (
                  <div
                    key={`${item.id}_${item.bookingId || item.assignmentId || ''}_${idx}`}
                    className={`bg-white rounded-xl border p-3 sm:p-4 transition shadow-2xs ${
                      isAlreadySent ? 'border-blue-200 bg-blue-50/15' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {/* Top Row: Name, Phone & Status */}
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-bold text-gray-900 text-sm truncate">
                          {item.recipientName}
                        </span>
                        <span className="text-[11px] font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                          {item.recipientPhone}
                        </span>
                      </div>

                      {/* Status pill */}
                      {isAlreadySent ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 shrink-0">
                          <CheckCheck size={11} className="stroke-[2.5]" />
                          Sent
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                          Pending
                        </span>
                      )}
                    </div>

                    {/* Event & Category Subline */}
                    <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                      <span className="truncate max-w-[70%]">
                        {item.eventTitle} {item.eventLocation ? `• ${item.eventLocation}` : ''}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">
                        {item.type === 'client_1_day' 
                          ? '১ দিন বাকি' 
                          : item.type === 'client_10_days' 
                          ? '১০ দিন বাকি' 
                          : item.type === 'worker_1_day' 
                          ? 'ক্রু ডিউটি' 
                          : item.type === 'client_1_month'
                          ? '১ মাস পূর্তি'
                          : item.type === 'client_6_months'
                          ? '৬ মাস পূর্তি'
                          : item.type === 'client_anniversary' 
                          ? 'বিবাহবার্ষিকী' 
                          : 'অ্যাডমিন'}
                      </span>
                    </div>

                    {/* Message Box with 160 Chars & Copy */}
                    <div className="bg-gray-50 rounded-lg p-2.5 text-xs text-gray-800 leading-relaxed font-['Hind_Siliguri'] border border-gray-200/80 mb-2.5">
                      <p>{item.messageDraft}</p>
                      <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-gray-200/60 text-[10px] text-gray-500 font-mono">
                        <span className={charCount > 70 ? 'text-amber-700 font-semibold' : 'text-gray-500'}>
                          {charCount} অক্ষর • {calculateSmsParts(item.messageDraft)}টি SMS • খরচ: ৳{(calculateSmsParts(item.messageDraft) * automasSummary.ratePerSms).toFixed(2)}
                        </span>
                        <button
                          onClick={() => handleCopyText(item.messageDraft, item.id)}
                          className="text-gray-500 hover:text-gray-800 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === item.id ? (
                            <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                              <Check size={10} /> কপি হয়েছে
                            </span>
                          ) : (
                            <span className="flex items-center gap-0.5">
                              <Copy size={10} /> কপি
                            </span>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Dual Action Buttons: SMS + WhatsApp */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => handleSendSingleSms(item)}
                        disabled={isItemLoading}
                        className={`h-9 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer ${
                          isAlreadySent
                            ? 'bg-blue-600 hover:bg-blue-700 text-white'
                            : 'bg-yellow-400 hover:bg-yellow-500 text-gray-950'
                        } disabled:opacity-50`}
                      >
                        <Send size={12} className={isItemLoading ? 'animate-spin' : ''} />
                        <span>{isItemLoading ? 'পাঠাচ্ছে...' : isAlreadySent ? 'পুনরায় SMS' : 'SMS পাঠান'}</span>
                      </button>

                      <button
                        onClick={() => handleOpenWhatsApp(item)}
                        className="h-9 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer"
                        title="WhatsApp এ মেসেজ পাঠান"
                      >
                        <MessageSquare size={12} />
                        <span>WhatsApp</span>
                      </button>
                    </div>

                    {/* Optional Booking Details link */}
                    {matchedBooking && onSelectBooking && (
                      <div className="text-right mt-1.5">
                        <button
                          onClick={() => onSelectBooking(matchedBooking)}
                          className="text-[10px] text-gray-400 hover:text-gray-700 font-medium cursor-pointer"
                        >
                          বুকিং বিস্তারিত দেখুন →
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: Broadcast SMS to All Clients */}
      {activeTab === 'all_clients' && (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/90 p-3.5 sm:p-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-yellow-400 text-gray-950 flex items-center justify-center shrink-0 font-bold shadow-2xs">
                    <Megaphone size={16} />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-gray-950 tracking-tight">
                      চিত্রবর্ণ থেকে সকল ক্লায়েন্টকে SMS পাঠান (ব্রডকাস্ট)
                    </h2>
                    <p className="text-xs text-gray-600">
                      বুকিং ডেটাবেস ও ক্লায়েন্ট তালিকা থেকে স্বয়ংক্রিয়ভাবে সংগৃহীত গ্রাহকদের একসাথে বার্তা পাঠান।
                    </p>
                  </div>
                </div>
              </div>

              {/* Gateway Info & WhatsApp Badge */}
              <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto text-xs">
                <div className="flex items-center gap-2 bg-yellow-50/80 border border-yellow-200 rounded-lg px-2.5 py-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <div>
                    <div className="font-semibold text-gray-900 leading-tight">Automas SMS Gateway</div>
                    <div className="text-[10px] text-gray-600 font-mono">প্রেরক: 8809617642754 (Chitroborno)</div>
                  </div>
                </div>

                <a
                  href={generateChitrobornoWhatsAppUrl('হ্যালো চিত্রবর্ণ, অফিসিয়াল যোগাযোগ...')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg px-2.5 py-1.5 transition font-semibold"
                  title="চিত্রবর্ণের অফিসিয়াল WhatsApp ওপেন করুন"
                >
                  <MessageSquare size={13} className="text-emerald-600" />
                  <div>
                    <div className="leading-tight text-[11px]">WhatsApp</div>
                    <div className="text-[10px] font-mono text-emerald-700">{CHITROBORNO_DEFAULT_WHATSAPP}</div>
                  </div>
                </a>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 pt-3 border-t border-gray-100">
              <div className="bg-gray-50 rounded-lg p-2 text-center border border-gray-100">
                <span className="text-[10px] font-semibold text-gray-500 block">মোট ক্লায়েন্ট</span>
                <span className="text-sm font-bold text-gray-900">{combinedClients.length} জন</span>
              </div>
              <div className="bg-emerald-50/60 rounded-lg p-2 text-center border border-emerald-100">
                <span className="text-[10px] font-semibold text-emerald-700 block">বৈধ ১১-ডিজিট মোবাইল</span>
                <span className="text-sm font-bold text-emerald-800">
                  {combinedClients.filter(c => c.isValidPhone).length} টি
                </span>
              </div>
              <div className="bg-yellow-50 rounded-lg p-2 text-center border border-yellow-200">
                <span className="text-[10px] font-semibold text-amber-800 block">নির্বাচিত প্রাপক</span>
                <span className="text-sm font-bold text-amber-900">{selectedClientPhones.size} জন</span>
              </div>
              <div className="bg-purple-50/60 rounded-lg p-2 text-center border border-purple-100">
                <span className="text-[10px] font-semibold text-purple-700 block">মোট SMS খরচ</span>
                <span className="text-sm font-bold text-purple-800">
                  {selectedClientPhones.size * Math.max(1, Math.ceil(broadcastMessage.length / 160))} টি
                </span>
              </div>
            </div>
          </div>

          {/* Success summary alert if broadcast recently finished */}
          {broadcastResultSummary && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-2 shadow-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                <div className="text-xs text-emerald-900">
                  <span className="font-bold">ব্রডকাস্ট সফলভাবে সমাপ্ত হয়েছে!</span>
                  <div className="text-[11px] text-emerald-700">
                    মোট: {broadcastResultSummary.total} টি • সফল: {broadcastResultSummary.sent} টি
                    {broadcastResultSummary.failed > 0 && ` • ব্যর্থ: ${broadcastResultSummary.failed} টি`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('logs');
                  setLogFilter('automas_sent');
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-2.5 py-1 rounded-lg shrink-0 cursor-pointer transition shadow-2xs"
              >
                Automas লগ দেখুন →
              </button>
            </div>
          )}

          {/* Message Composer & Live Preview Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
            {/* Left: Message Editor (7 cols) */}
            <div className="lg:col-span-7 bg-white rounded-xl sm:rounded-2xl border border-gray-200/90 p-3.5 sm:p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                  <FileText size={14} className="text-yellow-600" />
                  এসএমএস এর বিষয়বস্তু বা বার্তা
                </label>
                <span className="text-[11px] text-gray-500 font-mono">
                  {broadcastMessage.length} / 160 অক্ষর ({Math.max(1, Math.ceil(broadcastMessage.length / 160))} SMS)
                </span>
              </div>

              {/* Preset Templates chips */}
              <div className="space-y-1">
                <span className="text-[10px] font-semibold text-gray-500 block uppercase tracking-wider">
                  প্রস্তুতকৃত টেমপ্লেট বেছে নিন:
                </span>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {BROADCAST_PRESETS.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setBroadcastMessage(p.text)}
                      className="shrink-0 text-xs px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-yellow-100 hover:text-gray-950 text-gray-700 border border-gray-200/80 transition cursor-pointer font-medium"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Variables helper */}
              <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                <span className="text-gray-500">ভেরিয়েবল যুক্ত করুন:</span>
                <button
                  type="button"
                  onClick={() => setBroadcastMessage(prev => prev + ' {clientName}')}
                  className="bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded font-mono font-medium cursor-pointer transition"
                  title="প্রতিটি ক্লায়েন্টের নাম স্বয়ংক্রিয়ভাবে বসে যাবে"
                >
                  + {'{clientName}'}
                </button>
                <button
                  type="button"
                  onClick={() => setBroadcastMessage(prev => prev + ' {chitrobornoPhone}')}
                  className="bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded font-mono font-medium cursor-pointer transition"
                  title={`চিত্রবর্ণের অফিশিয়াল হটলাইন ${CHITROBORNO_DEFAULT_WHATSAPP}`}
                >
                  + {'{chitrobornoPhone}'}
                </button>
                <button
                  type="button"
                  onClick={() => setBroadcastMessage(prev => prev + ' {chitrobornoWhatsApp}')}
                  className="bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded font-mono font-medium cursor-pointer transition"
                  title={`চিত্রবর্ণের অফিশিয়াল হোয়াটসঅ্যাপ ${CHITROBORNO_DEFAULT_WHATSAPP}`}
                >
                  + {'{chitrobornoWhatsApp}'}
                </button>
              </div>

              {/* Message Textarea */}
              <textarea
                rows={4}
                value={broadcastMessage}
                onChange={e => setBroadcastMessage(e.target.value)}
                placeholder="চিত্রবর্ণের পক্ষ থেকে ক্লায়েন্টদের জন্য বার্তা লিখুন..."
                className="w-full text-xs p-3 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-yellow-500 focus:bg-white transition leading-relaxed"
              />

              {/* Length Warning if > 160 */}
              {broadcastMessage.length > 160 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-[11px] text-amber-800 flex items-start gap-1.5">
                  <AlertCircle size={14} className="text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>দৃষ্টি আকর্ষণ:</strong> বার্তাটি ১৬০ অক্ষরের বেশি ({broadcastMessage.length} অক্ষর)। 
                    এটি মোবাইল অপারেটররা ২টি বা ততোধিক SMS হিসেবে গণ্য করতে পারে। ১টি SMS-এ সীমাবদ্ধ রাখতে বার্তাটি সংক্ষেপ করুন।
                  </span>
                </div>
              )}
            </div>

            {/* Right: Live Mobile SMS Preview (5 cols) */}
            <div className="lg:col-span-5 bg-white rounded-xl sm:rounded-2xl border border-gray-200/90 p-3.5 sm:p-4 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-yellow-500" />
                    লাইভ SMS প্রিভিউ
                  </span>
                  <span className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-mono">
                    মোবাইল ডিসপ্লে
                  </span>
                </div>

                {/* Simulated Phone SMS bubble */}
                <div className="bg-gray-100/80 rounded-xl p-3 border border-gray-200/80 space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-gray-500 pb-1 border-b border-gray-200">
                    <span className="font-semibold text-gray-800 font-mono">8809617642754</span>
                    <span className="bg-yellow-300 text-gray-950 font-bold px-1.5 py-0.2 rounded text-[9px]">
                      চিত্রবর্ণ
                    </span>
                  </div>

                  <div className="bg-white rounded-xl rounded-tl-xs p-2.5 shadow-2xs text-xs text-gray-800 leading-relaxed break-words border border-gray-200/60 font-['Hind_Siliguri',sans-serif]">
                    {broadcastMessage
                      .split('{clientName}')
                      .join(
                        filteredClients.find(c => selectedClientPhones.has(c.phone))?.name || 'সাদমান আলিফ'
                      )
                      .split('{chitrobornoPhone}')
                      .join(CHITROBORNO_DEFAULT_WHATSAPP)
                      .split('{chitrobornoWhatsApp}')
                      .join(CHITROBORNO_DEFAULT_WHATSAPP) || '(বার্তা লিখলে এখানে মোবাইল প্রিভিউ দেখতে পাবেন)'}
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-gray-400 pt-0.5">
                    <span>প্রেরক: চিত্রবর্ণ ফটোগ্রাফি</span>
                    <span>এখন • SMS</span>
                  </div>
                </div>
              </div>

              {/* Live Cost Estimation */}
              {broadcastMessage.trim() && (
                <div className="mt-3 p-2.5 bg-amber-50/90 border border-amber-200/80 rounded-xl text-xs space-y-1">
                  <div className="flex items-center justify-between text-amber-950 font-semibold">
                    <span className="flex items-center gap-1.5">
                      <Coins size={13} className="text-amber-600 shrink-0" />
                      <span>Automas চার্জ রেট:</span>
                    </span>
                    <span className="font-bold">৳{automasSummary.ratePerSms.toFixed(2)}/SMS</span>
                  </div>
                  <div className="flex items-center justify-between text-gray-700">
                    <span>মেসেজ সাইজ ও পার্টস:</span>
                    <span className="font-medium">
                      {broadcastMessage.length} অক্ষর • {calculateSmsParts(broadcastMessage)}টি SMS/গ্রাহক
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-amber-950 border-t border-amber-200/60 pt-1 font-bold">
                    <span>আনুমানিক মোট খরচ ({selectedClientPhones.size} জন):</span>
                    <span className="text-emerald-700 text-sm">
                      ৳{(selectedClientPhones.size * calculateSmsParts(broadcastMessage) * automasSummary.ratePerSms).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {/* Action trigger button */}
              <div className="mt-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={selectedClientPhones.size === 0 || !broadcastMessage.trim() || isBroadcasting}
                  onClick={() => setShowConfirmModal(true)}
                  className={`w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-xs ${
                    selectedClientPhones.size === 0 || !broadcastMessage.trim() || isBroadcasting
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      : 'bg-yellow-400 hover:bg-yellow-500 text-gray-950 active:scale-[0.99]'
                  }`}
                >
                  <Megaphone size={14} className="shrink-0" />
                  <span>
                    {isBroadcasting
                      ? 'পাঠানো হচ্ছে...'
                      : `${selectedClientPhones.size} জন ক্লায়েন্টকে SMS পাঠান`}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Client Selection & Filter Bar */}
          <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/90 p-3.5 sm:p-4 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                  <Users size={14} className="text-blue-600" />
                  গ্রাহক তালিকা ও প্রাপক নির্বাচন ({filteredClients.length} জন)
                </h3>

                {/* Quick Selection Buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectAllClients}
                    className="text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded cursor-pointer transition"
                  >
                    সবাইকে সিলেক্ট
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectValidClientsOnly}
                    className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded cursor-pointer transition"
                  >
                    বৈধ নম্বরগুলো
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAllClients}
                    className="text-[11px] font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 px-2 py-0.5 rounded cursor-pointer transition"
                  >
                    আনসিলেক্ট
                  </button>
                </div>
              </div>

              {/* Search Box */}
              <div className="relative w-full sm:w-60">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={clientSearch}
                  onChange={e => setClientSearch(e.target.value)}
                  placeholder="নাম বা মোবাইল নম্বর..."
                  className="w-full text-xs pl-8 pr-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-yellow-500 focus:bg-white transition"
                />
              </div>
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <button
                type="button"
                onClick={() => setClientFilterCategory('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                  clientFilterCategory === 'all'
                    ? 'bg-gray-900 text-white font-bold'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                সকল গ্রাহক ({combinedClients.length})
              </button>
              <button
                type="button"
                onClick={() => setClientFilterCategory('valid')}
                className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                  clientFilterCategory === 'valid'
                    ? 'bg-emerald-700 text-white font-bold'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                বৈধ মোবাইল ({combinedClients.filter(c => c.isValidPhone).length})
              </button>
              <button
                type="button"
                onClick={() => setClientFilterCategory('has_event')}
                className={`px-2.5 py-1 rounded-lg font-medium transition cursor-pointer ${
                  clientFilterCategory === 'has_event'
                    ? 'bg-blue-700 text-white font-bold'
                    : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                }`}
              >
                বুকিং রেকর্ডসহ ({combinedClients.filter(c => c.bookingCount > 0).length})
              </button>
            </div>

            {/* Client List Table / Grid */}
            <div className="max-h-72 overflow-y-auto border border-gray-200 rounded-xl divide-y divide-gray-100">
              {filteredClients.length === 0 ? (
                <div className="p-6 text-center text-gray-500 text-xs">
                  কোনো ক্লায়েন্ট খুঁজে পাওয়া যায়নি।
                </div>
              ) : (
                filteredClients.map(client => {
                  const isChecked = selectedClientPhones.has(client.phone);
                  return (
                    <div
                      key={client.id}
                      onClick={() => handleToggleClient(client.phone)}
                      className={`p-2.5 sm:px-3 sm:py-2 flex items-center justify-between gap-3 text-xs cursor-pointer transition ${
                        isChecked ? 'bg-amber-50/40 hover:bg-amber-50/70' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          className="text-gray-700 focus:outline-none shrink-0"
                        >
                          {isChecked ? (
                            <CheckSquare size={16} className="text-amber-600" />
                          ) : (
                            <Square size={16} className="text-gray-300" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-gray-900 truncate">
                              {client.name}
                            </span>
                            {client.bookingCount > 0 && (
                              <span className="text-[10px] bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.2 rounded font-medium">
                                {client.bookingCount}টি বুকিং
                              </span>
                            )}
                            {(client as any).isManual && (
                              <span className="text-[10px] bg-purple-50 text-purple-700 border border-purple-200 px-1.5 py-0.2 rounded font-medium">
                                অফলাইন নম্বর
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-500 flex items-center gap-2">
                            <span className="font-mono text-gray-700">{client.phone}</span>
                            {client.lastEventTitle && (
                              <span className="truncate hidden sm:inline">
                                • {client.lastEventTitle} {client.lastEventDate && `(${client.lastEventDate})`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {client.isValidPhone ? (
                          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                            বৈধ
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                            ভুল নম্বর
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Extra manual numbers drawer/collapsible */}
            <div className="border border-dashed border-gray-300 rounded-xl p-3 bg-gray-50/60">
              <button
                type="button"
                onClick={() => setShowExtraNumbers(prev => !prev)}
                className="w-full flex items-center justify-between text-xs font-semibold text-gray-700 hover:text-gray-900 cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Users size={13} className="text-gray-500" />
                  অতিরিক্ত বা অফলাইন ফোন নম্বর যুক্ত করুন (ঐচ্ছিক)
                  {extraClients.length > 0 && (
                    <span className="bg-purple-100 text-purple-800 text-[10px] px-1.5 py-0.2 rounded font-bold">
                      +{extraClients.length}
                    </span>
                  )}
                </span>
                <span className="text-gray-400 font-bold">{showExtraNumbers ? '▲ বন্ধ করুন' : '▼ খুলুন'}</span>
              </button>

              {showExtraNumbers && (
                <div className="mt-2.5 space-y-2">
                  <p className="text-[11px] text-gray-500">
                    এখানে এক্সেল শিট বা অফলাইন ডায়েরি থেকে মোবাইল নম্বর কপি করে পেস্ট করতে পারেন (কমা, নতুন লাইন বা স্পেস দিয়ে আলাদা করা):
                  </p>
                  <textarea
                    rows={2}
                    value={extraPhoneNumbers}
                    onChange={e => setExtraPhoneNumbers(e.target.value)}
                    placeholder="01711000000, 01822000000, 01933000000"
                    className="w-full text-xs font-mono p-2.5 bg-white border border-gray-200 rounded-lg outline-none focus:border-yellow-500"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Quick Direct SMS / WhatsApp */}
      {activeTab === 'quick_send' && (
        <div className="bg-white rounded-xl sm:rounded-2xl border border-gray-200/90 p-4 sm:p-5 shadow-xs max-w-lg mx-auto">
          <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5 mb-3">
            <Send size={15} className="text-yellow-500" />
            সরাসরি মেসেজ পাঠান (SMS বা WhatsApp)
          </h2>

          <form onSubmit={handleSendDirectSms} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                ফোন নম্বর <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={directPhone}
                onChange={e => setDirectPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                required
                className="w-full text-xs font-mono px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-yellow-500 transition"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                  প্রাপকের নাম
                </label>
                <input
                  type="text"
                  value={directName}
                  onChange={e => setDirectName(e.target.value)}
                  placeholder="নাম (ঐচ্ছিক)"
                  className="w-full text-xs px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-yellow-500 transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                  রোল
                </label>
                <select
                  value={directRole}
                  onChange={e => setDirectRole(e.target.value as any)}
                  className="w-full text-xs px-2.5 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-yellow-500 transition"
                >
                  <option value="client">ক্লায়েন্ট</option>
                  <option value="worker">ক্রু / টিম</option>
                  <option value="admin">অ্যাডমিন</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-[11px] font-semibold text-gray-600">
                  মেসেজ কন্টেন্ট <span className="text-rose-500">*</span>
                </label>
                <span className={`text-[10px] font-mono ${directMessage.length > 70 ? 'text-amber-700 font-semibold' : 'text-gray-500'}`}>
                  {directMessage.length} অক্ষর • {calculateSmsParts(directMessage)}টি SMS • খরচ: ৳{(calculateSmsParts(directMessage) * automasSummary.ratePerSms).toFixed(2)}
                </span>
              </div>
              <textarea
                value={directMessage}
                onChange={e => setDirectMessage(e.target.value)}
                placeholder="মেসেজ লিখুন..."
                rows={3}
                required
                className="w-full text-xs p-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-yellow-500 transition leading-relaxed font-['Hind_Siliguri']"
              />
            </div>

            {/* Dual Send Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="submit"
                disabled={directSending}
                className="h-10 bg-yellow-400 hover:bg-yellow-500 text-gray-950 font-bold px-3 rounded-xl text-xs shadow-2xs transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Send size={13} className={directSending ? 'animate-spin' : ''} />
                <span>{directSending ? 'পাঠাচ্ছে...' : 'Automas SMS'}</span>
              </button>

              <button
                type="button"
                onClick={handleOpenDirectWhatsApp}
                className="h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 rounded-xl text-xs shadow-2xs transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare size={13} />
                <span>WhatsApp এ পাঠান</span>
              </button>
            </div>

            {/* Chitroborno Official WhatsApp Quick Chat Option */}
            <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
              <span className="text-gray-500 text-[11px]">চিত্রবর্ণ অফিসিয়াল WhatsApp:</span>
              <a
                href={generateChitrobornoWhatsAppUrl(directMessage || 'হ্যালো চিত্রবর্ণ...')}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-1 rounded-lg transition flex items-center gap-1"
                title="চিত্রবর্ণের অফিশিয়াল নম্বরে WhatsApp চ্যাট শুরু করুন"
              >
                <MessageSquare size={12} className="text-emerald-600" />
                <span>{CHITROBORNO_DEFAULT_WHATSAPP} এ চ্যাট</span>
              </a>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: Logs */}
      {activeTab === 'logs' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-xs space-y-0">
          {/* Header Bar */}
          <div className="p-3 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-gray-50/80">
            <div className="flex items-center gap-2">
              <Database size={15} className="text-gray-700 shrink-0" />
              <span className="font-bold text-gray-900 text-xs sm:text-sm">
                Automas SMS ডেলিভারি লগ ({filteredLogs.length})
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                মোট সফল: {automasSummary.totalSent}টি
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              {logs.length > 0 && (
                <button
                  onClick={async () => {
                    if (window.confirm('আপনি কি নিশ্চিত যে সকল মেসেজ লগ মুছে ফেলতে চান?')) {
                      try {
                        await fetch('/api/automation/logs', { method: 'DELETE' });
                        await loadData();
                      } catch (err) {
                        console.error('Failed to clear logs:', err);
                      }
                    }
                  }}
                  className="text-[11px] text-rose-600 hover:text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg flex items-center gap-1 font-semibold cursor-pointer shadow-2xs hover:bg-rose-100 transition"
                  title="সকল লগ মুছে ফেলুন"
                >
                  <Trash2 size={11} />
                  <span>লগ মুছুন</span>
                </button>
              )}
              <button
                onClick={() => loadData()}
                disabled={loading}
                className="text-[11px] text-gray-600 hover:text-gray-900 bg-white border border-gray-200 px-2.5 py-1 rounded-lg flex items-center gap-1 font-semibold cursor-pointer shadow-2xs hover:bg-gray-50 transition"
              >
                <RefreshCw size={11} className={loading ? 'animate-spin' : ''} /> 
                <span>রিফ্রেশ</span>
              </button>
            </div>
          </div>

          {/* Sub-Filters Pill Bar */}
          <div className="p-2.5 bg-gray-50/40 border-b border-gray-100 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            <button
              onClick={() => setLogFilter('automas_sent')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                logFilter === 'automas_sent'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <CheckCircle2 size={12} className={logFilter === 'automas_sent' ? 'text-white' : 'text-emerald-600'} />
              <span>Automas সফল SMS ({automasSummary.totalSent})</span>
            </button>

            <button
              onClick={() => setLogFilter('today')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                logFilter === 'today'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Clock size={12} className={logFilter === 'today' ? 'text-white' : 'text-blue-600'} />
              <span>আজকের ডেলিভারি ({automasSummary.todaySent})</span>
            </button>

            <button
              onClick={() => setLogFilter('failed')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                logFilter === 'failed'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <AlertCircle size={12} className={logFilter === 'failed' ? 'text-white' : 'text-rose-500'} />
              <span>ব্যর্থ SMS ({automasSummary.totalFailed})</span>
            </button>

            <button
              onClick={() => setLogFilter('all')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                logFilter === 'all'
                  ? 'bg-gray-800 text-white shadow-2xs'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              <span>সব লগ ({logs.length})</span>
            </button>
          </div>

          {/* Automas Expense Summary Banner */}
          <div className="p-3 bg-linear-to-r from-amber-50/90 via-yellow-50/50 to-emerald-50/80 border-b border-gray-200/80 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5 text-amber-950 font-bold">
                <Coins size={14} className="text-amber-600 shrink-0" />
                <span>Automas রেট: ৳{automasSummary.ratePerSms.toFixed(2)}/SMS</span>
                <button
                  type="button"
                  onClick={() => {
                    setRateInput(String(automasSummary.ratePerSms));
                    setShowRateModal(true);
                  }}
                  className="text-[10px] bg-amber-200/90 hover:bg-amber-300 text-amber-900 px-1.5 py-0.5 rounded font-semibold cursor-pointer transition"
                >
                  রেট পরিবর্তন
                </button>
              </div>

              <span className="text-gray-300">|</span>

              <div className="flex items-center gap-1 text-emerald-900 font-semibold">
                <span>আজকের কাটা হয়েছে:</span>
                <span className="font-bold text-emerald-800">৳{automasSummary.todaySpent.toFixed(2)}</span>
                <span className="text-[10px] text-emerald-700 font-normal">({automasSummary.todaySmsParts}টি SMS পার্ট)</span>
              </div>

              <span className="text-gray-300">|</span>

              <div className="flex items-center gap-1 text-gray-800 font-semibold">
                <span>সর্বমোট কাটা হয়েছে:</span>
                <span className="font-bold text-gray-900">৳{automasSummary.totalSpent.toFixed(2)}</span>
                <span className="text-[10px] text-gray-600 font-normal">({automasSummary.totalSmsParts}টি SMS পার্ট)</span>
              </div>
            </div>

            <div className="text-[11px] text-gray-500 font-medium">
              বাংলা ইউনিকোড: ৭০ অক্ষরের বেশি হলে প্রতি ৬৭ অক্ষরে ১টি SMS
            </div>
          </div>

          {/* Logs List Content */}
          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-xs space-y-1">
              <Database size={24} className="mx-auto text-gray-300 mb-1" />
              <p className="font-semibold text-gray-600">কোনো লগ পাওয়া যায়নি</p>
              <p className="text-[11px] text-gray-400">
                {logFilter === 'automas_sent'
                  ? 'Automas দিয়ে এখনও কোনো SMS পাঠানো হয়নি।'
                  : logFilter === 'today'
                  ? 'আজকের কোনো মেসেজ পাঠানো হয়নি।'
                  : logFilter === 'failed'
                  ? 'কোনো ব্যর্থ SMS নেই, সব মেসেজ সফল হয়েছে।'
                  : 'লগ তালিকা বর্তমানে খালি।'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
              {filteredLogs.map((log, idx) => {
                const automasId = getAutomasId(log);
                const typeBadge = getMessageTypeBadge(log.message_type);
                const isSent = log.status === 'sent';
                const createdDate = log.created_at ? new Date(log.created_at) : null;
                const formattedTime = createdDate 
                  ? `${createdDate.toLocaleDateString('bn-BD', { month: 'short', day: 'numeric' })}, ${createdDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'আজ';

                return (
                  <div key={log.id || idx} className="p-3.5 text-xs hover:bg-gray-50/60 transition flex flex-col gap-2">
                    {/* Log Row Header */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Status Badge */}
                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isSent 
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                        }`}>
                          {isSent ? (
                            <>
                              <CheckCircle2 size={11} className="text-emerald-600" />
                              Automas SMS Sent
                            </>
                          ) : (
                            <>
                              <AlertCircle size={11} className="text-rose-600" />
                              Delivery Failed
                            </>
                          )}
                        </span>

                        {/* Message Type Badge */}
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${typeBadge.color}`}>
                          {typeBadge.label}
                        </span>

                        {/* Recipient Role */}
                        <span className="text-[10px] bg-gray-100 text-gray-700 px-1.5 py-0.5 rounded font-medium capitalize">
                          {log.recipient_role === 'client' ? 'ক্লায়েন্ট' : log.recipient_role === 'worker' ? 'ক্রু' : 'অ্যাডমিন'}
                        </span>

                        {/* Automas Gateway ID if available */}
                        {automasId && (
                          <span className="text-[10px] bg-emerald-100/70 text-emerald-900 border border-emerald-300/60 font-mono px-1.5 py-0.5 rounded">
                            ID: #{automasId}
                          </span>
                        )}

                        {/* Cost & Parts Badge */}
                        {isSent && (
                          <span className="text-[10px] bg-amber-50 text-amber-950 border border-amber-200/90 font-semibold px-2 py-0.5 rounded flex items-center gap-1">
                            <Coins size={10} className="text-amber-600" />
                            <span>
                              খরচ: <strong>৳{calculateSmsCost(log.message_content, automasSummary.ratePerSms).cost.toFixed(2)}</strong>
                            </span>
                            <span className="text-amber-700/80 font-normal">
                              ({calculateSmsParts(log.message_content)}টি SMS • {(log.message_content || '').length} অক্ষর)
                            </span>
                          </span>
                        )}
                      </div>

                      {/* Timestamp */}
                      <span className="text-[10px] text-gray-500 font-mono flex items-center gap-1 shrink-0">
                        <Clock size={10} className="text-gray-400" />
                        {formattedTime}
                      </span>
                    </div>

                    {/* Recipient Details */}
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-gray-900">{log.recipient_name || 'প্রাপক'}</span>
                      <span className="text-gray-500 font-mono text-[11px] bg-gray-100 px-1.5 py-0.5 rounded">
                        {log.recipient_phone}
                      </span>
                    </div>

                    {/* Message Body */}
                    <div className="bg-gray-50 border border-gray-200/70 p-2.5 rounded-lg text-gray-700 text-[11px] leading-relaxed relative group">
                      <p className="whitespace-pre-line">{log.message_content}</p>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(log.message_content);
                          setCopiedId(log.id || `log_${idx}`);
                          setTimeout(() => setCopiedId(null), 2000);
                        }}
                        className="absolute top-2 right-2 p-1 bg-white border border-gray-200 rounded text-gray-500 hover:text-gray-800 shadow-2xs opacity-0 group-hover:opacity-100 transition cursor-pointer"
                        title="কপি করুন"
                      >
                        {copiedId === (log.id || `log_${idx}`) ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                      </button>
                    </div>

                    {/* Error details if failed */}
                    {log.status === 'failed' && (
                      <div className="text-[10px] text-rose-700 font-medium bg-rose-50 border border-rose-200 px-2 py-1 rounded">
                        ত্রুটির কারণ: {log.response_data?.error || log.response_data?.message || 'মোবাইল নম্বরে পাঠানো যায়নি'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Templates - Editable and Customizable */}
      {activeTab === 'templates' && (
        <div className="space-y-3">
          <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 flex items-start gap-2 text-xs text-amber-900">
            <Info size={15} className="text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">টেমপ্লেট কাস্টমাইজেশন সুবিধা:</p>
              <p className="text-[11px] text-amber-800/90 mt-0.5">
                নিচের যে কোনো টেমপ্লেটের “এডিট করুন” বাটনে ক্লিক করে বার্তা পরিবর্তন করতে পারবেন। ডায়নামিক ভেরিয়েবল যেমন <code className="bg-white/70 px-1 py-0.5 rounded font-mono text-[10px]">{`{clientName}`}</code> এক ক্লিকেই যোগ করা যাবে।
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {Object.entries(DEFAULT_TEMPLATES).map(([key, tpl]) => {
              const currentText = customTemplates[key] || tpl.templateText;
              const isCustomized = Boolean(customTemplates[key] && customTemplates[key] !== tpl.templateText);
              const isEditing = editingTemplateKey === key;
              const charCount = (isEditing ? templateDraftText : currentText).length;

              // Sample rendered preview
              const samplePreview = renderTemplate(
                isEditing ? templateDraftText : currentText,
                sampleVars,
                160
              );

              return (
                <div 
                  key={key} 
                  className={`bg-white rounded-xl border transition-all p-3.5 sm:p-4 shadow-2xs ${
                    isEditing ? 'border-amber-400 ring-2 ring-amber-100' : 'border-gray-200'
                  }`}
                >
                  {/* Template Header */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="font-bold text-gray-900 text-xs sm:text-sm truncate">
                        {tpl.title}
                      </h3>
                      {isCustomized && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                          কাস্টমাইজড
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                        charCount > 160 ? 'bg-rose-100 text-rose-700 font-bold' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {charCount}/160
                      </span>

                      {!isEditing && (
                        <button
                          onClick={() => handleStartEditTemplate(key)}
                          className="p-1.5 bg-gray-100 hover:bg-yellow-400 hover:text-gray-950 text-gray-700 rounded-lg transition text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          title="এডিট করুন"
                        >
                          <Edit3 size={12} />
                          <span className="hidden sm:inline text-[11px]">এডিট</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* If Editing Mode */}
                  {isEditing ? (
                    <div className="space-y-2.5 pt-1">
                      {/* Text Editor Box */}
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <label className="text-[11px] font-semibold text-gray-700">
                            টেমপ্লেট বার্তা লিখুন:
                          </label>
                          <span className={`text-[10px] font-mono ${templateDraftText.length > 160 ? 'text-rose-600 font-bold' : 'text-gray-500'}`}>
                            {templateDraftText.length} / ১৬০ ক্যারেক্টার
                          </span>
                        </div>
                        <textarea
                          value={templateDraftText}
                          onChange={e => setTemplateDraftText(e.target.value)}
                          rows={3}
                          className="w-full text-xs p-2.5 bg-gray-50 border border-gray-200 rounded-lg outline-none focus:border-yellow-500 transition leading-relaxed font-['Hind_Siliguri']"
                          placeholder="মেসেজের টেমপ্লেট লিখুন..."
                        />
                      </div>

                      {/* Quick Variable Chips */}
                      <div>
                        <span className="block text-[10px] font-semibold text-gray-500 mb-1">
                          ক্লিক করে ভেরিয়েবল যোগ করুন:
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {tpl.variables.map(v => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => handleInsertVariable(v)}
                              className="px-2 py-0.5 rounded text-[10px] bg-gray-100 hover:bg-yellow-100 hover:text-gray-950 text-gray-700 border border-gray-200 transition font-mono cursor-pointer flex items-center gap-1"
                              title={VARIABLE_DESCRIPTIONS[v] || v}
                            >
                              <span>+ {v}</span>
                              <span className="text-[9px] text-gray-400">({VARIABLE_DESCRIPTIONS[v] || ''})</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Live Sample Preview */}
                      <div className="bg-gray-50/80 rounded-lg p-2.5 border border-dashed border-gray-300">
                        <div className="flex items-center justify-between text-[10px] text-gray-500 mb-1 font-semibold">
                          <span>নমুনা লাইভ প্রিভিউ (মেসেজটি দেখতে যেমন হবে):</span>
                          <span className="font-mono">{samplePreview.length} chars</span>
                        </div>
                        <p className="text-xs text-gray-800 leading-relaxed font-['Hind_Siliguri']">
                          {samplePreview}
                        </p>
                      </div>

                      {/* Editor Action Buttons */}
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleResetTemplate(key)}
                          disabled={savingTemplate}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw size={12} />
                          <span>ডিফল্ট রিসেট</span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleCancelEditTemplate}
                            disabled={savingTemplate}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                          >
                            বাতিল
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSaveTemplate(key)}
                            disabled={savingTemplate}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-yellow-400 hover:bg-yellow-500 text-gray-950 transition flex items-center gap-1 shadow-2xs cursor-pointer disabled:opacity-50"
                          >
                            <Save size={12} className={savingTemplate ? 'animate-spin' : ''} />
                            <span>{savingTemplate ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Readonly Display Mode */
                    <div className="space-y-2">
                      <p className="bg-gray-50 p-2.5 rounded-lg text-xs text-gray-700 leading-relaxed font-['Hind_Siliguri'] border border-gray-100">
                        {currentText}
                      </p>

                      <div className="flex items-center justify-between text-[10px] text-gray-400">
                        <div className="flex items-center gap-1 truncate max-w-[70%]">
                          <span className="font-semibold text-gray-500">ভেরিয়েবল:</span>
                          <span className="font-mono truncate">{tpl.variables.join(', ')}</span>
                        </div>
                        <button
                          onClick={() => handleCopyText(currentText, key)}
                          className="text-gray-500 hover:text-gray-800 flex items-center gap-0.5 cursor-pointer"
                        >
                          {copiedId === key ? (
                            <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
                              <Check size={10} /> কপি হয়েছে
                            </span>
                          ) : (
                            <span className="flex items-center gap-0.5">
                              <Copy size={10} /> কপি
                            </span>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Broadcast Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-4 sm:p-5 shadow-xl border border-gray-100 space-y-4 font-['Hind_Siliguri',sans-serif]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-100 text-yellow-800 flex items-center justify-center shrink-0">
                <Megaphone size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  ব্রডকাস্ট SMS নিশ্চিতকরণ
                </h3>
                <p className="text-xs text-gray-500">
                  চিত্রবর্ণের অফিশিয়াল গেটওয়ে (8809617642754) থেকে পাঠানো হবে।
                </p>
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 space-y-2 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>নির্বাচিত প্রাপক:</span>
                <span className="font-bold text-gray-900">{selectedClientPhones.size} জন ক্লায়েন্ট</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>মেসেজ সাইজ ও পার্টস:</span>
                <span className="font-bold text-gray-900">
                  {broadcastMessage.length} অক্ষর ({calculateSmsParts(broadcastMessage)}টি SMS প্রতি গ্রাহক)
                </span>
              </div>
              <div className="flex justify-between items-center text-amber-950 bg-amber-50 p-2 rounded-lg border border-amber-200">
                <span className="font-semibold flex items-center gap-1">
                  <Coins size={12} className="text-amber-600" />
                  <span>Automas চার্জ (@৳{automasSummary.ratePerSms.toFixed(2)}):</span>
                </span>
                <span className="font-bold text-emerald-800 text-sm">
                  ৳{(selectedClientPhones.size * calculateSmsParts(broadcastMessage) * automasSummary.ratePerSms).toFixed(2)}
                </span>
              </div>
              <div className="border-t border-gray-200/80 pt-2 mt-2">
                <span className="text-[11px] font-semibold text-gray-500 block mb-1">নমুনা বার্তা:</span>
                <p className="text-gray-700 bg-white p-2 rounded-lg border border-gray-200/70 text-[11px] leading-relaxed line-clamp-3 font-mono">
                  {broadcastMessage
                    .split('{clientName}').join('সাদমান আলিফ')
                    .split('{chitrobornoPhone}').join(CHITROBORNO_DEFAULT_WHATSAPP)
                    .split('{chitrobornoWhatsApp}').join(CHITROBORNO_DEFAULT_WHATSAPP)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-xl transition cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleExecuteBroadcast}
                className="px-4 py-2 text-xs font-bold text-gray-950 bg-yellow-400 hover:bg-yellow-500 rounded-xl transition cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Send size={13} />
                <span>হ্যাঁ, SMS পাঠানো শুরু করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Broadcasting Progress Modal */}
      {isBroadcasting && broadcastProgress && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-gray-100 text-center space-y-4 font-['Hind_Siliguri',sans-serif]">
            <div className="w-12 h-12 rounded-full bg-yellow-100 text-yellow-800 flex items-center justify-center mx-auto animate-bounce">
              <Megaphone size={24} />
            </div>

            <div className="space-y-1">
              <h3 className="text-sm font-bold text-gray-900">
                SMS পাঠানো হচ্ছে...
              </h3>
              <p className="text-xs text-gray-500">
                অনুগ্রহ করে অপেক্ষা করুন, প্রতিটি ক্লায়েন্টকে চিত্রবর্ণ থেকে বার্তা পাঠানো হচ্ছে।
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-yellow-400 h-full transition-all duration-300 rounded-full animate-pulse"
                  style={{ width: '100%' }}
                />
              </div>
              <div className="text-[11px] text-gray-600 font-semibold">
                মোট প্রাপক: {broadcastProgress.total} জন
              </div>
            </div>

            <div className="text-[10px] text-gray-400">
              গেটওয়ে: Automas API • Sender: 8809617642754
            </div>
          </div>
        </div>
      )}

      {/* Automas Rate Setting Modal */}
      {showRateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-4 sm:p-5 shadow-xl border border-gray-100 space-y-4 font-['Hind_Siliguri',sans-serif]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-100 text-yellow-800 flex items-center justify-center shrink-0">
                <Coins size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Automas প্রতি SMS চার্জ রেট
                </h3>
                <p className="text-xs text-gray-500">
                  Automas গেটওয়ে প্রতি SMS পার্টে যত টাকা চার্জ করে তা সেট করুন।
                </p>
              </div>
            </div>

            <form onSubmit={handleUpdateRate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  প্রতি SMS রেট (টাকায়)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-gray-500 text-sm">৳</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.05"
                    max="10"
                    value={rateInput}
                    onChange={e => setRateInput(e.target.value)}
                    required
                    className="w-full text-sm font-bold pl-7 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-yellow-500 focus:bg-white transition"
                    placeholder="0.35"
                  />
                </div>
                <p className="text-[11px] text-gray-500 mt-1.5 leading-relaxed">
                  টিপস: বাংলা ইউনিকোড মেসেজে ৭০ অক্ষরের বেশি হলে টেলিকম নিয়মে প্রতি ৬৭ অক্ষরে ১টি করে SMS চার্জ হবে।
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowRateModal(false)}
                  className="px-3 py-2 text-xs font-semibold text-gray-600 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-xl transition cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingRate}
                  className="px-4 py-2 text-xs font-bold text-gray-950 bg-yellow-400 hover:bg-yellow-500 rounded-xl transition cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {savingRate ? 'সেভ হচ্ছে...' : 'সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
