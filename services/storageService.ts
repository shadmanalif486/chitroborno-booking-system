import { supabase } from '../lib/supabase';
import { User, BookingData, BookingPaymentEntry, UserRole, WorkerAssignment, MessageLog, MessageTemplate } from '../types';

// Helper to race a promise with a timeout
const withTimeout = <T>(promise: Promise<T>, timeoutMs: number, fallbackValue: T): Promise<T> => {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallbackValue), timeoutMs))
  ]);
};

// Helper to map DB snake_case to App camelCase
const mapMessageLog = (l: any): MessageLog => ({
  id: String(l.id),
  recipientPhone: l.recipient_phone,
  recipientName: l.recipient_name || '',
  recipientRole: l.recipient_role || 'client',
  bookingId: l.booking_id ? String(l.booking_id) : undefined,
  assignmentId: l.assignment_id ? String(l.assignment_id) : undefined,
  messageType: l.message_type,
  channel: l.channel || 'sms',
  scheduledDate: l.scheduled_date || '',
  messageContent: l.message_content || '',
  status: l.status || 'pending',
  responseData: l.response_data,
  createdAt: l.created_at || new Date().toISOString()
});

const mapProfile = (p: any): User => ({
  id: p.id,
  name: p.name,
  email: p.email,
  phone: p.phone,
  role: p.role as UserRole,
  joinedDate: p.joined_date,
  photoUrl: p.photo_url
});

const normalizePaymentHistory = (entries: any): BookingPaymentEntry[] => {
  if (!Array.isArray(entries)) return [];
  return entries
    .map((item: any, idx: number) => ({
      id: String(item?.id || `pay_${idx}_${Date.now()}`),
      amount: Number(item?.amount || 0),
      date: typeof item?.date === 'string' ? item.date : '',
      note: typeof item?.note === 'string' && item.note.trim() ? item.note.trim() : undefined,
      recordedAt: typeof item?.recordedAt === 'string' ? item.recordedAt : undefined
    }))
    .filter((entry: BookingPaymentEntry) => Number.isFinite(entry.amount) && entry.amount > 0);
};

const parseBookingPaymentMeta = (rawEventDetails: any, rawPaymentHistory: any, rawPaidDate: any): { paidDate: string; paymentHistory: BookingPaymentEntry[] } => {
  let paidDate = typeof rawPaidDate === 'string' ? rawPaidDate : '';
  let paymentHistory: BookingPaymentEntry[] = normalizePaymentHistory(rawPaymentHistory);

  if (rawEventDetails) {
    try {
      const parsed = typeof rawEventDetails === 'string' ? JSON.parse(rawEventDetails) : rawEventDetails;
      if (parsed && typeof parsed === 'object') {
        if (paymentHistory.length === 0 && Array.isArray(parsed.paymentHistory)) {
          paymentHistory = normalizePaymentHistory(parsed.paymentHistory);
        }
        if (!paidDate && typeof parsed.paidDate === 'string') {
          paidDate = parsed.paidDate;
        }
      }
    } catch {
      // Ignore non-JSON legacy text in event_details
    }
  }

  if (!paidDate && paymentHistory.length > 0) {
    paidDate = paymentHistory[paymentHistory.length - 1].date || '';
  }

  return { paidDate, paymentHistory };
};

const serializePaymentMeta = (booking: BookingData): string | null => {
  const history = normalizePaymentHistory(booking.paymentHistory);
  const paidDate = booking.paidDate || (history.length > 0 ? history[history.length - 1].date : '');
  if (history.length === 0 && !paidDate) return null;
  return JSON.stringify({
    paidDate,
    paymentHistory: history
  });
};

const mapBooking = (b: any): BookingData => {
  const safeB = b || {};
  const isPublicVal = safeB.is_public === false ? false : true;
  const totalPrice = Number(safeB.total_price || 0);
  const advancePayment = Number(safeB.advance_payment || 0);
  const rawPaid = safeB.paid_amount ?? safeB.advance_paid;
  const paidAmount = rawPaid !== null && rawPaid !== undefined && rawPaid !== '' ? Number(rawPaid) : 0;
  const safePaidAmount = Number.isFinite(paidAmount) ? paidAmount : 0;
  const paymentMeta = parseBookingPaymentMeta(safeB.event_details, safeB.payment_history, safeB.paid_date);
  const computedDue = Math.max(0, totalPrice - advancePayment - safePaidAmount);
  const rawStatus = safeB.status ? safeB.status.toLowerCase() as any : 'pending';
  const storedDue = safeB.due_amount !== null && safeB.due_amount !== undefined ? Number(safeB.due_amount) : computedDue;
  return {
    id: String(safeB.id || ''),
    clientId: String(safeB.client_id || ''),
    clientName: safeB.client_name || '',
    clientEmail: safeB.client_email || '',
    clientPhone: safeB.client_phone || '',
    address: safeB.address || '',
    bookingDate: safeB.booking_date || (safeB.submission_date ? safeB.submission_date.split('T')[0] : ''),
    groomName: safeB.groom_name || '',
    brideName: safeB.bride_name || '',
    holudDate: safeB.holud_date || '',
    weddingDate: safeB.wedding_date || '',
    receptionDate: safeB.reception_date || '',
    otherEventDate: safeB.other_event_date || '',
    eventLocation: safeB.event_location || '',
    photographerCount: Number(safeB.photographer_count || 0),
    cinematographerCount: Number(safeB.cinematographer_count || 0),
    droneDuration: safeB.drone_duration || '',
    totalPrice,
    advancePayment,
    paidAmount: safePaidAmount,
    paidDate: paymentMeta.paidDate || undefined,
    paymentHistory: paymentMeta.paymentHistory,
    paymentMethodNumber: safeB.payment_method_number || '',
    dueAmount: rawStatus === 'completed' ? storedDue : Math.max(0, storedDue),
    status: rawStatus,
    submissionDate: safeB.submission_date || '',
    galleryLink: safeB.gallery_link || '',
    clientDeliveryDate: safeB.client_delivery_date || '',
    videoGalleryLink: safeB.video_gallery_link || '',
    videoDeliveryDate: safeB.video_delivery_date || '',
    instantPhotoDelivery: !!safeB.instant_photo_delivery, 
    eventPin: safeB.event_pin || '',
    packageName: safeB.package_name || '',
    isPublic: isPublicVal,
    coverPhotoUrl: safeB.cover_photo_url || '',
    needsAlbum: !!safeB.needs_album,
    needsPendrive: !!safeB.needs_pendrive,
    eventType: safeB.event_type || 'wedding',
    companyName: safeB.company_name || '',
    personName: safeB.person_name || '',
    birthdayAge: safeB.birthday_age || '',
    shootType: safeB.shoot_type || '',
    extraDates: Array.isArray(safeB.extra_dates) ? safeB.extra_dates : []
  };
};

const mapAssignment = (a: any): WorkerAssignment => ({
  id: String(a.id),
  workerId: a.worker_id,
  bookingId: a.booking_id,
  eventTitle: a.event_title,
  eventDate: a.event_date,
  eventTime: a.event_time,
  eventSchedule: a.event_schedule,
  eventLocation: a.event_location,
  brideName: a.bride_name,
  groomName: a.groom_name,
  paymentAmount: a.payment_amount,
  paidAmount: a.paid_amount,
  fileDeliveryDate: a.file_delivery_date,
  deliveryTime: a.delivery_time,
  fileStatus: a.file_status || 'pending',
  status: a.status
});

// Helper: Convert empty strings or undefined to null for DB
const toNullable = (val: string | number | undefined | null) => {
    if (val === undefined || val === null) return null;
    if (typeof val === 'string' && val.trim() === '') return null;
    return val;
};

const toNullableNum = (val: any) => {
    const num = Number(val);
    return isNaN(num) ? 0 : num;
};

export const StorageService = {
  // --- Packages ---
  fetchPackages: async (): Promise<any[]> => {
    try {
      const { data, error } = await supabase.from('packages_data').select('data').limit(1).single();
      if (error) {
        if (error.code === 'PGRST116') return []; // No rows found
        console.error('Error fetching packages:', error);
        return [];
      }
      return data?.data || [];
    } catch (e) {
      console.error('Failed to fetch packages:', e);
      return [];
    }
  },

  updatePackages: async (packagesData: any[]): Promise<void> => {
    try {
      const { data: existing } = await supabase.from('packages_data').select('id').limit(1).single();
      if (existing) {
        const { error } = await supabase.from('packages_data').update({ data: packagesData, updated_at: new Date().toISOString() }).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('packages_data').insert([{ data: packagesData }]);
        if (error) throw error;
      }
    } catch (e) {
      console.error('Failed to update packages:', e);
      throw e;
    }
  },

  // --- Users (Profiles) ---
  
  fetchUsers: async (): Promise<User[]> => {
    const { data, error } = await supabase.from('profiles').select('*');
    if (error) throw error;
    return (data || []).map(mapProfile);
  },

  getUser: async (userId: string): Promise<User | null> => {
    try {
      const dbPromise = (async () => {
        const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
        if (error || !data) return null;
        return mapProfile(data);
      })();
      return await withTimeout(dbPromise, 10000, null);
    } catch (e) {
      console.error("StorageService.getUser error:", e);
      return null;
    }
  },

  saveUser: async (user: User) => {
    const payload: any = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      joined_date: user.joinedDate,
      photo_url: user.photoUrl
    };
    try {
      const dbPromise = (async () => {
        let { error } = await supabase.from('profiles').upsert(payload);
        
        let retryCount = 0;
        while (error && (error.code === 'PGRST204' || (error.message && error.message.includes('Could not find the')))) {
            const match = error.message?.match(/Could not find the '([^']+)' column/);
            if (match && match[1]) {
                const missingCol = match[1];
                delete payload[missingCol];
                const retry = await supabase.from('profiles').upsert(payload);
                error = retry.error;
                retryCount++;
                if (retryCount > 6) break;
            } else {
                break;
            }
        }

        if (error) {
            console.error("Error saving user profile:", error);
            if (error.code === '42P01' || (error.message && error.message.includes('relation "profiles" does not exist'))) {
               throw new Error("Database is missing the 'profiles' table. Please run all text from 'supabase_schema.sql' in your Supabase SQL Editor.");
            }
            if (error.code === 'PGRST204' || (error.message && error.message.includes('Could not find the'))) {
                throw new Error(`Database is missing a column. Please run 'supabase_schema.sql' in your Supabase SQL Editor.`);
            }
            throw new Error(`Profile save failed: ${error.message}`);
        }
      })();
      await withTimeout(dbPromise, 2000, undefined);
    } catch (e) {
      console.error("StorageService.saveUser error:", e);
    }
  },

  updateUser: async (user: User) => {
    const payload: any = {
      name: user.name,
      phone: user.phone,
      role: user.role,
      photo_url: user.photoUrl
    };
    let { error } = await supabase.from('profiles').update(payload).eq('id', user.id);

    let retryCount = 0;
    while (error && (error.code === 'PGRST204' || (error.message && error.message.includes('Could not find the')))) {
        const match = error.message?.match(/Could not find the '([^']+)' column/);
        if (match && match[1]) {
            const missingCol = match[1];
            delete payload[missingCol];
            const retry = await supabase.from('profiles').update(payload).eq('id', user.id);
            error = retry.error;
            retryCount++;
            if (retryCount > 6) break;
        } else {
            break;
        }
    }

    if (error) throw error;
  },

  deleteUser: async (userId: string) => {
    const { error } = await supabase.from('profiles').delete().eq('id', userId);
    if (error) throw error;
  },

  // --- Bookings ---

  fetchBookings: async (): Promise<BookingData[]> => {
    const { data, error } = await supabase.from('bookings').select('*');
    if (error) throw error;
    return (data || []).map(mapBooking);
  },

  saveBooking: async (booking: BookingData) => {
    const payload: any = {
      client_id: booking.clientId,
      client_name: booking.clientName,
      client_email: toNullable(booking.clientEmail),
      client_phone: booking.clientPhone,
      address: booking.address,
      booking_date: booking.bookingDate,
      groom_name: toNullable(booking.groomName),
      bride_name: toNullable(booking.brideName),
      holud_date: toNullable(booking.holudDate),
      wedding_date: toNullable(booking.weddingDate),
      reception_date: toNullable(booking.receptionDate),
      other_event_date: toNullable(booking.otherEventDate),
      event_location: booking.eventLocation,
      photographer_count: toNullableNum(booking.photographerCount),
      cinematographer_count: toNullableNum(booking.cinematographerCount),
      drone_duration: toNullable(booking.droneDuration),
      total_price: toNullableNum(booking.totalPrice),
      advance_payment: toNullableNum(booking.advancePayment),
      advance_paid: toNullableNum(booking.paidAmount),
      event_details: serializePaymentMeta(booking),
      payment_method_number: booking.paymentMethodNumber,
      due_amount: toNullableNum(booking.dueAmount),
      status: booking.status,
      submission_date: booking.submissionDate,
      gallery_link: toNullable(booking.galleryLink),
      client_delivery_date: toNullable(booking.clientDeliveryDate),
      video_gallery_link: toNullable(booking.videoGalleryLink),
      video_delivery_date: toNullable(booking.videoDeliveryDate),
      instant_photo_delivery: booking.instantPhotoDelivery || false,
      event_pin: toNullable(booking.eventPin),
      package_name: toNullable(booking.packageName),
      is_public: booking.isPublic !== false,
      cover_photo_url: toNullable(booking.coverPhotoUrl),
      needs_album: booking.needsAlbum || false,
      needs_pendrive: booking.needsPendrive || false,
      event_type: toNullable(booking.eventType),
      company_name: toNullable(booking.companyName),
      person_name: toNullable(booking.personName),
      birthday_age: toNullable(booking.birthdayAge),
      shoot_type: toNullable(booking.shootType),
      extra_dates: booking.extraDates || []
    };

    console.log("StorageService: Submitting booking payload:", payload);

    let { data, error } = await supabase.from('bookings').insert(payload).select();
    
    if (error && (error.code === '42P01' || error.code === '42703' || (error.message && (error.message.includes('relation "bookings" does not exist') || error.message.includes('column'))))) {
        throw new Error("Database Error: The 'bookings' table does not exist. Please go to Supabase Dashboard and run the SQL code from 'supabase_schema.sql' to create it.");
    }

    let retryCount = 0;
    while (error && (
        error.code === 'PGRST204' || 
        error.code === '42703' ||
        (error.message && (error.message.includes('Could not find the') || (error.message.includes('column') && error.message.includes('does not exist'))))
    )) {
        const match = error.message?.match(/Could not find the '([^']+)' column/) || 
                      error.message?.match(/column "([^"]+)" does not exist/);
        if (match && match[1]) {
            const missingCol = match[1];
            console.warn(`StorageService: Column '${missingCol}' missing during insert. Removing and retrying...`);
            delete (payload as any)[missingCol];
            const retry = await supabase.from('bookings').insert(payload).select();
            data = retry.data;
            error = retry.error;
            retryCount++;
            if (retryCount > 15) break;
        } else {
            break;
        }
    }

    if (error) {
        console.error("Supabase Booking Insert Error:", error);
        if (error.code === '42501') {
            throw new Error("Permission Denied (RLS): Database policy prevented saving. Please go to Supabase Dashboard and run the SQL fix to DISABLE ROW LEVEL SECURITY.");
        }
        throw new Error(`Booking Failed: ${error.message} (Code: ${error.code})`);
    }

    if (!data || data.length === 0) {
        console.warn("Insert successful but no data returned. This usually means RLS is on and blocking 'select' for your user.");
        // Try one more time without select if it failed to return data but didn't throw error
        return null; 
    }

    return mapBooking(data[0]);
  },

  // Optimized Status Update
  updateBookingStatus: async (id: string, status: string) => {
    console.log(`StorageService: Updating status for ID: ${id} to: ${status}`);
    
    const updates: any = { status: status };
    if (status === 'completed') {
        updates.due_amount = 0;
    }

    let query = supabase.from('bookings').update(updates);
    if (!isNaN(Number(id)) && String(id).trim() !== '') {
        query = query.eq('id', Number(id));
    } else {
        query = query.eq('id', String(id));
    }
        
    const { error } = await query;
    
    if (error) {
        console.error(`StorageService: Update Status Error for ID ${id}:`, error);
        throw new Error(`Database Error: ${error.message}`);
    }
  },

  updateBooking: async (booking: BookingData) => {
    if (!booking.id) {
        throw new Error("Cannot update booking without ID");
    }

    const payload: any = {
      client_name: booking.clientName,
      client_email: toNullable(booking.clientEmail),
      client_phone: booking.clientPhone,
      address: booking.address,
      booking_date: booking.bookingDate,
      groom_name: toNullable(booking.groomName),
      bride_name: toNullable(booking.brideName),
      holud_date: toNullable(booking.holudDate),
      wedding_date: toNullable(booking.weddingDate),
      reception_date: toNullable(booking.receptionDate),
      other_event_date: toNullable(booking.otherEventDate),
      event_location: toNullable(booking.eventLocation),
      photographer_count: toNullableNum(booking.photographerCount),
      cinematographer_count: toNullableNum(booking.cinematographerCount),
      drone_duration: toNullable(booking.droneDuration),
      status: booking.status ? String(booking.status).toLowerCase() : 'pending',
      gallery_link: toNullable(booking.galleryLink),
      client_delivery_date: toNullable(booking.clientDeliveryDate),
      video_gallery_link: toNullable(booking.videoGalleryLink),
      video_delivery_date: toNullable(booking.videoDeliveryDate),
      instant_photo_delivery: !!booking.instantPhotoDelivery,
      event_pin: toNullable(booking.eventPin),
      package_name: toNullable(booking.packageName),
      is_public: booking.isPublic !== false,
      cover_photo_url: toNullable(booking.coverPhotoUrl),
      total_price: toNullableNum(booking.totalPrice),
      advance_payment: toNullableNum(booking.advancePayment),
      advance_paid: toNullableNum(booking.paidAmount),
      event_details: serializePaymentMeta(booking),
      due_amount: Math.max(0, Math.round(toNullableNum(booking.dueAmount))),
      payment_method_number: toNullable(booking.paymentMethodNumber),
      needs_album: !!booking.needsAlbum,
      needs_pendrive: !!booking.needsPendrive,
      event_type: toNullable(booking.eventType),
      company_name: toNullable(booking.companyName),
      person_name: toNullable(booking.personName),
      birthday_age: toNullable(booking.birthdayAge),
      shoot_type: toNullable(booking.shootType),
      extra_dates: booking.extraDates || []
    };

    if (booking.status === 'completed') {
        payload.due_amount = 0;
    }
    
    console.log("StorageService: Updating booking ID:", booking.id, "With Public:", payload.is_public);

    try {
        const bookingId = booking.id;
        console.log("StorageService: Executing update for ID:", bookingId, "Payload:", payload);
        
        // Auto-detect if ID is numeric to prevent type mismatch in Postgres
        let query = supabase.from('bookings').update(payload);
        if (!isNaN(Number(bookingId)) && String(bookingId).trim() !== '' && !String(bookingId).includes('-')) {
            query = query.eq('id', Number(bookingId));
        } else {
            query = query.eq('id', String(bookingId));
        }

        const { data, error: updateError } = await query.select();

        let currentData = data;
        let error = updateError;

        if (error) {
            console.error("StorageService: Initial update error for ID", bookingId, ":", error);
            // If it's a specific column error, we'll log it clearly
            if (error.message && (error.message.includes('cover_photo_url') || error.message.includes('column "cover_photo_url"'))) {
                console.error("DETECTION: Issue is specifically with cover_photo_url column!");
                throw new Error("আপনার ডাটাবেসে 'cover_photo_url' কলামটি নেই। দয়া করে SQL Fix বাটনে ক্লিক করে কোডটি সুপাবেস (Supabase) এ রান করুন।");
            }
        }

        let retryCount = 0;
        // Handle common Supabase schema/RLS issues
        while (error && (
            error.code === 'PGRST116' || 
            error.code === 'PGRST204' || 
            error.code === '42703' || 
            error.code === '42P01' || // Table missing
            error.code === '23502' || // Not null violation
            (error.message && (
                error.message.includes('Could not find the') || 
                (error.message.includes('column') && error.message.includes('does not exist')) ||
                error.message.includes('not found') ||
                error.message.includes('invalid input syntax') ||
                error.message.includes('cover_photo_url')
            ))
        )) {
            console.log(`Update Error encountered (Attempt ${retryCount}):`, error.message);
            if (error.code === 'PGRST116') {
                console.error("StorageService: Record not found during update (PGRST116). ID:", bookingId);
                break;
            }
            
            // Try to identify the missing column from the error message
            const match = error.message?.match(/Could not find the '([^']+)' column/) || 
                          error.message?.match(/column "([^"]+)" does not exist/);
                          
            if (match && match[1]) {
                const missingCol = match[1];
                console.warn(`StorageService: Column '${missingCol}' missing in DB. Removing '${missingCol}' and retrying...`);
                delete (payload as any)[missingCol];
                
                // Special alert if it was cover_photo_url
                if (missingCol === 'cover_photo_url') {
                    console.error("StorageService: cover_photo_url is definitely missing!");
                }
                
                // If payload is empty, we can't update anything
                if (Object.keys(payload).length === 0) {
                    console.warn("StorageService: Payload became empty after removing missing columns.");
                    break;
                }
                
                let retryQuery = supabase.from('bookings').update(payload);
                if (!isNaN(Number(bookingId)) && String(bookingId).trim() !== '' && !String(bookingId).includes('-')) {
                    retryQuery = retryQuery.eq('id', Number(bookingId));
                } else {
                    retryQuery = retryQuery.eq('id', String(bookingId));
                }
                
                const retryRes = await retryQuery.select();
                currentData = retryRes.data;
                error = retryRes.error;
                retryCount++;
                if (retryCount > 15) break;
            } else {
                // If it's specifically cover_photo_url causing issue even if not explicitly named
                if (payload.cover_photo_url !== undefined && (retryCount === 0 || error.message.includes('cover_photo_url'))) {
                    console.warn("StorageService: Retrying without cover_photo_url to save at least other data.");
                    delete payload.cover_photo_url;
                } else {
                    console.warn("StorageService: Could not isolate missing column, trying common new columns removal...");
                    // Panic mode: if we can't find the column name, try removing known new columns one by one
                    const expensiveCols = ['is_public', 'event_pin', 'package_name', 'cover_photo_url'];
                    let removedOne = false;
                    for (const col of expensiveCols) {
                        if (payload[col] !== undefined) {
                            console.warn(`Removing fallback column: ${col}`);
                            delete payload[col];
                            removedOne = true;
                            break; 
                        }
                    }
                    if (!removedOne) break; // Nothing left to remove
                }

                let retryQuery = supabase.from('bookings').update(payload);
                if (!isNaN(Number(bookingId)) && String(bookingId).trim() !== '' && !String(bookingId).includes('-')) {
                    retryQuery = retryQuery.eq('id', Number(bookingId));
                } else {
                    retryQuery = retryQuery.eq('id', String(bookingId));
                }
                const retryRes = await retryQuery.select();
                currentData = retryRes.data;
                error = retryRes.error;
                retryCount++;
            }
        }

        if (error) {
            console.error("Supabase Update Error Finale:", error);
            if (error.code === '42501') {
                throw new Error("সুপাবেস পারমিশন এরর (RLS)। দয়া করে SQL এডিটর এ গিয়ে fix টা রান করুন অথবা RLS পলিসি চেক করুন।");
            }
            throw new Error(`সেভ করা সম্ভব হয়নি: ${error.message} (Code: ${error.code})`);
        }

        let finalData = currentData && currentData.length > 0 ? currentData[0] : null;

        if (!finalData) {
            console.warn("Update finished but no data returned. Retrying select with flexible ID check...");
            let verifyQuery = supabase.from('bookings').select('*');
            if (!isNaN(Number(bookingId)) && String(bookingId).trim() !== '' && !String(bookingId).includes('-')) {
                verifyQuery = verifyQuery.eq('id', Number(bookingId));
            } else {
                verifyQuery = verifyQuery.eq('id', String(bookingId));
            }
            
            const { data: retryData, error: selectError } = await verifyQuery;
            if (selectError) {
                console.error("Select retry error:", selectError);
                throw new Error(`Update appeared successful but record verify failed: ${selectError.message}`);
            }
            if (retryData && retryData.length > 0) return mapBooking(retryData[0]);
            throw new Error("Update seemed successful but record could not be retrieved. Refreshing page might help.");
        }

        console.log("StorageService: Update successful finalized.");
        return mapBooking(finalData);
    } catch (e: any) {
        console.error("StorageService.updateBooking exception:", e);
        throw e;
    }
  },

  deleteBooking: async (id: string) => {
    // Auto-detect if ID is numeric to prevent type mismatch in Postgres
    let query = supabase.from('bookings').delete({ count: 'exact' });
    if (!isNaN(Number(id)) && String(id).trim() !== '') {
        query = query.eq('id', Number(id));
    } else {
        query = query.eq('id', String(id));
    }

    const { error, count } = await query;
    if (error) {
        console.error("Supabase Delete Error:", error);
        throw new Error(`Database Error: ${error.message} (Code: ${error.code})`);
    }

    if (count === 0) {
        // If count is 0, it means either the ID doesn't exist or RLS blocked it
        throw new Error("Action failed: Either the booking was already deleted, or your account doesn't have permission to delete it. Please ensure you have run the SQL fix in Supabase.");
    }

    return true;
  },

  // --- Assignments ---

  fetchAssignments: async (): Promise<WorkerAssignment[]> => {
    const { data, error } = await supabase.from('assignments').select('*');
    if (error) throw error;
    return (data || []).map(mapAssignment);
  },

  saveAssignment: async (assignment: WorkerAssignment) => {
    // If an ID is provided, route to updateAssignment to prevent duplicate copies on edit
    if (assignment.id && !String(assignment.id).startsWith('temp_')) {
      return await StorageService.updateAssignment(assignment);
    }

    const payload = {
      worker_id: assignment.workerId,
      booking_id: assignment.bookingId || null,
      event_title: assignment.eventTitle,
      event_date: assignment.eventDate,
      event_time: toNullable(assignment.eventTime),
      event_schedule: assignment.eventSchedule || null,
      event_location: assignment.eventLocation,
      bride_name: toNullable(assignment.brideName),
      groom_name: toNullable(assignment.groomName),
      payment_amount: toNullableNum(assignment.paymentAmount),
      paid_amount: toNullableNum(assignment.paidAmount),
      file_delivery_date: toNullable(assignment.fileDeliveryDate),
      delivery_time: toNullable(assignment.deliveryTime),
      file_status: assignment.fileStatus || 'pending',
      status: assignment.status || 'assigned'
    };

    const { error } = await supabase.from('assignments').insert(payload);
    
    if (error) {
        console.error("StorageService: Save Assignment Error:", error);
        throw new Error(`Assignment Save Failed: ${error.message}`);
    }
  },

  updateAssignment: async (assignment: WorkerAssignment) => {
    if (!assignment.id) throw new Error("Cannot update assignment without ID");

    const formatBookingId = (bId: any) => {
      if (!bId) return null;
      const str = String(bId).trim();
      if (!str) return null;
      if (!isNaN(Number(str)) && !str.includes('-')) return Number(str);
      return str;
    };

    const payload: any = {
      worker_id: assignment.workerId,
      booking_id: formatBookingId(assignment.bookingId),
      event_title: assignment.eventTitle,
      event_date: assignment.eventDate,
      event_time: toNullable(assignment.eventTime),
      event_schedule: assignment.eventSchedule || null,
      event_location: toNullable(assignment.eventLocation) || '',
      bride_name: toNullable(assignment.brideName),
      groom_name: toNullable(assignment.groomName),
      payment_amount: toNullableNum(assignment.paymentAmount),
      paid_amount: toNullableNum(assignment.paidAmount),
      file_delivery_date: toNullable(assignment.fileDeliveryDate),
      delivery_time: toNullable(assignment.deliveryTime),
      file_status: assignment.fileStatus || 'pending',
      status: assignment.status || 'assigned'
    };

    const id = assignment.id;
    const isNumericId = !isNaN(Number(id)) && String(id).trim() !== '' && !String(id).includes('-');

    let res = await supabase.from('assignments')
      .update(payload)
      .eq('id', isNumericId ? Number(id) : String(id))
      .select();

    if ((res.error || !res.data || res.data.length === 0) && isNumericId) {
      const altRes = await supabase.from('assignments')
        .update(payload)
        .eq('id', String(id))
        .select();
      if (!altRes.error && altRes.data && altRes.data.length > 0) {
        res = altRes;
      }
    } else if ((res.error || !res.data || res.data.length === 0) && !isNumericId && !isNaN(Number(id))) {
      const altRes = await supabase.from('assignments')
        .update(payload)
        .eq('id', Number(id))
        .select();
      if (!altRes.error && altRes.data && altRes.data.length > 0) {
        res = altRes;
      }
    }

    if (res.error) {
      console.error("StorageService: Update Assignment Error:", res.error);
      throw new Error(`Update Failed: ${res.error.message}`);
    }

    return res.data && res.data.length > 0 ? mapAssignment(res.data[0]) : assignment;
  },

  deleteAssignment: async (id: string) => {
    if (!id) throw new Error("ID is required for deletion");
    
    const isNumericId = !isNaN(Number(id)) && String(id).trim() !== '' && !String(id).includes('-');
    let res = await supabase.from('assignments')
      .delete({ count: 'exact' })
      .eq('id', isNumericId ? Number(id) : String(id));

    if (res.error && isNumericId) {
      const altRes = await supabase.from('assignments')
        .delete({ count: 'exact' })
        .eq('id', String(id));
      if (!altRes.error) {
        res = altRes;
      }
    }

    const { error, count } = res;
    if (error) {
        console.error("StorageService: Delete Assignment Error:", error);
        throw new Error(`Delete Failed: ${error.message} (Code: ${error.code})`);
    }

    if (count === 0) {
        console.warn(`StorageService: Delete attempted for ID ${id} but no record was affected.`);
        throw new Error("Could not delete. It may have already been deleted, or your database permissions (RLS) blocked the action. Please click 'SQL Fix' in the Admin panel to update your database permissions.");
    }

    return true;
  },

  // --- Message Logs & Automation ---
  fetchMessageLogs: async (limitCount = 100): Promise<MessageLog[]> => {
    try {
      const { data, error } = await supabase
        .from('message_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limitCount);
      if (error) {
        console.warn('Could not fetch message_logs:', error.message);
        return [];
      }
      return (data || []).map(mapMessageLog);
    } catch (e) {
      console.warn('fetchMessageLogs error:', e);
      return [];
    }
  },

  saveMessageLog: async (log: Omit<MessageLog, 'id' | 'createdAt'>): Promise<MessageLog | null> => {
    try {
      const payload = {
        recipient_phone: log.recipientPhone,
        recipient_name: log.recipientName,
        recipient_role: log.recipientRole,
        booking_id: log.bookingId ? String(log.bookingId) : null,
        assignment_id: log.assignmentId ? String(log.assignmentId) : null,
        message_type: log.messageType,
        channel: log.channel,
        scheduled_date: log.scheduledDate,
        message_content: log.messageContent,
        status: log.status,
        response_data: log.responseData || null
      };

      const { data, error } = await supabase
        .from('message_logs')
        .insert([payload])
        .select();

      if (error) {
        console.warn('saveMessageLog error:', error.message);
        return null;
      }
      return data && data[0] ? mapMessageLog(data[0]) : null;
    } catch (e) {
      console.warn('saveMessageLog exception:', e);
      return null;
    }
  },

  // Check if a message was already sent for a given date and booking/assignment
  hasMessageBeenSentToday: async (
    recipientPhone: string,
    messageType: string,
    scheduledDate: string,
    bookingId?: string,
    assignmentId?: string
  ): Promise<boolean> => {
    try {
      let query = supabase
        .from('message_logs')
        .select('id, status')
        .eq('recipient_phone', recipientPhone)
        .eq('message_type', messageType)
        .eq('scheduled_date', scheduledDate)
        .eq('status', 'sent');

      if (bookingId) query = query.eq('booking_id', String(bookingId));
      if (assignmentId) query = query.eq('assignment_id', String(assignmentId));

      const { data, error } = await query.limit(1);
      if (error) return false;
      return (data && data.length > 0);
    } catch {
      return false;
    }
  },

  // --- Message Templates ---
  fetchMessageTemplates: async (): Promise<MessageTemplate[]> => {
    try {
      const { data, error } = await supabase
        .from('message_templates')
        .select('*');
      if (error || !data || data.length === 0) {
        return [];
      }
      return data.map((t: any) => ({
        id: t.id,
        title: t.title,
        category: t.category,
        channel: t.channel || 'sms',
        templateText: t.template_text,
        variables: Array.isArray(t.variables) ? t.variables : [],
        updatedAt: t.updated_at
      }));
    } catch {
      return [];
    }
  },

  saveMessageTemplate: async (template: MessageTemplate): Promise<boolean> => {
    try {
      const payload = {
        id: template.id,
        title: template.title,
        category: template.category,
        channel: template.channel,
        template_text: template.templateText,
        variables: template.variables,
        updated_at: new Date().toISOString()
      };
      const { error } = await supabase
        .from('message_templates')
        .upsert(payload);
      return !error;
    } catch {
      return false;
    }
  },

  initialize: async () => {
    // No-op for Supabase
  }
};
