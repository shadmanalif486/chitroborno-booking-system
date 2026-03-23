import { supabase } from '../lib/supabase';
import { User, BookingData, UserRole, WorkerAssignment } from '../types';

// Helper to map DB snake_case to App camelCase
const mapProfile = (p: any): User => ({
  id: p.id,
  name: p.name,
  email: p.email,
  phone: p.phone,
  role: p.role as UserRole,
  joinedDate: p.joined_date,
  photoUrl: p.photo_url
});

const mapBooking = (b: any): BookingData => ({
  id: b.id,
  clientId: b.client_id,
  clientName: b.client_name,
  clientPhone: b.client_phone,
  address: b.address,
  bookingDate: b.booking_date,
  groomName: b.groom_name,
  brideName: b.bride_name,
  holudDate: b.holud_date,
  weddingDate: b.wedding_date,
  receptionDate: b.reception_date,
  otherEventDate: b.other_event_date,
  eventLocation: b.event_location,
  photographerCount: b.photographer_count,
  cinematographerCount: b.cinematographer_count,
  droneDuration: b.drone_duration,
  totalPrice: b.total_price,
  advancePayment: b.advance_payment,
  paymentMethodNumber: b.payment_method_number,
  dueAmount: b.due_amount,
  // Ensure status is lowercase to match Typescript Enums
  status: b.status ? b.status.toLowerCase() : 'pending',
  submissionDate: b.submission_date,
  galleryLink: b.gallery_link,
  clientDeliveryDate: b.client_delivery_date,
  videoGalleryLink: b.video_gallery_link,
  videoDeliveryDate: b.video_delivery_date,
  instantPhotoDelivery: b.instant_photo_delivery, // Map from DB
  eventPin: b.event_pin,
  packageName: b.package_name
});

const mapAssignment = (a: any): WorkerAssignment => ({
  id: a.id,
  workerId: a.worker_id,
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
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (error) return null;
    return mapProfile(data);
  },

  saveUser: async (user: User) => {
    const { error } = await supabase.from('profiles').upsert({
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      joined_date: user.joinedDate,
      photo_url: user.photoUrl
    });
    if (error) {
        console.error("Error saving user profile:", error);
        throw error;
    }
  },

  updateUser: async (user: User) => {
    const { error } = await supabase.from('profiles').update({
      name: user.name,
      phone: user.phone,
      role: user.role,
      photo_url: user.photoUrl
    }).eq('id', user.id);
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
    const payload = {
      client_id: booking.clientId,
      client_name: booking.clientName,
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
      photographer_count: toNullable(booking.photographerCount),
      cinematographer_count: toNullable(booking.cinematographerCount),
      drone_duration: toNullable(booking.droneDuration),
      total_price: booking.totalPrice,
      advance_payment: booking.advancePayment,
      payment_method_number: booking.paymentMethodNumber,
      due_amount: booking.dueAmount,
      status: booking.status,
      submission_date: booking.submissionDate,
      gallery_link: toNullable(booking.galleryLink),
      client_delivery_date: toNullable(booking.clientDeliveryDate),
      video_gallery_link: toNullable(booking.videoGalleryLink),
      video_delivery_date: toNullable(booking.videoDeliveryDate),
      instant_photo_delivery: booking.instantPhotoDelivery || false,
      event_pin: toNullable(booking.eventPin),
      package_name: toNullable(booking.packageName)
    };

    console.log("Submitting payload to Supabase:", payload);

    const { error } = await supabase.from('bookings').insert(payload);
    
    if (error) {
        console.error("Supabase Booking Insert Error:", error);
        throw error;
    }
  },

  // Optimized Status Update (Removed .select() to avoid RLS read errors during update)
  updateBookingStatus: async (id: string, status: string) => {
    console.log(`Attempting to update status for ID: ${id} to: ${status}`);
    
    const updates: any = { status: status };
    if (status === 'completed') {
        updates.due_amount = 0;
    }

    const { error } = await supabase
        .from('bookings')
        .update(updates)
        .eq('id', id);
    
    if (error) {
        console.error(`Update Status Error for ID ${id}:`, error);
        throw new Error(`Database Error: ${error.message}`);
    }
    // We assume success if no error. The UI will refresh to verify.
  },

  updateBooking: async (booking: BookingData) => {
    if (!booking.id) {
        throw new Error("Cannot update booking without ID");
    }

    const payload: any = {
      status: booking.status,
      gallery_link: toNullable(booking.galleryLink),
      client_delivery_date: toNullable(booking.clientDeliveryDate),
      video_gallery_link: toNullable(booking.videoGalleryLink),
      video_delivery_date: toNullable(booking.videoDeliveryDate),
      total_price: booking.totalPrice,
      advance_payment: booking.advancePayment,
      due_amount: booking.dueAmount,
      payment_method_number: booking.paymentMethodNumber,
      instant_photo_delivery: booking.instantPhotoDelivery || false,
      event_pin: toNullable(booking.eventPin),
      package_name: toNullable(booking.packageName),
      bride_name: toNullable(booking.brideName),
      groom_name: toNullable(booking.groomName)
    };

    if (booking.status === 'completed') {
        payload.due_amount = 0;
    }
    
    // Removed .select() here too for robustness
    const { error } = await supabase
        .from('bookings')
        .update(payload)
        .eq('id', booking.id);

    if (error) throw new Error(error.message);
  },

  deleteBooking: async (id: string) => {
    // We use count: 'exact' to see if the row was actually deleted
    const { error, count } = await supabase
        .from('bookings')
        .delete({ count: 'exact' })
        .eq('id', id);
    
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
    const { error } = await supabase.from('assignments').insert({
      worker_id: assignment.workerId,
      event_title: assignment.eventTitle,
      event_date: assignment.eventDate,
      event_time: toNullable(assignment.eventTime),
      event_schedule: assignment.eventSchedule || null,
      event_location: assignment.eventLocation,
      bride_name: toNullable(assignment.brideName),
      groom_name: toNullable(assignment.groomName),
      payment_amount: assignment.paymentAmount,
      paid_amount: assignment.paidAmount,
      file_delivery_date: toNullable(assignment.fileDeliveryDate),
      delivery_time: toNullable(assignment.deliveryTime),
      file_status: assignment.fileStatus || 'pending',
      status: assignment.status
    });
    if (error) throw error;
  },

  updateAssignment: async (assignment: WorkerAssignment) => {
    const { error } = await supabase.from('assignments').update({
      event_title: assignment.eventTitle,
      event_date: assignment.eventDate,
      event_time: toNullable(assignment.eventTime),
      event_schedule: assignment.eventSchedule || null,
      event_location: assignment.eventLocation,
      bride_name: toNullable(assignment.brideName),
      groom_name: toNullable(assignment.groomName),
      payment_amount: assignment.paymentAmount,
      paid_amount: assignment.paidAmount,
      file_delivery_date: toNullable(assignment.fileDeliveryDate),
      delivery_time: toNullable(assignment.deliveryTime),
      file_status: assignment.fileStatus || 'pending',
      status: assignment.status
    }).eq('id', assignment.id);
    if (error) throw error;
  },

  deleteAssignment: async (id: string) => {
    const { error } = await supabase.from('assignments').delete().eq('id', id);
    if (error) throw error;
  },

  initialize: async () => {
    // No-op for Supabase
  }
};
