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
  Trash2
} from 'lucide-react';
import { StorageService } from '../../services/storageService';
import { 
  buildDailyAutomationQueue, 
  generateWhatsAppUrl, 
  DEFAULT_TEMPLATES, 
  renderTemplate 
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
  '{crewDutyCount}': 'ক্রু ডিউটি সংখ্যা'
};

export const AutomationDashboard: React.FC<AutomationDashboardProps> = ({ onSelectBooking }) => {
  const [activeTab, setActiveTab] = useState<'today_queue' | 'quick_send' | 'logs' | 'templates'>('today_queue');
  const [filterType, setFilterType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [runningJob, setRunningJob] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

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

    const totalSent = serverAutomas?.totalSent !== undefined 
      ? Math.max(serverAutomas.totalSent, sentLogs.length) 
      : sentLogs.length;

    const todaySentCount = serverAutomas?.todaySent !== undefined 
      ? Math.max(serverAutomas.todaySent, todaySent.length) 
      : todaySent.length;

    const totalFailed = serverAutomas?.totalFailed !== undefined 
      ? Math.max(serverAutomas.totalFailed, failedLogs.length) 
      : failedLogs.length;

    const todayFailedCount = serverAutomas?.todayFailed !== undefined 
      ? Math.max(serverAutomas.todayFailed, todayFailed.length) 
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

  // Filtered Logs for Tab 3 (Logs)
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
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
  }, [logs, logFilter, todayStr]);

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
      <div className="grid grid-cols-4 gap-1 bg-gray-100/90 p-1 rounded-xl text-xs font-semibold">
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
          className={`py-2 rounded-lg text-center transition cursor-pointer flex items-center justify-center gap-1 ${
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
              {filteredQueue.map(item => {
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
                    key={item.id}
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
                      <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-gray-200/60 text-[10px] text-gray-400 font-mono">
                        <span className={charCount > 160 ? 'text-rose-600 font-bold' : 'text-gray-500'}>
                          {charCount}/160 chars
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
                <span className={`text-[10px] font-mono ${directMessage.length > 160 ? 'text-rose-600 font-bold' : 'text-gray-400'}`}>
                  {directMessage.length}/160 chars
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
    </div>
  );
};
