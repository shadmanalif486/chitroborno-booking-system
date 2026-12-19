
export enum UserRole {
  ADMIN = 'admin',
  CLIENT = 'client',
  PHOTOGRAPHER = 'photographer',
  CINEMATOGRAPHER = 'cinematographer',
  ASSISTANT = 'assistant',
  EDITOR = 'editor'
}

export const isWorker = (role: UserRole | string) => {
  if (!role) return false;
  const normalized = String(role).toLowerCase();
  return ['photographer', 'cinematographer', 'assistant', 'editor', 'worker'].includes(normalized);
};

export interface User {
  id: string;
  name: string;
  email: string; // Used as username for non-admins
  phone: string;
  role: UserRole;
  password?: string; // In a real app, never store plain text. Storing here for localStorage demo.
  joinedDate: string;
  photoUrl?: string; // Base64 string or URL
}

export interface BookingPaymentEntry {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  recordedAt?: string; // ISO timestamp
}

export interface BookingData {
  id: string;
  clientId: string;
  clientName: string;
  clientEmail?: string;
  clientPhone: string;
  address: string;
  bookingDate: string; // The main date
  groomName: string;
  brideName: string;
  holudDate: string;
  weddingDate: string;
  receptionDate: string;
  otherEventDate: string;
  eventLocation: string;
  photographerCount?: number;
  cinematographerCount?: number;
  droneDuration?: string;
  totalPrice: number;
  advancePayment: number;
  paidAmount?: number;
  paidDate?: string;
  paymentHistory?: BookingPaymentEntry[];
  paymentMethodNumber: string; // The number they sent money from
  dueAmount: number;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
  submissionDate: string;
  galleryLink?: string; // Photo Google Drive link
  clientDeliveryDate?: string; // Photo Delivery Date
  videoGalleryLink?: string; // Video Google Drive link
  videoDeliveryDate?: string; // Video Delivery Date
  assignedWorkers?: string[]; // IDs of workers
  instantPhotoDelivery?: boolean; // New: Instant Photo Delivery Option
  eventPin?: string; // New: Event PIN for guest access
  packageName?: string; // Selected package name
  isPublic?: boolean; // New: Whether to show in public gallery
  coverPhotoUrl?: string; // New: Cover Photo for Gallery
  needsAlbum?: boolean;
  needsPendrive?: boolean;
  eventType?: 'wedding' | 'corporate' | 'portrait' | 'birthday' | 'engagement' | 'others' | string;
  companyName?: string;
  personName?: string;
  birthdayAge?: string;
  shootType?: string;
  extraDates?: { title: string, date: string }[];
}

export interface WorkerAssignment {
  id: string;
  workerId: string;
  bookingId?: string; // Optional link to a client booking
  eventTitle: string; // Name of event/task
  eventDate: string;
  eventTime?: string; // New: Event Time
  eventSchedule?: { date: string; subject: string }[]; // New: Multiple dates with subjects
  eventLocation: string;
  brideName?: string; // New
  groomName?: string; // New
  paymentAmount: number; // Contract amount for worker
  paidAmount: number;    // How much paid so far
  fileDeliveryDate?: string; // Deadline for worker to give files to Admin
  deliveryTime?: string; // New: Delivery Time
  fileStatus?: 'pending' | 'completed'; // New: File Delivery Status
  status: 'assigned' | 'completed';
}

export interface PaymentRecord {
  id: string;
  bookingId?: string;
  userId: string; // Worker or Client
  amount: number;
  type: 'credit' | 'debit'; // Credit = Paid to worker/admin, Debit = Due
  date: string;
  note: string;
}

export type MessageChannel = 'sms' | 'whatsapp';
export type MessageType = 
  | 'client_10_days' 
  | 'client_1_day' 
  | 'client_anniversary' 
  | 'client_1_month'
  | 'client_6_months'
  | 'worker_1_day' 
  | 'admin_daily_summary' 
  | 'custom_sms' 
  | 'whatsapp_click';

export interface MessageLog {
  id: string;
  recipientPhone: string;
  recipientName: string;
  recipientRole: 'client' | 'worker' | 'admin';
  bookingId?: string;
  assignmentId?: string;
  messageType: MessageType;
  channel: MessageChannel;
  scheduledDate: string; // YYYY-MM-DD
  messageContent: string;
  status: 'sent' | 'failed' | 'clicked' | 'pending';
  responseData?: any;
  createdAt: string;
}

export interface MessageTemplate {
  id: string;
  title: string;
  category: 'client' | 'worker' | 'admin';
  channel: MessageChannel;
  templateText: string;
  variables: string[];
  updatedAt?: string;
}

export interface AutomationQueueItem {
  id: string;
  type: MessageType;
  channel: MessageChannel;
  targetDate: string; // Event or trigger date
  daysDiff: number; // e.g. 10, 1, 0, or 365
  recipientPhone: string;
  recipientName: string;
  recipientRole: 'client' | 'worker' | 'admin';
  bookingId?: string;
  assignmentId?: string;
  eventTitle: string;
  eventDate: string;
  eventLocation?: string;
  timeSlot?: string;
  dueAmount?: number;
  messageDraft: string;
  whatsappUrl?: string;
  isAlreadySentToday: boolean;
  lastSentAt?: string;
}
