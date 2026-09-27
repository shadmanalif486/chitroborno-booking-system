// SMS & WhatsApp Automation Utilities for Chitroborno
import { BookingData, WorkerAssignment, User, AutomationQueueItem, MessageType } from '../types';

export const CHITROBORNO_DEFAULT_WHATSAPP = '01779491166';
export const CHITROBORNO_DEFAULT_WHATSAPP_NORMALIZED = '8801779491166';
export const DEFAULT_AUTOMAS_RATE_PER_SMS = 0.35; // BDT 0.35 per SMS part

/**
 * Calculate telecom SMS parts (Unicode/Bangla <= 70 chars = 1 SMS, >70 is 67 chars/part; English <= 160 chars = 1 SMS, >160 is 153 chars/part)
 */
export function calculateSmsParts(text: string | null | undefined): number {
  if (!text || text.trim().length === 0) return 1;
  const isUnicode = /[^\u0000-\u007F]/.test(text);
  const len = text.length;
  if (isUnicode) {
    if (len <= 70) return 1;
    return Math.ceil(len / 67);
  } else {
    if (len <= 160) return 1;
    return Math.ceil(len / 153);
  }
}

/**
 * Calculate estimated Automas cost in BDT for a given message text
 */
export function calculateSmsCost(text: string | null | undefined, ratePerSms: number = DEFAULT_AUTOMAS_RATE_PER_SMS): { parts: number; cost: number; isUnicode: boolean; charCount: number } {
  const charCount = text ? text.length : 0;
  const isUnicode = text ? /[^\u0000-\u007F]/.test(text) : false;
  const parts = calculateSmsParts(text);
  const cost = Number((parts * ratePerSms).toFixed(2));
  return { parts, cost, isUnicode, charCount };
}

/**
 * Generate click-to-chat URL directly to Chitroborno Official WhatsApp (01779491166)
 */
export function generateChitrobornoWhatsAppUrl(text: string = ''): string {
  const encoded = encodeURIComponent(text);
  return `https://wa.me/${CHITROBORNO_DEFAULT_WHATSAPP_NORMALIZED}${encoded ? `?text=${encoded}` : ''}`;
}

export const DEFAULT_TEMPLATES = {
  client_10_days: {
    id: 'client_10_days',
    title: '১০ দিন আগের ক্লায়েন্ট রিমাইন্ডার (Client 10-Day Reminder)',
    category: 'client' as const,
    channel: 'sms' as const,
    templateText: 'প্রিয় {clientName}, আপনার {eventTitle} ইভেন্টের ১০ দিন বাকি ({eventDate})। কোনো জিজ্ঞাসা বা পরিবর্তন থাকলে কল/WhatsApp করুন: 01779491166। - চিত্রবর্ণ',
    variables: ['{clientName}', '{eventTitle}', '{eventDate}']
  },
  client_1_day: {
    id: 'client_1_day',
    title: '১ দিন আগের ক্লায়েন্ট ফাইনাল রিমাইন্ডার (Client 1-Day Reminder)',
    category: 'client' as const,
    channel: 'sms' as const,
    templateText: 'প্রিয় {clientName}, কাল {eventDate} আপনার {eventTitle} ইভেন্ট। লোকেশন: {eventLocation}। বকেয়া: ৳{dueAmount}। নির্ধারিত সময়ে টিম উপস্থিত থাকবে। - চিত্রবর্ণ',
    variables: ['{clientName}', '{eventTitle}', '{eventDate}', '{eventLocation}', '{dueAmount}']
  },
  client_anniversary: {
    id: 'client_anniversary',
    title: 'বিবাহবার্ষিকী শুভেচ্ছা (Wedding Anniversary Wish)',
    category: 'client' as const,
    channel: 'sms' as const,
    templateText: 'শুভ বিবাহবার্ষিকী {clientName}! চিত্রবর্ণ পরিবারের পক্ষ থেকে আপনাদের জানাই আন্তরিক ভালোবাসা ও অফুরন্ত শুভেচ্ছা। দাম্পত্য জীবন সুখের হোক। - চিত্রবর্ণ',
    variables: ['{clientName}']
  },
  client_1_month: {
    id: 'client_1_month',
    title: '১ মাস পূর্তিতে ক্লায়েন্ট শুভেচ্ছা (1-Month Milestone Wish)',
    category: 'client' as const,
    channel: 'sms' as const,
    templateText: 'প্রিয় {clientName}, দেখতে দেখতে আপনাদের শুভ বিবাহের ১ মাস পূর্ণ হলো! চিত্রবর্ণ পরিবারের পক্ষ থেকে জানাই আন্তরিক শুভেচ্ছা ও শুভকামনা। - চিত্রবর্ণ',
    variables: ['{clientName}', '{eventTitle}']
  },
  client_6_months: {
    id: 'client_6_months',
    title: '৬ মাস পূর্তিতে ক্লায়েন্ট শুভেচ্ছা (6-Month Milestone Wish)',
    category: 'client' as const,
    channel: 'sms' as const,
    templateText: 'প্রিয় {clientName}, দেখতে দেখতে আপনাদের শুভ বিবাহের ৬ মাস পূর্ণ হলো! চিত্রবর্ণ পরিবারের পক্ষ থেকে জানাই অফুরন্ত ভালোবাসা ও শুভকামনা। - চিত্রবর্ণ',
    variables: ['{clientName}', '{eventTitle}']
  },
  worker_1_day: {
    id: 'worker_1_day',
    title: '১ দিন আগে ওয়ার্কার ডিউটি অ্যালার্ট (Crew Duty Alert)',
    category: 'worker' as const,
    channel: 'sms' as const,
    templateText: 'ডিউটি অ্যালার্ট: {workerName}, কাল {eventDate} আপনার ইভেন্ট ডিউটি। এখনই চিত্রবর্ণ অফিসে কল/WhatsApp দিয়ে জেনে নিন কালকে আপনার কখন শিডিউল: 01779491166। - চিত্রবর্ণ',
    variables: ['{workerName}', '{eventDate}', '{eventTitle}', '{eventLocation}']
  },
  admin_daily_summary: {
    id: 'admin_daily_summary',
    title: 'অ্যাডমিন দৈনিক অটোমেশন সারাংশ (Admin Daily Summary)',
    category: 'admin' as const,
    channel: 'sms' as const,
    templateText: 'চিত্রবর্ণ আপডেট ({todayDate}): কালকের ইভেন্ট {tomorrowEventsCount}টি, ১০ দিন বাকি {tenDaysEventsCount}টি, অ্যানিভার্সারি {anniversaryCount}টি, ক্রু {crewDutyCount}টি, ১/৬ মাস পূর্তি {milestoneCount}টি।',
    variables: ['{todayDate}', '{tomorrowEventsCount}', '{tenDaysEventsCount}', '{anniversaryCount}', '{crewDutyCount}', '{milestoneCount}']
  }
};

/**
 * Standardize Bangladesh mobile number:
 * 01712345678 -> 8801712345678
 * +8801712345678 -> 8801712345678
 * 8801712345678 -> 8801712345678
 */
export function normalizeBdPhoneNumber(phone: string | undefined | null): string {
  if (!phone) return '';
  let cleaned = String(phone).replace(/[^\d+]/g, '').trim();
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }
  if (cleaned.startsWith('01') && cleaned.length === 11) {
    return '88' + cleaned;
  }
  if (cleaned.startsWith('8801') && cleaned.length === 13) {
    return cleaned;
  }
  return cleaned;
}

/**
 * Helper to calculate difference in calendar days between two YYYY-MM-DD dates
 */
export function getDaysDiff(targetDateStr: string, baseDateStr?: string): number {
  if (!targetDateStr) return NaN;
  const base = baseDateStr ? new Date(baseDateStr) : new Date();
  base.setHours(0, 0, 0, 0);

  const target = new Date(targetDateStr);
  target.setHours(0, 0, 0, 0);

  const diffTime = target.getTime() - base.getTime();
  return Math.round(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Check if today is the anniversary of a past date (same month and day, previous year)
 */
export function isAnniversaryToday(eventDateStr: string, today: Date = new Date()): boolean {
  if (!eventDateStr) return false;
  const eventDate = new Date(eventDateStr);
  if (isNaN(eventDate.getTime())) return false;

  // Check if it happened in an earlier year
  const isPastYear = eventDate.getFullYear() < today.getFullYear();
  const isSameMonth = eventDate.getMonth() === today.getMonth();
  const isSameDate = eventDate.getDate() === today.getDate();

  return isPastYear && isSameMonth && isSameDate;
}

/**
 * Check if today is exactly N months after an event date
 */
export function isMonthsAfterToday(eventDateStr: string, targetMonths: number, baseDateStr?: string): boolean {
  if (!eventDateStr) return false;
  const eventDate = new Date(eventDateStr);
  if (isNaN(eventDate.getTime())) return false;

  const today = baseDateStr ? new Date(baseDateStr) : new Date();
  today.setHours(0, 0, 0, 0);

  // Must have occurred before today
  if (eventDate.getTime() >= today.getTime()) return false;

  // Difference in calendar months
  const yearDiff = today.getFullYear() - eventDate.getFullYear();
  const monthDiff = (yearDiff * 12) + (today.getMonth() - eventDate.getMonth());

  if (monthDiff !== targetMonths) return false;

  const eventDay = eventDate.getDate();
  const todayDay = today.getDate();

  if (eventDay === todayDay) return true;

  // Handle month-end differences (e.g. event was on the 31st, but current month has 30 or 28 days)
  const daysInCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  if (eventDay > daysInCurrentMonth && todayDay === daysInCurrentMonth) {
    return true;
  }

  return false;
}

/**
 * Replace placeholder variables in template and enforce <= 160 characters
 */
export function renderTemplate(template: string, vars: Record<string, string | number>, maxLen: number = 160): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    const placeholder = key.startsWith('{') ? key : `{${key}}`;
    result = result.split(placeholder).join(String(value ?? ''));
  }
  result = result.trim();
  if (maxLen > 0 && result.length > maxLen) {
    result = result.substring(0, maxLen - 1).trim() + '…';
  }
  return result;
}

/**
 * Generate 1-Click WhatsApp click URL
 */
export function generateWhatsAppUrl(phone: string, text: string): string {
  const normPhone = normalizeBdPhoneNumber(phone);
  return `https://wa.me/${normPhone}?text=${encodeURIComponent(text)}`;
}

/**
 * Scan all bookings and assignments to build the full automation queue for a specific day
 */
export function buildDailyAutomationQueue(
  bookings: BookingData[],
  assignments: WorkerAssignment[],
  users: User[],
  todayStr: string = new Date().toISOString().split('T')[0],
  customTemplates: Record<string, string> = {}
): AutomationQueueItem[] {
  const queue: AutomationQueueItem[] = [];
  const today = new Date(todayStr);

  const getTpl = (key: keyof typeof DEFAULT_TEMPLATES) => {
    return customTemplates[key] || DEFAULT_TEMPLATES[key].templateText;
  };

  // Helper to extract primary date and name from booking
  bookings.forEach(b => {
    // Determine main event date (priority: weddingDate || bookingDate || holudDate || receptionDate)
    const dates = [
      { date: b.weddingDate, title: `${b.packageName || 'Wedding'} (Wedding)` },
      { date: b.bookingDate, title: `${b.packageName || 'Event'} Coverage` },
      { date: b.holudDate, title: `${b.packageName || 'Event'} (Gaye Holud)` },
      { date: b.receptionDate, title: `${b.packageName || 'Event'} (Reception)` },
      { date: b.otherEventDate, title: `${b.packageName || 'Special'} Event` },
    ].filter(d => !!d.date);

    const clientName = b.clientName || b.brideName || b.groomName || 'Client';
    const clientPhone = b.clientPhone;
    const dueAmount = b.dueAmount || Math.max(0, (b.totalPrice || 0) - (b.advancePayment || 0) - (Number((b as any).paidAmount) || 0));

    // For each valid event date in the booking:
    dates.forEach(d => {
      if (!d.date) return;
      const daysDiff = getDaysDiff(d.date, todayStr);

      // 1. Client 10-Days Reminder
      if (daysDiff === 10 && clientPhone) {
        const text = renderTemplate(getTpl('client_10_days'), {
          clientName,
          eventTitle: d.title,
          eventDate: d.date
        });
        queue.push({
          id: `client_10_${b.id}_${d.date}`,
          type: 'client_10_days',
          channel: 'sms',
          targetDate: d.date,
          daysDiff: 10,
          recipientPhone: clientPhone,
          recipientName: clientName,
          recipientRole: 'client',
          bookingId: String(b.id),
          eventTitle: d.title,
          eventDate: d.date,
          eventLocation: b.eventLocation,
          dueAmount,
          messageDraft: text,
          whatsappUrl: generateWhatsAppUrl(clientPhone, text),
          isAlreadySentToday: false
        });
      }

      // 2. Client 1-Day (Tomorrow) Reminder
      if (daysDiff === 1 && clientPhone) {
        const text = renderTemplate(getTpl('client_1_day'), {
          clientName,
          eventTitle: d.title,
          eventDate: d.date,
          eventLocation: b.eventLocation || 'Dhaka',
          dueAmount: dueAmount.toLocaleString()
        });
        queue.push({
          id: `client_1_${b.id}_${d.date}`,
          type: 'client_1_day',
          channel: 'sms',
          targetDate: d.date,
          daysDiff: 1,
          recipientPhone: clientPhone,
          recipientName: clientName,
          recipientRole: 'client',
          bookingId: String(b.id),
          eventTitle: d.title,
          eventDate: d.date,
          eventLocation: b.eventLocation,
          dueAmount,
          messageDraft: text,
          whatsappUrl: generateWhatsAppUrl(clientPhone, text),
          isAlreadySentToday: false
        });
      }

      // 3. Client Anniversary (Past Year, Same Month & Day) - max 1 per booking
      if (isAnniversaryToday(d.date, today) && clientPhone) {
        const alreadyInQueue = queue.some(q => q.type === 'client_anniversary' && q.bookingId === String(b.id));
        if (!alreadyInQueue) {
          const text = renderTemplate(getTpl('client_anniversary'), {
            clientName
          });
          queue.push({
            id: `client_anni_${b.id}_${todayStr}`,
            type: 'client_anniversary',
            channel: 'sms',
            targetDate: d.date,
            daysDiff: 365,
            recipientPhone: clientPhone,
            recipientName: clientName,
            recipientRole: 'client',
            bookingId: String(b.id),
            eventTitle: `Happy Anniversary (${d.title})`,
            eventDate: d.date,
            messageDraft: text,
            whatsappUrl: generateWhatsAppUrl(clientPhone, text),
            isAlreadySentToday: false
          });
        }
      }
    });

    // 4. Milestone Wishes (1-Month & 6-Months): Strictly for Wedding date, and only for events held from July 2026 onwards (>= '2026-07-01')
    const weddingDate = b.weddingDate || (b.eventType === 'wedding' ? b.bookingDate : null);
    if (weddingDate && weddingDate >= '2026-07-01' && clientPhone) {
      // 1-Month Milestone Wish
      if (isMonthsAfterToday(weddingDate, 1, todayStr)) {
        const alreadyInQueue = queue.some(q => q.type === 'client_1_month' && q.bookingId === String(b.id));
        if (!alreadyInQueue) {
          const text = renderTemplate(getTpl('client_1_month'), {
            clientName,
            eventTitle: 'শুভ বিবাহ'
          });
          queue.push({
            id: `client_1m_${b.id}_${todayStr}`,
            type: 'client_1_month',
            channel: 'sms',
            targetDate: weddingDate,
            daysDiff: -30,
            recipientPhone: clientPhone,
            recipientName: clientName,
            recipientRole: 'client',
            bookingId: String(b.id),
            eventTitle: `বিবাহের ১ মাস পূর্তি`,
            eventDate: weddingDate,
            messageDraft: text,
            whatsappUrl: generateWhatsAppUrl(clientPhone, text),
            isAlreadySentToday: false
          });
        }
      }

      // 6-Months Milestone Wish
      if (isMonthsAfterToday(weddingDate, 6, todayStr)) {
        const alreadyInQueue = queue.some(q => q.type === 'client_6_months' && q.bookingId === String(b.id));
        if (!alreadyInQueue) {
          const text = renderTemplate(getTpl('client_6_months'), {
            clientName,
            eventTitle: 'শুভ বিবাহ'
          });
          queue.push({
            id: `client_6m_${b.id}_${todayStr}`,
            type: 'client_6_months',
            channel: 'sms',
            targetDate: weddingDate,
            daysDiff: -180,
            recipientPhone: clientPhone,
            recipientName: clientName,
            recipientRole: 'client',
            bookingId: String(b.id),
            eventTitle: `বিবাহের ৬ মাস পূর্তি`,
            eventDate: weddingDate,
            messageDraft: text,
            whatsappUrl: generateWhatsAppUrl(clientPhone, text),
            isAlreadySentToday: false
          });
        }
      }
    }
  });

  // 5. Worker 1-Day Reminder (From assignments)
  const usersMap = new Map(users.map(u => [String(u.id), u]));

  assignments.forEach(a => {
    // Check main eventDate or schedule dates
    const scheduleDates = (a.eventSchedule && a.eventSchedule.length > 0)
      ? a.eventSchedule.map(s => ({ date: s.date, title: `${a.eventTitle} (${s.subject || 'Coverage'})` }))
      : [{ date: a.eventDate, title: a.eventTitle }];

    const worker = usersMap.get(String(a.workerId));
    const workerName = worker?.name || 'Photographer/Cinematographer';
    const workerPhone = worker?.phone;

    scheduleDates.forEach(sd => {
      if (!sd.date) return;
      const daysDiff = getDaysDiff(sd.date, todayStr);

      if (daysDiff === 1 && workerPhone) {
        const text = renderTemplate(getTpl('worker_1_day'), {
          workerName,
          eventDate: sd.date,
          eventTitle: sd.title,
          eventLocation: a.eventLocation || 'Location as discussed'
        });
        queue.push({
          id: `worker_1_${a.id}_${sd.date}`,
          type: 'worker_1_day',
          channel: 'sms',
          targetDate: sd.date,
          daysDiff: 1,
          recipientPhone: workerPhone,
          recipientName: workerName,
          recipientRole: 'worker',
          assignmentId: String(a.id),
          bookingId: a.bookingId ? String(a.bookingId) : undefined,
          eventTitle: sd.title,
          eventDate: sd.date,
          eventLocation: a.eventLocation,
          messageDraft: text,
          whatsappUrl: generateWhatsAppUrl(workerPhone, text),
          isAlreadySentToday: false
        });
      }
    });
  });

  // 5. Admin Daily Summary (Strict Rule: ONLY if there is at least 1 update today)
  const totalUpdatesToday = queue.length;
  if (totalUpdatesToday > 0) {
    const adminUser = users.find(u => u.role === 'admin' && u.phone);
    const adminPhone = adminUser?.phone || CHITROBORNO_DEFAULT_WHATSAPP;

    const tomorrowCount = queue.filter(q => q.type === 'client_1_day').length;
    const tenDaysCount = queue.filter(q => q.type === 'client_10_days').length;
    const anniversaryCount = queue.filter(q => q.type === 'client_anniversary').length;
    const milestoneCount = queue.filter(q => q.type === 'client_1_month' || q.type === 'client_6_months').length;
    const crewCount = queue.filter(q => q.type === 'worker_1_day').length;

    const adminText = renderTemplate(getTpl('admin_daily_summary'), {
      todayDate: todayStr,
      tomorrowEventsCount: tomorrowCount,
      tenDaysEventsCount: tenDaysCount,
      anniversaryCount,
      crewDutyCount: crewCount,
      milestoneCount
    });

    queue.push({
      id: `admin_summary_${todayStr}`,
      type: 'admin_daily_summary',
      channel: 'sms',
      targetDate: todayStr,
      daysDiff: 0,
      recipientPhone: adminPhone,
      recipientName: adminUser?.name ? `Admin (${adminUser.name})` : 'অ্যাডমিন সারাংশ',
      recipientRole: 'admin',
      eventTitle: `দৈনিক সারাংশ (${totalUpdatesToday}টি আপডেট)`,
      eventDate: todayStr,
      messageDraft: adminText,
      whatsappUrl: generateWhatsAppUrl(adminPhone, adminText),
      isAlreadySentToday: false
    });
  }

  return queue;
}
