
export const isDateInFilter = (dateStr: string, filterStr: string) => {
    if (!dateStr || !filterStr || filterStr === 'all') return false;
    if (String(dateStr).startsWith(filterStr)) return true;
    
    // Safely extract YYYY-MM without timezone conversion issues
    const match = String(dateStr).match(/^(\d{4})-(\d{2})/);
    if (match) {
        const m = `${match[1]}-${match[2]}`;
        const y = match[1];
        return m === filterStr || y === filterStr;
    }
    
    return false;
};

import React, { useState, useEffect, useRef, ErrorInfo, ReactNode, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { User, UserRole, BookingData, BookingPaymentEntry, WorkerAssignment, isWorker } from '../types';
import { StorageService } from '../services/storageService';
import { supabase } from '../lib/supabase';
import BookingForm from '../components/BookingForm';
import PackagesView from '../components/PackagesView';
import { PackagesManager } from '../components/PackagesManager';
import ProfileSettings from '../components/ProfileSettings';
import { DriveGallery } from '../components/DriveGallery';
import { AutomationDashboard } from './components/AutomationDashboard';
import { generateWhatsAppUrl, normalizeBdPhoneNumber } from '../services/automationUtils';
import { downloadInvoiceJpg, formatInvoiceDate, getInvoiceCode } from '../services/invoiceGenerator';
import { websiteContent } from './data/content';
import { db } from './lib/firebase';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';

declare global {
  interface Window {
    Android?: {
      showNotification: (title: string, message: string) => void;
      downloadFile: (url: string, filename: string) => void;
    };
  }
}

import { 
  Camera, 
  Calendar, 
  DollarSign, 
  Users, 
  LogOut, 
  User as UserIcon, 
  Image as ImageIcon, 
  MessageSquare,
  CheckCircle, 
  XCircle,
  Clock, 
  ExternalLink,
  Trash2,
  Lock,
  Briefcase,
  Plus,
  Edit,
  Settings,
  Upload,
  Save,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  CheckSquare,
  Menu,
  MapPin,
  Phone,
  Mail,
  Eye,
  AlertTriangle,
  FolderOpen,
  Calculator,
  CalendarDays,
  FileText,
  Database,
  Copy,
  Filter,
  RefreshCw,
  Download,
  Video,
  Film,
  Terminal,
  Search,
  ArrowRight,
  Heart,
  Package,
  Bell,
  Smartphone,
  DownloadCloud,
  Zap,
  CheckCheck,
  PhoneCall,
  Printer
} from 'lucide-react';

// --- Error Boundary ---
interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, error: null };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState { 
    return { hasError: true, error }; 
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) { 
    console.error("Uncaught error:", error, errorInfo); 
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
          <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full border border-red-200 text-center">
            <h2 className="text-xl font-bold text-red-600 mb-2">Something went wrong</h2>
            <button onClick={() => window.location.reload()} className="bg-red-600 text-white py-2 px-4 rounded font-bold">Reload App</button>
          </div>
        </div>
      );
    }
    return (this as any).props.children; 
  }
}

const isAndroid = typeof window !== 'undefined' && !!(window as any).Android;

const safeSetSession = async (session: { access_token: string, refresh_token: string }) => {
  try {
    console.log("Supabase: Initiating safe setSession...");
    await Promise.race([
      supabase.auth.setSession(session),
      new Promise((_, reject) => setTimeout(() => reject(new Error("setSession Timeout")), 1500))
    ]);
    console.log("Supabase: safe setSession completed successfully.");
  } catch (err) {
    console.warn("Supabase: safe setSession timed out or failed (proceeding anyway):", err);
  }
};

const AuthPage = ({ onAutoLogin }: { onAutoLogin: (u: User) => void }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [isAdminLogin, setIsAdminLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>(UserRole.CLIENT);
  const [error, setError] = useState<string | ReactNode>('');
  const [loading, setLoading] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const cleanEmail = email.trim();
    const cleanPassword = password; 

    if (!cleanEmail || !cleanPassword) {
      setError("দয়া করে ইমেইল এবং পাসওয়ার্ড দুইটিই পূরণ করুন।");
      setLoading(false);
      return;
    }

    console.log("Supabase: Processing auth...");
    try {
      if (isLogin || isAdminLogin) {
        // --- Standard Login via Client Supabase ---
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword
        });

        if (signInError) {
            console.warn("Client login error:", signInError.message);
            
            // Auto-restore admin ONLY if it's the specific admin email
            if (cleanEmail === 'shadmanalif486@gmail.com') {
                const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
                    email: cleanEmail,
                    password: cleanPassword,
                });
                
                if (signUpError && !signUpError.message.includes("already registered")) {
                    throw signUpError;
                }

                if (signUpData?.user) {
                    const adminProfile: User = {
                        id: signUpData.user.id,
                        name: 'Shadman Alif',
                        email: signUpData.user.email!,
                        phone: '',
                        role: UserRole.ADMIN,
                        joinedDate: new Date().toISOString()
                    };
                    await StorageService.saveUser(adminProfile);
                    onAutoLogin(adminProfile);
                    return;
                }
            }
            throw signInError;
        }

        if (data?.user) {
             let profile = await StorageService.getUser(data.user.id).catch(() => null);
             if (!profile) {
                 const { data: existingProfile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
                 if (existingProfile) {
                     profile = {
                         id: existingProfile.id,
                         name: existingProfile.name,
                         email: existingProfile.email,
                         phone: existingProfile.phone || '',
                         role: existingProfile.role as UserRole,
                         joinedDate: existingProfile.joined_date,
                         photoUrl: existingProfile.photo_url
                     };
                 } else {
                     profile = {
                         id: data.user.id,
                         name: cleanEmail.split('@')[0],
                         email: data.user.email!,
                         phone: '',
                         role: cleanEmail === 'shadmanalif486@gmail.com' ? UserRole.ADMIN : UserRole.CLIENT,
                         joinedDate: new Date().toISOString()
                     };
                     await StorageService.saveUser(profile).catch(console.error);
                 }
             }
             onAutoLogin(profile);
             return;
        }
      } else {
        // --- Signup Logic via Client Supabase ---
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
          options: { data: { full_name: name, phone: phone } }
        });
        
        if (signUpError) {
             if (signUpError.message?.includes('already registered')) {
                 setError("This account already exists. Please log in.");
                 setIsLogin(true);
                 setLoading(false);
                 return;
             }
             throw signUpError;
        }
        
        if (data?.user) {
           const newUser: User = {
             id: data.user.id,
             name: name || cleanEmail.split('@')[0],
             email: cleanEmail,
             phone,
             role: cleanEmail === 'shadmanalif486@gmail.com' ? UserRole.ADMIN : role, 
             joinedDate: new Date().toISOString()
           };
           try {
             await StorageService.saveUser(newUser);
           } catch (profileErr) {
             console.error("Critical: Profile save failed during signup:", profileErr);
           }
           onAutoLogin(newUser); 
           return;
        }
      }
    } catch (err: any) {
      console.error("Auth process error:", err);
      const msg = (err.message || String(err)).toLowerCase();
      
      if (msg.includes("invalid login credentials") || msg.includes("invalid credentials")) {
          setError(
            <div className="flex flex-col gap-1 font-['Hind_Siliguri']">
              <span className="font-bold text-sm">ভুল ইমেইল অথবা পাসওয়ার্ড!</span>
              <span className="text-[10px] leading-tight text-red-500 opacity-80">আপনার তথ্যগুলো পুনরায় চেক করুন। অ্যাকাউন্ট না থাকলে "Sign Up" করুন।</span>
            </div>
          );
      } else if (msg.includes("email not confirmed")) {
          setError("আপনার ইমেইলটি ভেরিফাই করা হয়নি। দয়া করে আপনার ইনবক্স (Spam ফোল্ডারসহ) চেক করুন।");
      } else if (msg.includes("rate limit")) {
          setError("অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার ট্রাই করুন।");
      } else {
          setError(err.message || 'অথেন্টিকেশনে সমস্যা হয়েছে। আবার চেষ্টা করুন।');
      }
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 relative pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] overflow-hidden">
      
      <div className="bg-white text-gray-900 rounded-xl shadow-2xl p-8 max-w-md w-full relative z-10">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold font-['Hind_Siliguri'] text-gray-900">চিত্রবর্ণ - Chitroborno</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-1">Begin Your Creative Journey</p>
        </div>

        {isAdminLogin && (
           <div className="mb-6 bg-red-50 border border-red-200 p-3 rounded text-center text-xs text-red-800 font-bold">
             <Lock size={16} className="inline mr-1"/> Admin Restricted Area
           </div>
        )}

                {error && (
                  <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-6 text-sm flex flex-col gap-2 border border-red-100">
                    <div className="flex items-center gap-2 font-bold font-['Hind_Siliguri']">
                      <AlertTriangle size={16} className="shrink-0" />
                      <div>{error}</div>
                    </div>
                  </div>
                )}
        <form onSubmit={handleAuth} className="space-y-4">
          {!isLogin && !isAdminLogin && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 font-['Hind_Siliguri']">পুরো নাম (Full Name)</label>
                <input required type="text" value={name} onChange={e => setName(e.target.value)} className="w-full border border-gray-300 rounded p-3 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all placeholder:text-gray-300" placeholder="আপনার নাম লিখুন" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 font-['Hind_Siliguri']">হোয়াটসঅ্যাপ নম্বর (WhatsApp)</label>
                <input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="w-full border border-gray-300 rounded p-3 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all placeholder:text-gray-300" placeholder="017xxxxxxxx" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 font-['Hind_Siliguri']">অ্যাকাউন্টের ধরন</label>
                <select value={role} onChange={e => setRole(e.target.value as UserRole)} className="w-full border border-gray-300 rounded p-3 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none bg-white font-['Hind_Siliguri']">
                  <option value={UserRole.CLIENT}>ক্লায়েন্ট (Client)</option>
                  <option value={UserRole.PHOTOGRAPHER}>ফটোগ্রাফার (Photographer)</option>
                  <option value={UserRole.CINEMATOGRAPHER}>সিনেমাটোগ্রাফার (Cinematographer)</option>
                  <option value={UserRole.ASSISTANT}>অ্যাসিস্ট্যান্ট (Assistant)</option>
                  <option value={UserRole.EDITOR}>এডিটর (Editor)</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 font-['Hind_Siliguri']">ইমেইল অ্যাড্রেস</label>
            <input 
              required 
              type="email" 
              value={email} 
              onChange={e => setEmail(e.target.value)} 
              className="w-full border border-gray-300 rounded p-3 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all placeholder:text-gray-300" 
              placeholder="example@gmail.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 font-['Hind_Siliguri']">পাসওয়ার্ড</label>
            <input 
              required 
              type="password" 
              value={password} 
              onChange={e => setPassword(e.target.value)} 
              className="w-full border border-gray-300 rounded p-3 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all placeholder:text-gray-300" 
              placeholder="••••••••"
            />
          </div>

          <button disabled={loading} type="submit" className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-3.5 px-4 rounded-xl transition active:scale-[0.98] disabled:opacity-50 font-['Hind_Siliguri'] flex items-center justify-center gap-2 shadow-lg shadow-yellow-500/20">
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                লোডিং...
              </>
            ) : (isAdminLogin ? 'অ্যাডমিন লগইন' : (isLogin ? 'সরাসরি লগইন করুন' : 'অ্যাকাউন্ট তৈরি করুন'))}
          </button>
        </form>

        {!isAdminLogin && (
          <div className="mt-4 text-center text-sm font-['Hind_Siliguri']">
            <button onClick={() => setIsLogin(!isLogin)} className="text-yellow-600 font-semibold hover:underline block w-full py-2">
              {isLogin ? "অ্যাকাউন্ট নেই? নতুন অ্যাকাউন্ট খুলুন" : "অলরেডি অ্যাকাউন্ট আছে? লগইন করুন"}
            </button>
          </div>
        )}
        
        <div className="mt-8 pt-6 border-t border-gray-100 text-center">
          <a href="/" className="text-gray-500 hover:text-gray-800 text-sm flex items-center justify-center gap-2 transition-colors font-['Hind_Siliguri']">
            <ChevronLeft size={16} /> ওয়েবসাইটে ফিরে যান
          </a>
        </div>
        
      </div>
    </div>
  );
};

const DBFixModal = ({ onClose }: { onClose: () => void }) => {
    const sqlCode = `
-- 1. Create Necessary Tables (if not exist)
CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    name TEXT,
    email TEXT,
    phone TEXT,
    role TEXT DEFAULT 'client',
    joined_date TEXT,
    photo_url TEXT
);

CREATE TABLE IF NOT EXISTS bookings (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assignments (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    booking_id BIGINT REFERENCES bookings(id) ON DELETE CASCADE,
    worker_id TEXT REFERENCES profiles(id),
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS packages_data (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    data JSONB,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS message_logs (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    recipient_phone TEXT NOT NULL,
    recipient_name TEXT,
    recipient_role TEXT DEFAULT 'client',
    booking_id TEXT,
    assignment_id TEXT,
    message_type TEXT NOT NULL,
    channel TEXT DEFAULT 'sms',
    scheduled_date TEXT NOT NULL,
    message_content TEXT,
    status TEXT DEFAULT 'pending',
    response_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS message_templates (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    template_key TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'sms',
    content TEXT NOT NULL,
    variables JSONB DEFAULT '[]'::jsonb,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Data Type Fixes (Handling "cannot be cast automatically", "multiple primary keys", and "foreign keys")
DO $$ 
DECLARE
    target_constraint TEXT;
BEGIN
    -- 1. Handling ASSIGNMENTS Table
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='assignments' AND column_name='id' AND data_type='text') THEN
        -- Find PK constraint for assignments
        SELECT tc.constraint_name INTO target_constraint
        FROM information_schema.table_constraints tc
        JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
        WHERE tc.table_name = 'assignments' AND tc.constraint_type = 'PRIMARY KEY';

        IF target_constraint IS NOT NULL THEN
            EXECUTE 'ALTER TABLE assignments DROP CONSTRAINT IF EXISTS ' || target_constraint;
        END IF;

        ALTER TABLE assignments RENAME COLUMN id TO old_id_text;
        ALTER TABLE assignments ADD COLUMN id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY;
    END IF;

    -- 2. Handling BOOKINGS Table (More complex due to Foreign Keys)
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='bookings' AND column_name='id' AND data_type='text') THEN
        -- Drop foreign keys referencing bookings(id) first
        SELECT tc.constraint_name INTO target_constraint
        FROM information_schema.table_constraints tc
        WHERE tc.table_name = 'assignments' AND tc.constraint_type = 'FOREIGN KEY' AND tc.constraint_name LIKE '%booking%';

        IF target_constraint IS NOT NULL THEN
            EXECUTE 'ALTER TABLE assignments DROP CONSTRAINT IF EXISTS ' || target_constraint;
        END IF;

        -- Find PK constraint for bookings
        SELECT tc.constraint_name INTO target_constraint
        FROM information_schema.table_constraints tc
        WHERE tc.table_name = 'bookings' AND tc.constraint_type = 'PRIMARY KEY';

        IF target_constraint IS NOT NULL THEN
            EXECUTE 'ALTER TABLE bookings DROP CONSTRAINT IF EXISTS ' || target_constraint;
        END IF;

        ALTER TABLE bookings RENAME COLUMN id TO old_id_text;
        ALTER TABLE bookings ADD COLUMN id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY;
        
        -- Fix assignments.booking_id if it's text
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='assignments' AND column_name='booking_id' AND data_type='text') THEN
            ALTER TABLE assignments RENAME COLUMN booking_id TO old_booking_id_text;
            ALTER TABLE assignments ADD COLUMN booking_id BIGINT;
        END IF;
    END IF;
END $$;

-- 3. Disable RLS (Critical for direct updates from client)
ALTER TABLE bookings DISABLE ROW LEVEL SECURITY;
ALTER TABLE assignments DISABLE ROW LEVEL SECURITY;
ALTER TABLE profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE packages_data DISABLE ROW LEVEL SECURITY;
ALTER TABLE message_logs DISABLE ROW LEVEL SECURITY;
ALTER TABLE message_templates DISABLE ROW LEVEL SECURITY;

-- 4. Add Missing Columns to Bookings
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS groom_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS bride_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS package_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT TRUE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_pin TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cover_photo_url TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS gallery_link TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS video_gallery_link TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS client_delivery_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS video_delivery_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS instant_photo_delivery BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS photographer_count NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS cinematographer_count NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS drone_duration TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_method_number TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS total_price NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS advance_payment NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS advance_paid NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS paid_amount NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS paid_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_history JSONB DEFAULT '[]'::jsonb;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_details TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS due_amount NUMERIC DEFAULT 0;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS holud_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS wedding_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS reception_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS other_event_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS event_location TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS needs_album BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS needs_pendrive BOOLEAN DEFAULT FALSE;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS client_id TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS client_name TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS client_email TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS client_phone TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS booking_date TEXT;
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS submission_date TEXT;

-- 5. Add Missing Columns to Assignments
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_title TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_date TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_time TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_location TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS bride_name TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS groom_name TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS payment_amount NUMERIC DEFAULT 0;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS paid_amount NUMERIC DEFAULT 0;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS file_delivery_date TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS delivery_time TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS file_status TEXT DEFAULT 'pending';
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'assigned';
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_schedule JSONB;

-- 6. Grant Full Permissions
GRANT ALL ON TABLE bookings TO anon, authenticated, service_role;
GRANT ALL ON TABLE assignments TO anon, authenticated, service_role;
GRANT ALL ON TABLE profiles TO anon, authenticated, service_role;
GRANT ALL ON TABLE packages_data TO anon, authenticated, service_role;
GRANT ALL ON TABLE message_logs TO anon, authenticated, service_role;
GRANT ALL ON TABLE message_templates TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

-- Success: Database successfully prepared!
`;

    const copyToClipboard = () => {
        navigator.clipboard.writeText(sqlCode);
        alert("Code Copied! Now Paste in Supabase.");
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl overflow-hidden animate-[fadeIn_0.3s]">
                <div className="bg-red-600 p-4 flex justify-between items-center text-white">
                    <h2 className="text-lg font-bold flex items-center gap-2"><Terminal size={20}/> Database Update Required / ডাটাবেস আপডেট</h2>
                    <button onClick={onClose}><X size={24}/></button>
                </div>
                <div className="p-6 space-y-4">
                    <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4">
                        <p className="text-sm text-gray-800 font-['Hind_Siliguri']">
                            <strong>গুরুত্বপূর্ণ:</strong> যদি Delete বা Update কাজ না করে, তবে এই কোডটি রান করা বাধ্যতামূলক।<br/>
                            এটি ডাটাবেসের পারমিশন ঠিক করবে এবং নতুন কলাম যোগ করবে।
                        </p>
                    </div>
                    
                    <div className="relative group">
                        <pre className="bg-gray-900 text-green-400 p-4 rounded text-xs overflow-x-auto h-40">
                            {sqlCode}
                        </pre>
                        <button onClick={copyToClipboard} className="absolute top-2 right-2 bg-white text-black text-xs font-bold px-3 py-1 rounded flex items-center gap-1 hover:bg-gray-200">
                            <Copy size={12}/> Copy Code
                        </button>
                    </div>

                    <div className="text-center pt-2">
                        <button onClick={onClose} className="bg-gray-200 text-gray-800 px-6 py-2 rounded font-bold hover:bg-gray-300">
                            Close & Continue
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const NotificationBell = ({ userId }: { userId: string }) => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    const fetchNotifications = async () => {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);
      if (data) setNotifications(data);
    };

    fetchNotifications();

    const subscription = supabase
      .channel('public:notifications')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, payload => {
        setNotifications(prev => [payload.new, ...prev]);
        // Trigger native Android notification if available
        if (window.Android && window.Android.showNotification) {
          window.Android.showNotification(payload.new.title, payload.new.message);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [userId]);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const markAsRead = async (id: string) => {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllAsRead = async () => {
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).eq('is_read', false);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  return (
    <div className="relative">
      <button onClick={() => setShowDropdown(!showDropdown)} className="relative p-2 text-gray-600 hover:bg-gray-100 rounded-full transition">
        <Bell size={24} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
            {unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowDropdown(false)} />
          <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl z-50 border border-gray-100 overflow-hidden">
            <div className="p-3 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-semibold text-gray-800">Notifications</h3>
              {unreadCount > 0 && (
                <button onClick={markAllAsRead} className="text-xs text-blue-600 hover:underline">Mark all read</button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-4 text-center text-gray-500 text-sm">No notifications yet</div>
              ) : (
                notifications.map(n => (
                  <div 
                    key={n.id} 
                    onClick={() => markAsRead(n.id)}
                    className={`p-3 border-b border-gray-50 cursor-pointer transition ${n.is_read ? 'bg-white' : 'bg-blue-50/50'}`}
                  >
                    <h4 className={`text-sm ${n.is_read ? 'text-gray-700' : 'text-gray-900 font-semibold'}`}>{n.title}</h4>
                    <p className="text-xs text-gray-500 mt-1">{n.message}</p>
                    <span className="text-[10px] text-gray-400 mt-2 block">
                      {new Date(n.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const DashboardShell = ({ user, currentView, children, onLogout, onChangeView }: any) => {
  const [isSidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);
  const toggleSidebar = () => setSidebarOpen(!isSidebarOpen);
  const handleNavClick = (view: string) => {
     onChangeView(view);
     if (window.innerWidth < 768) setSidebarOpen(false);
  };

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900 relative">
      {isSidebarOpen && window.innerWidth < 768 && <div className="fixed inset-0 bg-black bg-opacity-50 z-30" onClick={() => setSidebarOpen(false)}/>}
      <div className={`${isSidebarOpen ? 'w-64 translate-x-0' : 'w-0 -translate-x-full md:w-20 md:translate-x-0'} bg-gray-900 text-white transition-all duration-300 flex flex-col fixed top-0 h-full z-40 overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]`}>
        <div className="p-4 border-b border-gray-800 flex flex-col justify-center">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className={`font-bold text-yellow-400 ${isSidebarOpen ? 'text-lg' : 'text-xl mx-auto'}`}>{isSidebarOpen ? 'চিত্রবর্ণ - Chitroborno' : 'চ'}</span>
          </div>
          {isSidebarOpen && <span className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Role: {user?.role}</span>}
        </div>
        <div className="p-4 flex flex-col gap-2 flex-grow overflow-y-auto">
          {user.role === UserRole.CLIENT && (
             <>
               <div onClick={() => handleNavClick('my-bookings')}><NavItem icon={<Calendar />} label="My Bookings" open={isSidebarOpen} active={currentView === 'my-bookings'} /></div>
               <div onClick={() => handleNavClick('packages')}><NavItem icon={<Package />} label="Our Packages" open={isSidebarOpen} active={currentView === 'packages'} /></div>
               <div onClick={() => handleNavClick('book')}><NavItem icon={<Plus />} label="New Booking" open={isSidebarOpen} active={currentView === 'book'} /></div>
               <div onClick={() => handleNavClick('invoice')}><NavItem icon={<FileText />} label="Invoice" open={isSidebarOpen} active={currentView === 'invoice'} /></div>
               <div onClick={() => handleNavClick('gallery')}><NavItem icon={<ImageIcon />} label="Gallery" open={isSidebarOpen} active={currentView === 'gallery'} /></div>
             </>
          )}
          {isWorker(user.role) && (
               <>
                   <div onClick={() => handleNavClick('assignments')}><NavItem icon={<Briefcase />} label="Assigned Events" open={isSidebarOpen} active={currentView === 'assignments'} /></div>
                   <div onClick={() => handleNavClick('accounts')}><NavItem icon={<Calculator />} label="Accounts" open={isSidebarOpen} active={currentView === 'accounts'} /></div>
               </>
          )}
           {user.role === UserRole.ADMIN && (
             <>
               <div onClick={() => handleNavClick('bookings')}><NavItem icon={<Calendar />} label="Bookings" open={isSidebarOpen} active={currentView === 'bookings'} /></div>
               <div onClick={() => handleNavClick('automation')}><NavItem icon={<Zap className="text-yellow-400" />} label="SMS & Auto" open={isSidebarOpen} active={currentView === 'automation'} /></div>
               <div onClick={() => handleNavClick('calendar')}><NavItem icon={<CalendarDays />} label="Calendar" open={isSidebarOpen} active={currentView === 'calendar'} /></div>
               <div onClick={() => handleNavClick('clients')}><NavItem icon={<Users />} label="Clients" open={isSidebarOpen} active={currentView === 'clients'} /></div>
               <div onClick={() => handleNavClick('workers')}><NavItem icon={<Briefcase />} label="Workers" open={isSidebarOpen} active={currentView === 'workers'} /></div>
               <div onClick={() => handleNavClick('accounts')}><NavItem icon={<Calculator />} label="Accounts" open={isSidebarOpen} active={currentView === 'accounts'} /></div>
               <div onClick={() => handleNavClick('packages')}><NavItem icon={<Package />} label="Packages" open={isSidebarOpen} active={currentView === 'packages'} /></div>
               <a href="/admin" className="block">
                 <NavItem icon={<Terminal />} label="Website Content" open={isSidebarOpen} active={false} />
               </a>
             </>
          )}
          <div className="mt-auto pt-4 border-t border-gray-800">
              <a href="/" className="block">
                <NavItem icon={<ChevronLeft />} label="Back to Website" open={isSidebarOpen} active={false} />
              </a>
              <div onClick={() => handleNavClick('settings')}><NavItem icon={<Settings />} label="Profile" open={isSidebarOpen} active={currentView === 'settings'} /></div>
              <button onClick={onLogout} className="w-full flex items-center gap-3 text-red-400 hover:text-red-300 hover:bg-gray-800 p-2 rounded mt-2">
                  <LogOut size={20} />{isSidebarOpen && <span>Logout</span>}
              </button>
          </div>
        </div>
      </div>
      <div className={`flex-1 ${isSidebarOpen ? 'md:ml-64' : 'md:ml-20'} transition-all duration-300 flex flex-col min-w-0`}>
        <header className="bg-white shadow-sm p-4 pt-[calc(1rem+env(safe-area-inset-top))] flex justify-between items-center sticky top-0 z-30">
           <div className="flex items-center gap-4">
             <button onClick={toggleSidebar} className="text-gray-600 md:hidden"><Menu size={24} /></button>
             <h2 className="text-xl font-semibold text-gray-800 capitalize">{currentView.replace('-', ' ')}</h2>
           </div>
           <NotificationBell userId={user.id} />
        </header>
        <main className="p-4 md:p-6 flex-grow overflow-x-hidden pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</main>
      </div>
    </div>
  );
};

const NavItem = ({ icon, label, open, active }: any) => (
  <div className={`flex items-center gap-3 p-3 rounded cursor-pointer transition whitespace-nowrap ${active ? 'bg-yellow-500 text-white' : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}>
    <div className="min-w-[20px]">{icon}</div>
    {open && <span className="font-medium">{label}</span>}
  </div>
);

const BookingDetailsModal = ({ booking, onClose, onUpdateStatus, onUpdateGallery, onDelete, readOnly = false }: any) => {
  console.log("BookingDetailsModal mounted with booking:", booking);
  const [status, setStatus] = useState(booking.status);
  const [galleryLink, setGalleryLink] = useState(booking.galleryLink || '');
  const [videoGalleryLink, setVideoGalleryLink] = useState(booking.videoGalleryLink || '');
  const [clientDeliveryDate, setClientDeliveryDate] = useState(booking.clientDeliveryDate || '');
  const [videoDeliveryDate, setVideoDeliveryDate] = useState(booking.videoDeliveryDate || '');
  const [eventPin, setEventPin] = useState(booking.eventPin || '');
  const [brideName, setBrideName] = useState(booking.brideName || '');
  const [groomName, setGroomName] = useState(booking.groomName || '');
  const [isPublic, setIsPublic] = useState(booking.isPublic !== false);
  const [coverPhotoUrl, setCoverPhotoUrl] = useState(booking.coverPhotoUrl || '');
  const [clientName, setClientName] = useState(booking.clientName || '');
  const [clientPhone, setClientPhone] = useState(booking.clientPhone || '');
  const [clientEmail, setClientEmail] = useState(booking.clientEmail || '');
  const [address, setAddress] = useState(booking.address || '');
  
  // Voice confirmation call state
  const [autoVoiceCall, setAutoVoiceCall] = useState(true);
  const [voiceCallLoading, setVoiceCallLoading] = useState(false);
  const [voiceCallStatus, setVoiceCallStatus] = useState<{ type: 'success' | 'error' | 'calling', message: string } | null>(null);

  const normalizeTargetPhone = (raw: string | undefined | null): string => {
    if (!raw) return '';
    const bnToEnMap: Record<string, string> = {
      '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
      '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
    };
    const str = String(raw).replace(/[০-৯]/g, (d) => bnToEnMap[d] || d);
    let clean = str.replace(/\D/g, '');
    if (clean.startsWith('0088')) clean = clean.slice(4);
    else if (clean.startsWith('088')) clean = clean.slice(3);
    else if (clean.startsWith('88')) clean = clean.slice(2);
    if (clean.length === 10 && clean.startsWith('1')) clean = '0' + clean;
    if (clean.length > 11 && clean.startsWith('01')) clean = clean.slice(0, 11);
    return clean;
  };

  const handleSendConfirmation = async (options: { sendSms?: boolean; sendCall?: boolean; phoneToCall?: string } = {}) => {
    const { sendSms = false, sendCall = true, phoneToCall } = options;
    const rawTarget = phoneToCall || clientPhone || booking.clientPhone || booking.clientWhatsapp || booking.paymentMethodNumber;
    const cleanPhone = normalizeTargetPhone(rawTarget);

    if (!cleanPhone || cleanPhone.length < 11) {
      setVoiceCallStatus({ 
        type: 'error', 
        message: `সঠিক ফোন নম্বর পাওয়া যায়নি (${rawTarget || 'ফাঁকা'})। ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017xxxxxxxx)।` 
      });
      return false;
    }

    setVoiceCallLoading(true);
    setVoiceCallStatus({ type: 'calling', message: `কনফার্মেশন ভয়েস কল ডায়াল করা হচ্ছে (${cleanPhone})...` });

    try {
      const payload = {
        bookingId: booking.id,
        phoneNumber: cleanPhone,
        clientName: clientName || booking.clientName,
        eventDate: weddingDate || bookingDate || booking.weddingDate || booking.bookingDate || '',
        sendSms: false,
        sendCall: true
      };

      let res: Response | null = null;

      // 1. Try primary endpoint /api/booking/send-confirmation
      try {
        const r1 = await fetch('/api/booking/send-confirmation', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(payload)
        });
        if (r1.status !== 404 && r1.status !== 405) {
          res = r1;
        } else {
          console.warn('/api/booking/send-confirmation returned status ' + r1.status + ', trying voice direct...');
        }
      } catch (netErr) {
        console.warn('Initial endpoint network fail:', netErr);
      }

      // 2. Try fallback endpoint /api/voice/send-confirmation-call
      if (!res) {
        try {
          res = await fetch('/api/voice/send-confirmation-call', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            body: JSON.stringify(payload)
          });
        } catch (fallbackErr) {
          console.error('Fallback endpoint also failed:', fallbackErr);
        }
      }

      if (!res) {
        throw new Error('সার্ভারে সংযোগ করা সম্ভব হয়নি। ইন্টারনেট সংযোগ চেক করুন।');
      }

      // Safely read response text first to prevent WebKit "The string did not match the expected pattern" error
      const text = await res.text();
      let data: any;
      try {
        data = JSON.parse(text);
      } catch {
        if (res.status === 405) {
          throw new Error('সার্ভার রুট পাওয়া যায়নি (HTTP 405)। Vercel এ নতুন কোড রিডিপ্লয় (Redeploy) করুন।');
        }
        console.warn('API returned non-JSON response:', text.slice(0, 120));
        throw new Error(`সার্ভার থেকে অপ্রত্যাশিত রেসপন্স এসেছে (HTTP ${res.status})।`);
      }

      if (!res.ok || !data.success) {
        throw new Error(data.error || data.message || 'ভয়েস কল পাঠাতে ত্রুটি হয়েছে');
      }

      setVoiceCallStatus({
        type: 'success',
        message: `✅ সফল! ${data.phoneNumber || cleanPhone} এ কনফার্মেশন ভয়েস কল পাঠানো হয়েছে!`
      });
      return true;
    } catch (err: any) {
      console.error('Confirmation call error:', err);
      let errMsg = err.message || 'অজানা ত্রুটি';
      if (errMsg.includes('did not match the expected pattern')) {
        errMsg = 'সার্ভার সংযোগে সমস্যা হয়েছে, অনুগ্রহ করে পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।';
      }
      setVoiceCallStatus({
        type: 'error',
        message: `❌ কল পাঠানো যায়নি: ${errMsg}`
      });
      return false;
    } finally {
      setVoiceCallLoading(false);
    }
  };

  const handleSendVoiceCall = async (phoneToCall?: string) => {
    return handleSendConfirmation({ sendSms: false, sendCall: true, phoneToCall });
  };
  
  // Auto compute main date from form fillup date (submissionDate)
  const getAutoMainDate = (b: any) => {
    if (b?.submissionDate) {
      try {
        const d = new Date(b.submissionDate);
        if (!isNaN(d.getTime())) {
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        }
      } catch {
        // fallback
      }
    }
    return b?.bookingDate || new Date().toISOString().split('T')[0];
  };

  // New Booking Fields
  const [eventType, setEventType] = useState(booking.eventType || 'wedding');
  const [companyName, setCompanyName] = useState(booking.companyName || '');
  const [personName, setPersonName] = useState(booking.personName || '');
  const [birthdayAge, setBirthdayAge] = useState(booking.birthdayAge || '');
  const [shootType, setShootType] = useState(booking.shootType || '');
  const [extraDates, setExtraDates] = useState<{title: string, date: string}[]>(booking.extraDates || []);

  const [bookingDate, setBookingDate] = useState(() => booking.bookingDate || getAutoMainDate(booking));
  const [holudDate, setHoludDate] = useState(booking.holudDate || '');
  const [weddingDate, setWeddingDate] = useState(booking.weddingDate || '');
  const [receptionDate, setReceptionDate] = useState(booking.receptionDate || '');
  const [otherEventDate, setOtherEventDate] = useState(booking.otherEventDate || '');
  const [eventLocation, setEventLocation] = useState(booking.eventLocation || '');
  const [packageName, setPackageName] = useState(booking.packageName || '');
  const [photographerCount, setPhotographerCount] = useState(booking.photographerCount || 0);
  const [cinematographerCount, setCinematographerCount] = useState(booking.cinematographerCount || 0);
  const [droneDuration, setDroneDuration] = useState(booking.droneDuration || '');
  const [instantPhotoDelivery, setInstantPhotoDelivery] = useState(!!booking.instantPhotoDelivery);
  const [needsAlbum, setNeedsAlbum] = useState(!!booking.needsAlbum);
  const [needsPendrive, setNeedsPendrive] = useState(!!booking.needsPendrive);
  
  // Sync state if booking prop changes (e.g. after update)
  useEffect(() => {
    if (!booking) return;
    setStatus(booking.status);
    setGalleryLink(booking.galleryLink || '');
    setVideoGalleryLink(booking.videoGalleryLink || '');
    setClientDeliveryDate(booking.clientDeliveryDate || '');
    setVideoDeliveryDate(booking.videoDeliveryDate || '');
    setEventPin(booking.eventPin || '');
    setBrideName(booking.brideName || '');
    setGroomName(booking.groomName || '');
    setIsPublic(booking.isPublic !== false);
    setCoverPhotoUrl(booking.coverPhotoUrl || '');
    setClientName(booking.clientName || '');
    setClientPhone(booking.clientPhone || '');
    setClientEmail(booking.clientEmail || '');
    setAddress(booking.address || '');
    
    setEventType(booking.eventType || 'wedding');
    setCompanyName(booking.companyName || '');
    setPersonName(booking.personName || '');
    setBirthdayAge(booking.birthdayAge || '');
    setShootType(booking.shootType || '');
    setExtraDates(booking.extraDates || []);

    setBookingDate(booking.bookingDate || getAutoMainDate(booking));
    setHoludDate(booking.holudDate || '');
    setWeddingDate(booking.weddingDate || '');
    setReceptionDate(booking.receptionDate || '');
    setOtherEventDate(booking.otherEventDate || '');
    setEventLocation(booking.eventLocation || '');
    setPackageName(booking.packageName || '');
    setPhotographerCount(booking.photographerCount || 0);
    setCinematographerCount(booking.cinematographerCount || 0);
    setDroneDuration(booking.droneDuration || '');
    setInstantPhotoDelivery(!!booking.instantPhotoDelivery);
    setNeedsAlbum(!!booking.needsAlbum);
    setNeedsPendrive(!!booking.needsPendrive);
    setTotalPrice(booking.totalPrice === 0 ? '' : booking.totalPrice);
    setAdvancePayment(booking.advancePayment === 0 ? '' : booking.advancePayment);
    setPaidAmount(booking.paidAmount && Number(booking.paidAmount) > 0 ? booking.paidAmount : '');
    setPaymentHistory(Array.isArray(booking.paymentHistory) ? booking.paymentHistory : []);
  }, [booking]);

  // Helper to transform Google Drive link to direct display link
  const getDirectImageUrl = (url: string) => {
    if (!url) return '';
    if (url.includes('drive.google.com')) {
      const idMatch = url.match(/\/file\/d\/(.+?)\//) || url.match(/id=(.+?)(&|$)/);
      if (idMatch && idMatch[1]) {
        return `https://lh3.googleusercontent.com/u/0/d/${idMatch[1]}=w800-h800-iv1`;
      }
    }
    return url;
  };
  
  // Payment State
  const todayIsoDate = () => new Date().toISOString().split('T')[0];
  const [totalPrice, setTotalPrice] = useState<number | string>(booking.totalPrice === 0 ? '' : booking.totalPrice);
  const [advancePayment, setAdvancePayment] = useState<number | string>(booking.advancePayment === 0 ? '' : booking.advancePayment);
  const [paidAmount, setPaidAmount] = useState<number | string>(booking.paidAmount && Number(booking.paidAmount) > 0 ? booking.paidAmount : '');
  const [paymentHistory, setPaymentHistory] = useState<BookingPaymentEntry[]>(Array.isArray(booking.paymentHistory) ? booking.paymentHistory : []);
  const [paymentDate, setPaymentDate] = useState<string>(todayIsoDate());
  const [paymentNote, setPaymentNote] = useState<string>('');
  const [quickPayAmount, setQuickPayAmount] = useState<string>('');
  const [savingPayment, setSavingPayment] = useState<boolean>(false);
  const dueAmount = Math.max(0, (Number(totalPrice) || 0) - (Number(advancePayment) || 0) - (Number(paidAmount) || 0));

  const syncPaymentHistoryForSave = (
    targetPaid: number,
    baseHistory: BookingPaymentEntry[],
    entryDate: string,
    noteText?: string
  ): { history: BookingPaymentEntry[]; paidDate: string } => {
    const cleanTarget = Math.max(0, Number(targetPaid) || 0);
    if (cleanTarget === 0) {
      return { history: [], paidDate: '' };
    }
    let nextHistory = (Array.isArray(baseHistory) ? baseHistory : [])
      .filter((e) => Number(e?.amount) > 0)
      .map((e) => ({ ...e, amount: Number(e.amount) }));
    const prevSavedPaid = Math.max(0, Number(booking.paidAmount) || 0);
    let currentSum = nextHistory.reduce((s, e) => s + (Number(e.amount) || 0), 0);

    // Preserve legacy paid amount if no history entries existed before
    if (currentSum === 0 && prevSavedPaid > 0 && cleanTarget >= prevSavedPaid) {
      nextHistory.push({
        id: `pay_prev_${booking.id}`,
        amount: prevSavedPaid,
        date: booking.paidDate || '',
        note: 'Previous Paid'
      });
      currentSum = prevSavedPaid;
    }

    const safeDate = entryDate || todayIsoDate();
    const trimmedNote = noteText?.trim() || undefined;

    if (cleanTarget > currentSum) {
      nextHistory.push({
        id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        amount: cleanTarget - currentSum,
        date: safeDate,
        note: trimmedNote,
        recordedAt: new Date().toISOString()
      });
    } else if (cleanTarget < currentSum) {
      let remainingToRemove = currentSum - cleanTarget;
      const adjusted: BookingPaymentEntry[] = [...nextHistory];
      for (let i = adjusted.length - 1; i >= 0 && remainingToRemove > 0; i--) {
        const entryAmt = Number(adjusted[i].amount) || 0;
        if (entryAmt <= remainingToRemove) {
          remainingToRemove -= entryAmt;
          adjusted.splice(i, 1);
        } else {
          adjusted[i] = { ...adjusted[i], amount: entryAmt - remainingToRemove };
          remainingToRemove = 0;
        }
      }
      nextHistory = adjusted;
    }

    const lastDate = [...nextHistory].reverse().find((e) => e.date)?.date || safeDate;
    return { history: nextHistory, paidDate: lastDate };
  };

  const formatPaymentDisplayDate = (dateStr?: string) => {
    if (!dateStr) return 'তারিখ সংরক্ষিত নেই';
    return formatInvoiceDate(dateStr);
  };

  const [updateMsg, setUpdateMsg] = useState<{type: 'success'|'error', text: string} | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [invoiceDownloading, setInvoiceDownloading] = useState(false);
  const [showInvoicePreview, setShowInvoicePreview] = useState(false);

  // New states for Worker Assignment
  const [workers, setWorkers] = useState<User[]>([]);
  const [assignments, setAssignments] = useState<WorkerAssignment[]>([]);
  const [showWorkerForm, setShowWorkerForm] = useState(false);
  const [selectedAssignmentForDetails, setSelectedAssignmentForDetails] = useState<WorkerAssignment | null>(null);
  const [advanceModalAssignment, setAdvanceModalAssignment] = useState<WorkerAssignment | null>(null);
  const [advanceInputAmount, setAdvanceInputAmount] = useState<string>('');
  const [advanceInputMode, setAdvanceInputMode] = useState<'full' | 'add' | 'set'>('full');
  const [savingAdvance, setSavingAdvance] = useState(false);
  const [newAssignment, setNewAssignment] = useState<Partial<WorkerAssignment>>({
      eventTitle: '',
      eventDate: booking.bookingDate || '',
      eventSchedule: [],
      paymentAmount: 0,
      paidAmount: 0
  });

  const openPaymentModal = (assignment: WorkerAssignment, defaultMode: 'full' | 'add' | 'set' = 'full') => {
    setAdvanceModalAssignment(assignment);
    setAdvanceInputMode(defaultMode);
    const contract = Number(assignment.paymentAmount) || 0;
    const currentPaid = Number(assignment.paidAmount) || 0;
    const due = Math.max(0, contract - currentPaid);
    
    if (defaultMode === 'full') {
      setAdvanceInputAmount(String(contract));
    } else if (defaultMode === 'add') {
      setAdvanceInputAmount(due > 0 ? String(due) : '');
    } else {
      setAdvanceInputAmount(String(currentPaid));
    }
  };

  const resetWorkerForm = () => {
    setShowWorkerForm(false);
    setNewAssignment({
        id: undefined,
        workerId: '',
        eventTitle: booking.packageName || 'Event Coverage',
        eventDate: booking.bookingDate || '',
        eventTime: '',
        eventSchedule: [],
        eventLocation: booking.eventLocation || '',
        brideName: booking.brideName || '',
        groomName: booking.groomName || '',
        paymentAmount: 0,
        paidAmount: 0,
        status: 'assigned',
        fileStatus: 'pending'
    });
  };

  useEffect(() => {
    if (!readOnly) {
       StorageService.fetchUsers().then(users => setWorkers(users.filter(u => isWorker(u.role))));
       StorageService.fetchAssignments().then(assigns => setAssignments(assigns.filter(a => String(a.bookingId) === String(booking.id))));
    }
  }, [booking.id, readOnly]);

  const handleDeleteAssignment = async (id: string) => {
    // Removed confirm for iframe compatibility
    setLoading(true);
    try {
        await StorageService.deleteAssignment(id);
        const assigns = await StorageService.fetchAssignments();
        setAssignments(assigns.filter(a => String(a.bookingId) === String(booking.id)));
    } catch(e) {
        console.error(e);
        alert("Failed to delete assignment");
    }
    setLoading(false);
  };

  const handleSaveQuickAdvance = async () => {
    if (!advanceModalAssignment) return;
    const currentPaid = Number(advanceModalAssignment.paidAmount) || 0;
    const contract = Number(advanceModalAssignment.paymentAmount) || 0;

    let newPaid = 0;
    if (advanceInputMode === 'full') {
      newPaid = contract;
    } else if (advanceInputMode === 'add') {
      const amt = Number(advanceInputAmount);
      if (isNaN(amt) || amt < 0) {
        alert("Please enter a valid positive amount.");
        return;
      }
      newPaid = currentPaid + amt;
    } else {
      const amt = Number(advanceInputAmount);
      if (isNaN(amt) || amt < 0) {
        alert("Please enter a valid positive amount.");
        return;
      }
      newPaid = amt;
    }
    
    setSavingAdvance(true);
    try {
      const updatedPayload: WorkerAssignment = {
        ...advanceModalAssignment,
        id: String(advanceModalAssignment.id),
        paidAmount: newPaid
      };
      await StorageService.updateAssignment(updatedPayload);
      setAssignments(prev => prev.map(a => String(a.id) === String(updatedPayload.id) ? updatedPayload : a));
      const fresh = await StorageService.fetchAssignments();
      setAssignments(fresh.filter(a => String(a.bookingId) === String(booking.id)));
      setAdvanceModalAssignment(null);
      setAdvanceInputAmount('');
      alert(`Worker payment updated successfully! Total Paid: ৳${newPaid.toLocaleString()}`);
    } catch (err: any) {
      console.error(err);
      alert(`Failed to update payment: ${err?.message || 'Error occurred'}`);
    } finally {
      setSavingAdvance(false);
    }
  };

  const handleAssignWorker = async () => {
    const effectiveEventDate = newAssignment.eventDate || newAssignment.eventSchedule?.find(s => s.date)?.date || booking.bookingDate || '';
    if (!newAssignment.workerId || !newAssignment.eventTitle || !effectiveEventDate) {
        return alert("Please fill all required fields (Worker, Event Title, and Event Date)");
    }
    setLoading(true);
    try {
        const payload: WorkerAssignment = {
           ...(newAssignment.id ? { id: String(newAssignment.id) } : {}),
           workerId: newAssignment.workerId,
           bookingId: String(booking.id),
           eventTitle: newAssignment.eventTitle.trim(),
           eventDate: effectiveEventDate,
           eventTime: newAssignment.eventTime || '',
           eventSchedule: (newAssignment.eventSchedule || []).filter(s => s.date || s.subject),
           eventLocation: newAssignment.eventLocation || booking.eventLocation || '',
           brideName: newAssignment.brideName || booking.brideName || '',
           groomName: newAssignment.groomName || booking.groomName || '',
           paymentAmount: Number(newAssignment.paymentAmount) || 0,
           paidAmount: Number(newAssignment.paidAmount) || 0,
           fileDeliveryDate: newAssignment.fileDeliveryDate || '',
           deliveryTime: newAssignment.deliveryTime || '',
           fileStatus: newAssignment.fileStatus || 'pending',
           status: newAssignment.status || 'assigned'
        } as WorkerAssignment;

        if (newAssignment.id) {
            await StorageService.updateAssignment(payload);
            setAssignments(prev => prev.map(a => String(a.id) === String(payload.id) ? payload : a));
        } else {
            await StorageService.saveAssignment(payload);
        }
        const assigns = await StorageService.fetchAssignments();
        setAssignments(assigns.filter(a => String(a.bookingId) === String(booking.id)));
        resetWorkerForm();
        alert(newAssignment.id ? "Worker assignment updated successfully!" : "Worker assigned successfully!");
    } catch(e: any) {
        console.error(e);
        alert(`Failed to save assignment: ${e?.message || 'Error occurred'}`);
    } finally {
        setLoading(false);
    }
  };

  const getFullPayload = (overridePayment?: { paidAmount: number; paymentHistory: BookingPaymentEntry[]; paidDate: string }) => {
      const nextPaid = overridePayment ? overridePayment.paidAmount : (Number(paidAmount) || 0);
      const synced = overridePayment
        ? { history: overridePayment.paymentHistory, paidDate: overridePayment.paidDate }
        : syncPaymentHistoryForSave(nextPaid, paymentHistory, paymentDate, paymentNote);
      const nextTotal = Number(totalPrice) || 0;
      const nextAdvance = Number(advancePayment) || 0;
      const nextDue = Math.max(0, nextTotal - nextAdvance - nextPaid);
      return {
        ...booking,
        status,
        totalPrice: nextTotal,
        advancePayment: nextAdvance,
        paidAmount: nextPaid,
        paidDate: synced.paidDate || undefined,
        paymentHistory: synced.history,
        dueAmount: nextDue,
        eventPin,
        brideName,
        groomName,
        galleryLink,
        videoGalleryLink,
        clientDeliveryDate,
        videoDeliveryDate,
        isPublic,
        coverPhotoUrl,
        clientName,
        clientPhone,
        clientEmail,
        address,
        eventType,
        companyName,
        personName,
        birthdayAge,
        shootType,
        extraDates,
        bookingDate,
        holudDate,
        weddingDate,
        receptionDate,
        otherEventDate,
        eventLocation,
        packageName,
        photographerCount,
        cinematographerCount,
        droneDuration,
        instantPhotoDelivery,
        needsAlbum,
        needsPendrive
      };
  };

  const handleAddQuickPayment = async () => {
      const addAmt = Number(quickPayAmount);
      if (!Number.isFinite(addAmt) || addAmt <= 0) {
          setUpdateMsg({ type: 'error', text: 'সঠিক পেমেন্ট এমাউন্ট লিখুন।' });
          return;
      }
      setSavingPayment(true);
      setUpdateMsg(null);
      try {
          const entryDate = paymentDate || todayIsoDate();
          const currentPaid = Number(paidAmount) || 0;
          const baseSynced = syncPaymentHistoryForSave(currentPaid, paymentHistory, entryDate);
          const newEntry: BookingPaymentEntry = {
              id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              amount: addAmt,
              date: entryDate,
              note: paymentNote.trim() || undefined,
              recordedAt: new Date().toISOString()
          };
          const nextHistory = [...baseSynced.history, newEntry];
          const nextPaid = currentPaid + addAmt;
          const payload = getFullPayload({ paidAmount: nextPaid, paymentHistory: nextHistory, paidDate: entryDate });
          await onUpdateStatus(payload);
          setPaidAmount(nextPaid);
          setPaymentHistory(nextHistory);
          setQuickPayAmount('');
          setPaymentNote('');
          setUpdateMsg({ type: 'success', text: `৳${addAmt.toLocaleString()} পেমেন্ট (${formatPaymentDisplayDate(entryDate)}) সেভ হয়েছে!` });
          setTimeout(() => setUpdateMsg(null), 4000);
      } catch (e: any) {
          console.error('Quick payment save error:', e);
          setUpdateMsg({ type: 'error', text: 'পেমেন্ট সেভ হয়নি: ' + (e?.message || 'Error') });
      } finally {
          setSavingPayment(false);
      }
  };

  const handleDeletePaymentEntry = async (entryId: string) => {
      setSavingPayment(true);
      setUpdateMsg(null);
      try {
          const nextHistory = paymentHistory.filter((e) => e.id !== entryId);
          const nextPaid = nextHistory.reduce((s, e) => s + (Number(e.amount) || 0), 0);
          const lastDate = [...nextHistory].reverse().find((e) => e.date)?.date || '';
          const payload = getFullPayload({ paidAmount: nextPaid, paymentHistory: nextHistory, paidDate: lastDate });
          await onUpdateStatus(payload);
          setPaidAmount(nextPaid > 0 ? nextPaid : '');
          setPaymentHistory(nextHistory);
          setUpdateMsg({ type: 'success', text: 'পেমেন্ট এন্ট্রি মুছে আপডেট করা হয়েছে!' });
          setTimeout(() => setUpdateMsg(null), 3000);
      } catch (e: any) {
          console.error('Delete payment entry error:', e);
          setUpdateMsg({ type: 'error', text: 'ডিলিট করা যায়নি: ' + (e?.message || 'Error') });
      } finally {
          setSavingPayment(false);
      }
  };

  const handleStatusUpdate = async () => {
      setLoading(true);
      setUpdateMsg(null);
      
      // Safety timeout: if it takes more than 15 seconds, reset loading
      const timeoutId = setTimeout(() => setLoading(false), 15000);
      
      try {
          const payload = getFullPayload();
          console.log("Admin updating status/payment:", payload);
          await onUpdateStatus(payload);
          setPaymentHistory(payload.paymentHistory || []);
          setPaidAmount(payload.paidAmount && payload.paidAmount > 0 ? payload.paidAmount : '');
          setPaymentNote('');

          // If status is updated to 'confirmed' and autoVoiceCall is enabled:
          if (payload.status === 'confirmed' && autoVoiceCall) {
              const targetPhone = payload.clientPhone || clientPhone || booking.clientPhone || booking.clientWhatsapp || booking.paymentMethodNumber;
              if (targetPhone) {
                  await handleSendConfirmation({ sendSms: false, sendCall: true, phoneToCall: targetPhone });
              }
          }

          setUpdateMsg({
            type: 'success', 
            text: payload.status === 'confirmed' && autoVoiceCall
              ? 'বুকিং কনফার্ম করা হয়েছে এবং ক্লায়েন্টকে অটো ভয়েস কল পাঠানো হয়েছে!'
              : 'সব তথ্য ও পেমেন্ট সেভ করা হয়েছে!'
          });
          setTimeout(() => setUpdateMsg(null), 4000);
      } catch (e: any) {
          console.error("Status update error:", e);
          setUpdateMsg({type: 'error', text: 'ব্যর্থ হয়েছে: ' + (e.message || 'Error')});
          alert("সেভ করতে সমস্যা হয়েছে! " + (e.message || ''));
      } finally {
          clearTimeout(timeoutId);
          setLoading(false);
      }
  };

  const handleGalleryUpdate = async () => {
      setLoading(true);
      setUpdateMsg(null);
      let errorOccurred = false;
      let errorMsg = '';
      
      // Safety timeout
      const timeoutId = setTimeout(() => setLoading(false), 15000);
      
      try {
          const payload = getFullPayload();
          console.log("Admin updating gallery:", payload);
          await onUpdateGallery(payload);
          setPaymentHistory(payload.paymentHistory || []);
          setPaidAmount(payload.paidAmount && payload.paidAmount > 0 ? payload.paidAmount : '');
          setPaymentNote('');
          setUpdateMsg({type: 'success', text: 'সব তথ্য সেভ করা হয়েছে!'});
          setTimeout(() => setUpdateMsg(null), 3000);
      } catch (e: any) { 
          console.error("Gallery update error:", e);
          errorOccurred = true;
          errorMsg = e.message || 'Unknown error';
          
          if (errorMsg.includes('cover_photo_url')) {
              errorMsg = "আপনার ডাটাবেসে 'Cover Photo' কলামটি পাওয়া যায়নি। " + errorMsg;
          }
          
          setUpdateMsg({type: 'error', text: 'ব্যর্থ হয়েছে: ' + errorMsg}); 
      } finally {
          clearTimeout(timeoutId);
          setLoading(false);
          if (errorOccurred) {
              alert("সেভ করা সম্ভব হয়নি! দয়া করে সুপাবেস এ SQL কোডটি রান করে কলামগুলো চেক করুন।\n\nত্রুটি: " + errorMsg);
          }
      }
  };

  const handleDelete = async () => {
      setLoading(true);
      try {
          await onDelete(booking.id);
          onClose();
      } catch (e: any) {
          console.error("Delete error in modal:", e);
          if (!e.message?.includes("Failed to delete")) {
              alert("Error deleting booking: " + (e.message || "Unknown error"));
          }
      }
      setLoading(false);
  };

  const handleDownloadInvoiceJpg = async () => {
      if (invoiceDownloading) return;
      setInvoiceDownloading(true);
      setUpdateMsg(null);
      try {
          const payload = getFullPayload();
          const result = await downloadInvoiceJpg(payload);
          setUpdateMsg({
              type: 'success',
              text: `ইনভয়েস সফলভাবে ডাউনলোড হয়েছে: ${result.fileName}`
          });
          setTimeout(() => setUpdateMsg(null), 4000);
      } catch (err: any) {
          console.error('Admin invoice JPG download failed:', err);
          setUpdateMsg({
              type: 'error',
              text: `ইনভয়েস ডাউনলোড করা যায়নি: ${err?.message || 'Unknown error'}`
          });
      } finally {
          setInvoiceDownloading(false);
      }
  };

  return createPortal(
      <div className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s]">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto relative">
              <div className="p-4 sm:p-6 border-b flex flex-wrap justify-between items-center gap-3 sticky top-0 bg-white z-10">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                      <h2 className="text-xl sm:text-2xl font-bold">Booking Details</h2>

                      <button
                        type="button"
                        onClick={handleDownloadInvoiceJpg}
                        disabled={invoiceDownloading}
                        className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
                        title="এই ইভেন্টের ইনভয়েস JPG আকারে ডাউনলোড করুন"
                      >
                        {invoiceDownloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                        <span>{invoiceDownloading ? "তৈরি হচ্ছে..." : "Download Invoice (JPG)"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowInvoicePreview(true)}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-800 border border-gray-300 px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                        title="ইনভয়েস প্রিভিউ দেখুন"
                      >
                        <FileText size={14} />
                        <span>View Invoice</span>
                      </button>
                      
                      {!readOnly && status !== 'confirmed' && (
                          <button
                            type="button"
                            onClick={async () => {
                                setStatus('confirmed');
                                setAutoVoiceCall(true);
                                setLoading(true);
                                try {
                                    const targetPhone = clientPhone || booking.clientPhone || booking.clientWhatsapp || booking.paymentMethodNumber;
                                    const payload = {
                                        ...getFullPayload(),
                                        status: 'confirmed'
                                    };
                                    await onUpdateStatus(payload);
                                    if (targetPhone) {
                                        await handleSendConfirmation({ sendSms: false, sendCall: true, phoneToCall: targetPhone });
                                    }
                                    setUpdateMsg({
                                        type: 'success',
                                        text: 'বুকিং সফলভাবে কনফার্ম করা হয়েছে এবং ক্লায়েন্টকে অটো ভয়েস কল পাঠানো হয়েছে!'
                                    });
                                } catch (e: any) {
                                    console.error(e);
                                    setUpdateMsg({ type: 'error', text: 'ত্রুটি: ' + e.message });
                                } finally {
                                    setLoading(false);
                                }
                            }}
                            disabled={loading || voiceCallLoading}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                            title="বুকিং কনফার্ম করুন এবং ক্লায়েন্টের নম্বরে স্বয়ংক্রিয় ভয়েস কল পাঠান"
                          >
                            {voiceCallLoading ? <Loader2 size={14} className="animate-spin" /> : <PhoneCall size={14} />}
                            <span>{voiceCallLoading ? "কল ডায়াল হচ্ছে..." : "⚡ কনফার্ম ও অটো কল পাঠান"}</span>
                          </button>
                      )}

                      {!readOnly && (!showDeleteConfirm ? (
                          <button 
                            onClick={() => setShowDeleteConfirm(true)} 
                            className="flex items-center gap-1 text-red-600 hover:bg-red-50 px-3 py-1 rounded border border-red-200 text-sm font-bold transition"
                          >
                              <Trash2 size={16}/> Delete
                          </button>
                      ) : (
                          <div className="flex items-center gap-2 bg-red-50 p-1 rounded border border-red-200">
                              <span className="text-xs font-bold text-red-700 px-2">Confirm?</span>
                              <button 
                                onClick={handleDelete} 
                                disabled={loading}
                                className="bg-red-600 text-white px-3 py-1 rounded text-xs font-bold hover:bg-red-700 transition disabled:opacity-50"
                              >
                                  {loading ? "Deleting..." : "Yes, Delete"}
                              </button>
                              <button 
                                onClick={() => setShowDeleteConfirm(false)} 
                                className="bg-gray-200 text-gray-800 px-3 py-1 rounded text-xs font-bold hover:bg-gray-300 transition"
                              >
                                  No
                              </button>
                          </div>
                      ))}
                  </div>
                  <button onClick={onClose} className="hover:bg-gray-100 p-2 rounded-full"><X size={24}/></button>
              </div>
              {updateMsg && (
                <div className={`p-4 mx-6 mt-4 rounded-lg flex items-center gap-2 border animate-[slideIn_0.3s] ${updateMsg.type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                    {updateMsg.type === 'success' ? <CheckCircle size={18}/> : <AlertTriangle size={18}/>}
                    <span className="font-bold text-sm">{updateMsg.text}</span>
                </div>
              )}

              {voiceCallStatus && (
                <div className={`p-3 mx-6 mt-3 rounded-lg flex items-center justify-between gap-2 border text-xs font-semibold animate-[slideIn_0.3s] ${
                  voiceCallStatus.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' :
                  voiceCallStatus.type === 'error' ? 'bg-red-50 text-red-800 border-red-300' :
                  'bg-blue-50 text-blue-800 border-blue-300 animate-pulse'
                }`}>
                    <div className="flex items-center gap-2">
                        <PhoneCall size={16} className={voiceCallStatus.type === 'calling' ? 'animate-bounce text-blue-600' : 'text-emerald-600'} />
                        <span>{voiceCallStatus.message}</span>
                    </div>
                    <button 
                      type="button" 
                      onClick={() => setVoiceCallStatus(null)} 
                      className="text-gray-400 hover:text-gray-600 p-1 cursor-pointer"
                      title="বন্ধ করুন"
                    >
                        <X size={14}/>
                    </button>
                </div>
              )}

              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                      <div className="bg-gray-50 p-4 rounded">
                          <h3 className="font-bold text-gray-700 border-b pb-2 mb-2">Client Info</h3>
                          <div className="space-y-2 text-sm">
                              <div className="flex items-center gap-2">
                                  <strong className="w-20">Name:</strong>
                                  {readOnly ? <span>{clientName || '-'}</span> : <input type="text" value={clientName} onChange={e => setClientName(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-20">Phone:</strong>
                                  {readOnly ? <span>{clientPhone || '-'}</span> : (
                                      <div className="flex items-center gap-2 w-full">
                                          <input type="text" value={clientPhone} onChange={e => setClientPhone(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />
                                          {clientPhone && (
                                              <a
                                                  href={generateWhatsAppUrl(clientPhone, `প্রিয় ${clientName || 'ক্লায়েন্ট'}, চিত্রবর্ণ (Chitroborno) থেকে আপনার বুকিং সংক্রান্ত বার্তা...`)}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 shrink-0 shadow-sm transition"
                                                  title="WhatsApp এ মেসেজ পাঠান"
                                              >
                                                  <MessageSquare size={12} /> WhatsApp
                                              </a>
                                          )}
                                      </div>
                                  )}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-20">Email:</strong>
                                  {readOnly ? <span>{clientEmail || '-'}</span> : <input type="email" value={clientEmail} onChange={e => setClientEmail(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-20">Address:</strong>
                                  {readOnly ? <span>{address || '-'}</span> : <input type="text" value={address} onChange={e => setAddress(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>
                          </div>
                          
                          <div className="mt-4 pt-2 border-t border-gray-200 space-y-2">
                              <div className="flex items-center gap-2">
                                  <strong className="w-16 text-sm">Groom:</strong>
                                  {readOnly ? <span className="text-sm">{groomName || '-'}</span> : (
                                      <input 
                                          type="text" 
                                          value={groomName} 
                                          onChange={e => setGroomName(e.target.value)}
                                          className="border border-gray-300 p-1 rounded w-full text-sm focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                                          placeholder="Groom Name"
                                      />
                                  )}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-16 text-sm">Bride:</strong>
                                  {readOnly ? <span className="text-sm">{brideName || '-'}</span> : (
                                      <input 
                                          type="text" 
                                          value={brideName} 
                                          onChange={e => setBrideName(e.target.value)}
                                          className="border border-gray-300 p-1 rounded w-full text-sm focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                                          placeholder="Bride Name"
                                      />
                                  )}
                              </div>
                          </div>
                      </div>
                       <div className="bg-gray-50 p-4 rounded">
                          <h3 className="font-bold text-gray-700 border-b pb-2 mb-2">Event Info</h3>
                          <div className="space-y-2 text-sm">
                              <div className="flex items-center gap-2">
                                  <strong className="w-24">Event Type:</strong>
                                  {readOnly ? <span>{eventType || '-'}</span> : (
                                      <select value={eventType} onChange={e => setEventType(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none">
                                          <option value="wedding">Wedding</option>
                                          <option value="corporate">Corporate</option>
                                          <option value="portrait">Portrait</option>
                                          <option value="birthday">Birthday & Rice Ceremony</option>
                                          <option value="engagement">Engagement</option>
                                          <option value="others">Others Event</option>
                                      </select>
                                  )}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-24">Main Date:</strong>
                                  {readOnly ? <span className="font-semibold text-gray-800">{bookingDate || getAutoMainDate(booking)}</span> : (
                                      <div className="flex-1 flex items-center gap-2">
                                          <input 
                                              type="date" 
                                              value={bookingDate || getAutoMainDate(booking)} 
                                              onChange={e => setBookingDate(e.target.value)} 
                                              className="border border-gray-300 p-1 rounded flex-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-sm font-medium" 
                                          />
                                          {booking.submissionDate && (
                                              <button
                                                  type="button"
                                                  onClick={() => setBookingDate(getAutoMainDate(booking))}
                                                  title="ফর্ম পূরণ করার তারিখে অটো সেট করুন"
                                                  className="text-[10px] bg-yellow-100 hover:bg-yellow-200 text-yellow-800 border border-yellow-300 px-2 py-1 rounded font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1"
                                              >
                                                  ⚡ Auto (Fillup Date)
                                              </button>
                                          )}
                                      </div>
                                  )}
                              </div>
                              {booking.submissionDate && (
                                  <div className="text-[11px] text-gray-500 pl-26 -mt-1 flex items-center gap-1.5">
                                      <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                      <span>ক্লায়েন্ট ফর্ম পূরণের তারিখ:</span>
                                      <span className="font-bold text-gray-800">
                                          {new Date(booking.submissionDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                                      </span>
                                  </div>
                              )}
                              <div className="flex items-center gap-2">
                                  <strong className="w-24">Holud Date:</strong>
                                  {readOnly ? <span>{holudDate || '-'}</span> : <input type="date" value={holudDate} onChange={e => setHoludDate(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-24">Wedding Date:</strong>
                                  {readOnly ? <span>{weddingDate || '-'}</span> : <input type="date" value={weddingDate} onChange={e => setWeddingDate(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-24">Reception:</strong>
                                  {readOnly ? <span>{receptionDate || '-'}</span> : <input type="date" value={receptionDate} onChange={e => setReceptionDate(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-24">Other Date:</strong>
                                  {readOnly ? <span>{otherEventDate || '-'}</span> : <input type="date" value={otherEventDate} onChange={e => setOtherEventDate(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>

                              {/* Conditional Details based on Event Type */}
                              {(eventType === 'corporate' || eventType === 'others') && (
                                <>
                                  <div className="flex items-center gap-2">
                                      <strong className="w-24">{eventType === 'corporate' ? 'Company:' : 'Event Name:'}</strong>
                                      {readOnly ? <span>{companyName || '-'}</span> : <input type="text" value={companyName} onChange={e => setCompanyName(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                                  </div>
                                  <div className="flex items-center gap-2">
                                      <strong className="w-24">Host Name:</strong>
                                      {readOnly ? <span>{personName || '-'}</span> : <input type="text" value={personName} onChange={e => setPersonName(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                                  </div>
                                </>
                              )}

                              {eventType === 'birthday' && (
                                <>
                                  <div className="flex items-center gap-2">
                                      <strong className="w-24">Shoot Type:</strong>
                                      {readOnly ? <span>{shootType || '-'}</span> : (
                                          <select value={shootType} onChange={e => setShootType(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none">
                                              <option value="">Select</option>
                                              <option value="Birthday">Birthday</option>
                                              <option value="Rice Ceremony">Rice Ceremony</option>
                                          </select>
                                      )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                      <strong className="w-24">Age/Months:</strong>
                                      {readOnly ? <span>{birthdayAge || '-'}</span> : <input type="text" value={birthdayAge} onChange={e => setBirthdayAge(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                                  </div>
                                </>
                              )}

                              {!readOnly && (
                                <div className="mt-2 bg-white p-2 rounded border border-gray-200">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="font-bold text-xs">Extra Dates:</span>
                                        <button type="button" onClick={() => setExtraDates([...extraDates, {title: '', date: ''}])} className="text-[10px] bg-yellow-100 px-2 py-1 rounded text-yellow-800 font-bold">+ Add</button>
                                    </div>
                                    {extraDates.map((ed, idx) => (
                                        <div key={idx} className="flex gap-2 mb-1 items-center">
                                            <input type="text" value={ed.title} onChange={e => {
                                                const newDates = [...extraDates];
                                                newDates[idx].title = e.target.value;
                                                setExtraDates(newDates);
                                            }} placeholder="Title" className="border border-gray-300 p-1 rounded w-1/2 text-xs" />
                                            <input type="date" value={ed.date} onChange={e => {
                                                const newDates = [...extraDates];
                                                newDates[idx].date = e.target.value;
                                                setExtraDates(newDates);
                                            }} className="border border-gray-300 p-1 rounded w-1/2 text-xs" />
                                            <button onClick={() => {
                                                const newDates = extraDates.filter((_, i) => i !== idx);
                                                setExtraDates(newDates);
                                            }} className="text-red-500 text-lg">&times;</button>
                                        </div>
                                    ))}
                                </div>
                              )}
                              {readOnly && extraDates.length > 0 && (
                                <div className="mt-2">
                                    <strong className="block text-xs mb-1">Extra Dates:</strong>
                                    {extraDates.map((ed, idx) => (
                                        <div key={idx} className="text-xs bg-white p-1 rounded border mb-1 flex justify-between">
                                            <span>{ed.title}</span>
                                            <span className="font-medium">{ed.date}</span>
                                        </div>
                                    ))}
                                </div>
                              )}

                              <div className="flex items-center gap-2 pt-2 border-t">
                                  <strong className="w-24">Location:</strong>
                                  {readOnly ? <span>{eventLocation || '-'}</span> : <input type="text" value={eventLocation} onChange={e => setEventLocation(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-24 text-blue-700">Package:</strong>
                                  {readOnly ? <span className="text-blue-700 font-semibold">{packageName || '-'}</span> : <input type="text" value={packageName} onChange={e => setPackageName(e.target.value)} className="border border-blue-300 p-1 rounded w-full text-blue-700 font-semibold focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                              </div>
                              
                              <div className="grid grid-cols-2 gap-2 mt-2">
                                  <div className="flex items-center gap-2">
                                      <strong className="text-xs">Photo:</strong>
                                      {readOnly ? <span>{photographerCount}</span> : <input type="number" min="0" value={photographerCount} onChange={e => setPhotographerCount(Number(e.target.value))} className="border border-gray-300 p-1 rounded w-16 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                                  </div>
                                  <div className="flex items-center gap-2">
                                      <strong className="text-xs">Cinema:</strong>
                                      {readOnly ? <span>{cinematographerCount}</span> : <input type="number" min="0" value={cinematographerCount} onChange={e => setCinematographerCount(Number(e.target.value))} className="border border-gray-300 p-1 rounded w-16 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />}
                                  </div>
                              </div>
                              
                              <div className="flex items-center gap-2">
                                  <strong className="w-24">Drone:</strong>
                                  {readOnly ? <span>{droneDuration || '-'}</span> : <input type="text" value={droneDuration} onChange={e => setDroneDuration(e.target.value)} className="border border-gray-300 p-1 rounded w-full focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" placeholder="e.g. 1 hour" />}
                              </div>
                          </div>
                          
                          {readOnly ? (
                              <div className="mt-2 flex flex-wrap gap-2">
                                  {instantPhotoDelivery && <div className="bg-purple-100 text-purple-800 p-2 rounded text-xs font-bold flex items-center gap-2"><Zap size={14}/> Instant Photo Delivery Included</div>}
                                  {needsAlbum && <div className="bg-blue-100 text-blue-800 p-2 rounded text-xs font-bold">Album Included</div>}
                                  {needsPendrive && <div className="bg-blue-100 text-blue-800 p-2 rounded text-xs font-bold">Pen Drive Included</div>}
                              </div>
                          ) : (
                              <div className="mt-3 flex flex-col gap-2">
                                  <label className="flex items-center gap-2 cursor-pointer p-2 bg-purple-50 rounded border border-purple-100 w-fit">
                                      <input type="checkbox" checked={instantPhotoDelivery} onChange={e => setInstantPhotoDelivery(e.target.checked)} className="accent-purple-600 w-4 h-4" />
                                      <span className="text-xs font-bold text-purple-800 flex items-center gap-1"><Zap size={14}/> Instant Photo Delivery</span>
                                  </label>
                                  <label className="flex items-center gap-2 cursor-pointer p-2 bg-blue-50 rounded border border-blue-100 w-fit">
                                      <input type="checkbox" checked={needsAlbum} onChange={e => setNeedsAlbum(e.target.checked)} className="accent-blue-600 w-4 h-4" />
                                      <span className="text-xs font-bold text-blue-800 flex items-center gap-1">Include Album</span>
                                  </label>
                                  <label className="flex items-center gap-2 cursor-pointer p-2 bg-blue-50 rounded border border-blue-100 w-fit">
                                      <input type="checkbox" checked={needsPendrive} onChange={e => setNeedsPendrive(e.target.checked)} className="accent-blue-600 w-4 h-4" />
                                      <span className="text-xs font-bold text-blue-800 flex items-center gap-1">Include Pen Drive</span>
                                  </label>
                              </div>
                          )}
                      </div>
                  </div>
                  
                  <div className="space-y-4">
                      <div className="bg-yellow-50 p-4 rounded border border-yellow-200">
                          <h3 className="font-bold text-yellow-800 border-b border-yellow-200 pb-2 mb-2">Payment {readOnly ? '' : '(Editable)'}</h3>
                          
                          <div className="space-y-2">
                              <div className="flex justify-between items-center">
                                  <span className="text-sm font-bold">Total:</span>
                                  {readOnly ? <span className="font-bold">৳{Number(totalPrice).toLocaleString()}</span> : (
                                      <input 
                                          type="number" 
                                          value={totalPrice} 
                                          onChange={e => setTotalPrice(e.target.value)}
                                          className="border border-gray-300 p-1 rounded w-32 text-right font-bold focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                                      />
                                  )}
                              </div>
                              <div className="flex justify-between items-center">
                                  <span className="text-sm font-bold text-green-600">Advance:</span>
                                  {readOnly ? <span className="font-bold text-green-600">৳{Number(advancePayment).toLocaleString()}</span> : (
                                      <input 
                                          type="number" 
                                          value={advancePayment} 
                                          onChange={e => setAdvancePayment(e.target.value)}
                                          className="border border-gray-300 p-1 rounded w-32 text-right font-bold text-green-600 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                                      />
                                  )}
                              </div>
                              <div className="flex justify-between items-center gap-3">
                                  <span className="text-sm font-bold text-blue-600 whitespace-nowrap">Paid:</span>
                                  {readOnly ? <span className="font-bold text-blue-600 whitespace-nowrap tabular-nums">৳{Number(paidAmount || 0).toLocaleString()}</span> : (
                                      <input 
                                          type="number" 
                                          value={paidAmount} 
                                          onChange={e => setPaidAmount(e.target.value)}
                                          placeholder="0"
                                          className="border border-gray-300 p-1 rounded w-32 text-right font-bold text-blue-600 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none bg-white"
                                      />
                                  )}
                              </div>
                              {!readOnly && Number(paidAmount || 0) > Number(booking.paidAmount || 0) && (
                                  <p className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded px-2 py-1 text-right">
                                      নতুন পেমেন্ট: +৳{(Number(paidAmount || 0) - Number(booking.paidAmount || 0)).toLocaleString()} ({formatPaymentDisplayDate(paymentDate)})
                                  </p>
                              )}
                              <div className="flex justify-between items-center gap-3 border-t border-yellow-200 pt-2 mt-2">
                                  <span className="text-sm font-bold text-red-600 whitespace-nowrap">Due:</span>
                                  <span className="font-bold text-red-600 whitespace-nowrap tabular-nums">৳{dueAmount.toLocaleString()}</span>
                              </div>
                          </div>

                          {!readOnly && (
                              <div className="mt-3 pt-3 border-t border-yellow-200 space-y-2">
                                  <p className="text-[11px] font-bold text-yellow-900 uppercase tracking-wide">Add Paid Payment & Date</p>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      <div>
                                          <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Payment Date</label>
                                          <input
                                              type="date"
                                              value={paymentDate}
                                              onChange={e => setPaymentDate(e.target.value)}
                                              className="w-full border border-gray-300 rounded px-2 py-1 text-xs bg-white focus:border-yellow-500 outline-none"
                                          />
                                      </div>
                                      <div>
                                          <label className="block text-[10px] font-bold text-gray-600 mb-0.5">Note / Method (Optional)</label>
                                          <input
                                              type="text"
                                              value={paymentNote}
                                              onChange={e => setPaymentNote(e.target.value)}
                                              placeholder="Cash / bKash / Nagad"
                                              className="w-full border border-gray-300 rounded px-2 py-1 text-xs bg-white focus:border-yellow-500 outline-none"
                                          />
                                      </div>
                                  </div>
                                  <div className="flex gap-2">
                                      <input
                                          type="number"
                                          min="0"
                                          value={quickPayAmount}
                                          onChange={e => setQuickPayAmount(e.target.value)}
                                          placeholder="+ নতুন পেমেন্ট (৳)"
                                          className="flex-1 border border-blue-300 rounded px-2.5 py-1.5 text-xs font-semibold bg-white focus:border-blue-500 outline-none"
                                      />
                                      <button
                                          type="button"
                                          onClick={handleAddQuickPayment}
                                          disabled={savingPayment || loading}
                                          className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-3 py-1.5 rounded text-xs font-bold whitespace-nowrap flex items-center gap-1 transition cursor-pointer"
                                      >
                                          {savingPayment ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                                          <span>Add & Save</span>
                                      </button>
                                  </div>
                              </div>
                          )}

                          {(paymentHistory.length > 0 || Number(booking.paidAmount || 0) > 0) && (
                              <div className="mt-3 pt-3 border-t border-yellow-200">
                                  <p className="text-[11px] font-bold text-blue-900 uppercase tracking-wide mb-1.5 flex items-center gap-1">
                                      <Calendar size={12} className="text-blue-600" />
                                      Paid History / পেমেন্ট বিবরণ
                                  </p>
                                  {paymentHistory.length > 0 ? (
                                      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                                          {paymentHistory.map((entry) => (
                                              <div key={entry.id} className="flex items-center justify-between gap-2 bg-white border border-blue-100 rounded px-2.5 py-1.5 text-xs">
                                                  <div className="min-w-0">
                                                      <span className="font-bold text-blue-700 whitespace-nowrap tabular-nums">৳{Number(entry.amount || 0).toLocaleString()}</span>
                                                      <span className="text-gray-500 mx-1.5">•</span>
                                                      <span className="text-gray-700 font-medium">{formatPaymentDisplayDate(entry.date)}</span>
                                                      {entry.note && <span className="text-gray-500 text-[11px] ml-1.5">({entry.note})</span>}
                                                  </div>
                                                  {!readOnly && (
                                                      <button
                                                          type="button"
                                                          onClick={() => handleDeletePaymentEntry(entry.id)}
                                                          disabled={savingPayment}
                                                          className="text-red-500 hover:text-red-700 p-0.5 rounded shrink-0 cursor-pointer"
                                                          title="এই পেমেন্ট এন্ট্রি মুছুন"
                                                      >
                                                          <Trash2 size={12} />
                                                      </button>
                                                  )}
                                              </div>
                                          ))}
                                      </div>
                                  ) : (
                                      <div className="bg-white border border-blue-100 rounded px-2.5 py-1.5 text-xs flex justify-between items-center">
                                          <span className="text-gray-700">{formatPaymentDisplayDate(booking.paidDate)}</span>
                                          <span className="font-bold text-blue-700 whitespace-nowrap tabular-nums">৳{Number(booking.paidAmount || 0).toLocaleString()}</span>
                                      </div>
                                  )}
                              </div>
                          )}
                          
                          <p className="text-xs text-gray-500 mt-2">Method/Number: {booking.paymentMethodNumber}</p>
                      </div>
                      
                      {!readOnly && (
                          <div className="border border-gray-200 p-4 rounded bg-gray-50/50">
                              <h3 className="font-bold mb-2">Update Details & Payment</h3>
                              <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full border border-gray-300 p-2 rounded mb-2 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none bg-white">
                                  <option value="pending">Pending</option>
                                  <option value="confirmed">Confirmed</option>
                                  <option value="completed">Completed</option>
                                  <option value="cancelled">Cancelled</option>
                              </select>

                              {status === 'confirmed' && (
                                  <label className="flex items-center gap-2 mb-3 text-xs font-semibold text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200 cursor-pointer">
                                      <input 
                                        type="checkbox" 
                                        checked={autoVoiceCall} 
                                        onChange={e => setAutoVoiceCall(e.target.checked)} 
                                        className="accent-emerald-600 rounded cursor-pointer w-4 h-4"
                                      />
                                      <span>কনফার্মেশন সেভ করার সাথে সাথে ক্লায়েন্টের নম্বরে অটো ভয়েস কল যাবে</span>
                                  </label>
                              )}

                              <button 
                                onClick={handleStatusUpdate} 
                                disabled={loading} 
                                className={`w-full bg-black text-white py-2 rounded font-bold transition flex items-center justify-center gap-2 ${loading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-gray-800'}`}
                              >
                                {loading && <Loader2 size={18} className="animate-spin" />}
                                {loading ? "লোডিং..." : "সব তথ্য আপডেট করুন (Update All)"}
                              </button>

                              {/* Dedicated Voice Call Action Button */}
                              <div className="mt-3 pt-3 border-t border-gray-200">
                                  <button
                                    type="button"
                                    onClick={() => handleSendConfirmation({ sendSms: false, sendCall: true })}
                                    disabled={voiceCallLoading}
                                    className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white py-2 px-3 rounded-lg text-xs font-bold transition-all shadow flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                                    title="ক্লায়েন্টকে এখনই কনফার্মেশন ভয়েস কল পাঠান"
                                  >
                                    {voiceCallLoading ? <Loader2 size={16} className="animate-spin" /> : <PhoneCall size={16} />}
                                    <span>{voiceCallLoading ? "কল ডায়াল হচ্ছে..." : "📞 এখনই কনফার্মেশন ভয়েস কল পাঠান"}</span>
                                  </button>

                                  {voiceCallStatus && (
                                    <div className={`mt-2 p-2.5 rounded-lg text-xs font-semibold border ${
                                      voiceCallStatus.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-300' :
                                      voiceCallStatus.type === 'error' ? 'bg-red-50 text-red-800 border-red-300' :
                                      'bg-blue-50 text-blue-800 border-blue-300 animate-pulse'
                                    }`}>
                                      <div>{voiceCallStatus.message}</div>
                                      {voiceCallStatus.type === 'error' && (
                                        <div className="mt-2 pt-2 border-t border-red-200 flex items-center justify-between">
                                          <span className="text-[11px] text-red-700">ক্যাশ ক্লিয়ার / রিলোড:</span>
                                          <button 
                                            type="button" 
                                            onClick={() => window.location.reload()} 
                                            className="bg-red-600 hover:bg-red-700 text-white px-2.5 py-1 rounded text-xs font-bold transition shadow-xs cursor-pointer"
                                          >
                                            🔄 রিলোড করুন
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  )}
                              </div>
                          </div>
                      )}
                  </div>
                  
                  <div className="col-span-1 md:col-span-2 bg-blue-50 p-4 rounded border border-blue-100">
                      <h3 className="font-bold text-blue-800 mb-4">Deliverables & Gallery</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                              <label className="block text-xs font-bold mb-1">Photo Gallery Link</label>
                              {readOnly ? (
                                  galleryLink ? (
                                      <a href={galleryLink} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline text-sm font-bold flex items-center gap-1">
                                          View Gallery <ExternalLink size={14}/>
                                      </a>
                                  ) : <span className="text-sm text-gray-500 italic">Not available yet</span>
                              ) : (
                                  <input className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={galleryLink} onChange={e => setGalleryLink(e.target.value)} placeholder="Google Drive Link" />
                              )}
                          </div>
                          <div>
                              <label className="block text-xs font-bold mb-1">Photo Delivery Date</label>
                              {readOnly ? <span className="text-sm">{clientDeliveryDate || '-'}</span> : (
                                  <input type="date" className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={clientDeliveryDate} onChange={e => setClientDeliveryDate(e.target.value)} />
                              )}
                          </div>
                           <div>
                              <label className="block text-xs font-bold mb-1">Video Gallery Link</label>
                              {readOnly ? (
                                  videoGalleryLink ? (
                                      <a href={videoGalleryLink} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline text-sm font-bold flex items-center gap-1">
                                          View Video Gallery <ExternalLink size={14}/>
                                      </a>
                                  ) : <span className="text-sm text-gray-500 italic">Not available yet</span>
                              ) : (
                                  <input className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={videoGalleryLink} onChange={e => setVideoGalleryLink(e.target.value)} placeholder="Google Drive Link" />
                              )}
                          </div>
                          <div>
                              <label className="block text-xs font-bold mb-1">Video Delivery Date</label>
                              {readOnly ? <span className="text-sm">{videoDeliveryDate || '-'}</span> : (
                                  <input type="date" className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={videoDeliveryDate} onChange={e => setVideoDeliveryDate(e.target.value)} />
                              )}
                          </div>
                          <div className="col-span-1 md:col-span-2">
                              <label className="block text-xs font-bold mb-1 text-purple-800">Event PIN (For Guest Access)</label>
                              {readOnly ? (
                                  <span className="text-lg font-bold text-purple-800 tracking-widest">{eventPin || 'N/A'}</span>
                              ) : (
                                  <input type="text" className="w-full border border-gray-300 p-2 rounded uppercase focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={eventPin} onChange={e => setEventPin(e.target.value)} placeholder="e.g. KARIM2026" />
                              )}
                              {!readOnly && <p className="text-xs text-gray-500 mt-1">Guests can use this PIN to view photos/videos without signing up.</p>}
                          </div>
                          {!readOnly && (
                              <div className="col-span-1 md:col-span-2 mt-2">
                                  <label className="flex items-center gap-2 cursor-pointer bg-blue-100 p-3 rounded-lg border border-blue-200">
                                      <input 
                                          type="checkbox" 
                                          checked={isPublic} 
                                          onChange={e => setIsPublic(e.target.checked)}
                                          className="w-5 h-5 accent-blue-600"
                                      />
                                      <div className="flex flex-col">
                                          <span className="font-bold text-blue-900 text-sm">Show in Public Gallery (Other Events)</span>
                                          <span className="text-xs text-blue-700">If checked, this event will appear in the "Other Events" section for everyone.</span>
                                      </div>
                                  </label>
                              </div>
                          )}
                          <div className="col-span-1 md:col-span-2">
                              <label className="block text-xs font-bold mb-1 text-blue-800">Cover Photo URL (Gallery Card Image)</label>
                              {readOnly ? (
                                  <div className="flex flex-col gap-1">
                                      <span className="text-xs text-gray-500 break-all">{coverPhotoUrl || 'Default image used'}</span>
                                      {coverPhotoUrl && <img src={coverPhotoUrl} alt="Preview" className="w-20 h-20 object-cover rounded mt-1 border" />}
                                  </div>
                              ) : (
                                  <div className="flex flex-col gap-2">
                                      <input type="text" className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-xs" value={coverPhotoUrl} onChange={e => setCoverPhotoUrl(e.target.value)} placeholder="Direct Image URL or Google Drive Link" />
                                      {coverPhotoUrl && (
                                          <div className="relative w-24 h-24 group">
                                              <img 
                                                src={getDirectImageUrl(coverPhotoUrl)} 
                                                alt="Preview" 
                                                className="w-full h-full object-cover rounded border bg-gray-50"
                                                onError={(e) => {
                                                    (e.target as HTMLImageElement).src = 'https://placehold.co/400x400/eeeeee/999999?text=Invalid+Link';
                                                }}
                                              />
                                              <div className="absolute inset-x-0 bottom-0 bg-black/60 text-white text-[8px] p-0.5 text-center opacity-0 group-hover:opacity-100 transition-opacity">Preview</div>
                                          </div>
                                      )}
                                  </div>
                              )}
                          </div>
                      </div>
                      {!readOnly && (
                        <button 
                          onClick={handleGalleryUpdate} 
                          disabled={loading} 
                          className={`mt-4 bg-blue-600 text-white px-6 py-2 rounded font-bold transition flex items-center justify-center gap-2 ${loading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-blue-700'}`}
                        >
                          {loading && <Loader2 size={18} className="animate-spin" />}
                          {loading ? "সেভ হচ্ছে..." : "সব তথ্য সেভ করুন"}
                        </button>
                      )}

                      {/* ASSIGNED WORKERS SECTION (ADMIN ONLY) */}
                      {!readOnly && (
                          <div className="mt-8 border-t pt-6">
                              <div className="flex justify-between items-center mb-4">
                                  <div>
                                      <h3 className="text-xl font-bold">Assigned Workers</h3>
                                      <p className="text-xs text-gray-500">Worker scheduling & advance payment tracking</p>
                                  </div>
                                  <button onClick={() => { 
                                      if (showWorkerForm) {
                                          resetWorkerForm();
                                      } else {
                                          setNewAssignment({ 
                                              id: undefined,
                                              workerId: '', 
                                              eventTitle: booking.packageName || 'Event Coverage', 
                                              eventDate: booking.bookingDate || '', 
                                              eventSchedule: [], 
                                              paymentAmount: 0,
                                              paidAmount: 0,
                                              status: 'assigned',
                                              fileStatus: 'pending'
                                          }); 
                                          setShowWorkerForm(true); 
                                      }
                                  }} className="bg-black text-white px-3 py-1.5 rounded text-sm hover:bg-gray-800 transition font-medium flex items-center gap-1.5">
                                      {showWorkerForm ? <><X size={14}/> Cancel</> : (newAssignment.id ? <><Edit size={14}/> Edit Worker</> : <><Plus size={14}/> Assign Worker</>)}
                                  </button>
                              </div>

                              {showWorkerForm && (
                                  <div className="bg-gray-50 border border-gray-200 p-4 rounded-lg mb-4">
                                      <div className="flex justify-between items-center mb-3 pb-2 border-b border-gray-200">
                                          <span className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
                                              {newAssignment.id ? <><Edit size={15} className="text-blue-600"/> Edit Worker Assignment</> : <><Plus size={15} className="text-green-600"/> Assign New Worker</>}
                                          </span>
                                          {newAssignment.id && (
                                              <span className="text-xs bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full font-bold">
                                                  Editing existing record (no duplicate)
                                              </span>
                                          )}
                                      </div>

                                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                                          <div>
                                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Select Worker *</label>
                                              <select 
                                                  className="w-full border p-2 rounded bg-white text-sm"
                                                  value={newAssignment.workerId || ''}
                                                  onChange={e => setNewAssignment({...newAssignment, workerId: e.target.value})}
                                              >
                                                  <option value="">-- Select Worker --</option>
                                                  {workers.map(w => <option key={w.id} value={w.id}>{w.name} ({w.role})</option>)}
                                              </select>
                                          </div>
                                          <div>
                                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Event Title *</label>
                                              <input 
                                                  type="text" 
                                                  placeholder="e.g. Wedding Photography" 
                                                  className="w-full border p-2 rounded bg-white text-sm"
                                                  value={newAssignment.eventTitle || ''}
                                                  onChange={e => setNewAssignment({...newAssignment, eventTitle: e.target.value})}
                                              />
                                          </div>
                                          <div className="md:col-span-2">
                                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Event Dates *</label>
                                              <div className="flex items-center gap-2 mb-2">
                                                  <input 
                                                      type="date" 
                                                      className="w-full border p-2 rounded bg-white text-sm"
                                                      value={newAssignment.eventDate || ''}
                                                      onChange={e => setNewAssignment({...newAssignment, eventDate: e.target.value})}
                                                  />
                                                  <button type="button" onClick={() => setNewAssignment({...newAssignment, eventSchedule: [...(newAssignment.eventSchedule || []), {date: '', subject: ''}]})} className="bg-gray-200 px-3 py-2 rounded font-bold text-gray-700 hover:bg-gray-300 text-sm">+</button>
                                              </div>
                                              {newAssignment.eventSchedule?.map((schedule, idx) => (
                                                  <div key={idx} className="flex items-center gap-2 mb-2">
                                                      <input 
                                                          type="text"
                                                          placeholder="Subject (e.g. Holud)"
                                                          className="w-1/3 border p-2 rounded text-sm bg-white"
                                                          value={schedule.subject}
                                                          onChange={e => {
                                                              const newSchedule = [...(newAssignment.eventSchedule || [])];
                                                              newSchedule[idx] = { ...newSchedule[idx], subject: e.target.value };
                                                              setNewAssignment({...newAssignment, eventSchedule: newSchedule});
                                                          }}
                                                      />
                                                      <input 
                                                          type="date" 
                                                          className="w-full border p-2 rounded bg-white text-sm"
                                                          value={schedule.date}
                                                          onChange={e => {
                                                              const newSchedule = [...(newAssignment.eventSchedule || [])];
                                                              newSchedule[idx] = { ...newSchedule[idx], date: e.target.value };
                                                              setNewAssignment({...newAssignment, eventSchedule: newSchedule});
                                                          }}
                                                      />
                                                      <button type="button" onClick={() => {
                                                          const newSchedule = (newAssignment.eventSchedule || []).filter((_, i) => i !== idx);
                                                          setNewAssignment({...newAssignment, eventSchedule: newSchedule});
                                                      }} className="bg-red-100 px-3 py-2 rounded font-bold text-red-600 hover:bg-red-200 text-sm">-</button>
                                                  </div>
                                              ))}
                                          </div>
                                          <div>
                                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Total Payment (TK) *</label>
                                              <input 
                                                  type="number" 
                                                  placeholder="0"
                                                  className="w-full border p-2 rounded bg-white text-sm font-semibold"
                                                  value={newAssignment.paymentAmount || ''}
                                                  onChange={e => setNewAssignment({...newAssignment, paymentAmount: Number(e.target.value)})}
                                              />
                                          </div>
                                          <div className="bg-green-50/70 p-2.5 rounded-lg border border-green-200">
                                              <div className="flex justify-between items-center mb-1">
                                                  <label className="block text-xs font-bold text-green-800 uppercase">Paid / Advance (TK)</label>
                                                  <div className="flex items-center gap-1.5">
                                                      <button 
                                                          type="button" 
                                                          onClick={() => setNewAssignment({...newAssignment, paidAmount: Number(newAssignment.paymentAmount) || 0})}
                                                          className="text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 rounded font-bold transition shadow-xs flex items-center gap-1"
                                                          title="সম্পূর্ণ পরিশোধ হিসেবে সেট করুন"
                                                      >
                                                          <CheckCircle size={10}/> Paid (৳{(Number(newAssignment.paymentAmount) || 0).toLocaleString()})
                                                      </button>
                                                      <span className="text-[10px] bg-green-200 text-green-800 px-1.5 py-0.5 rounded font-bold">পরিশোধ/অগ্রিম</span>
                                                  </div>
                                              </div>
                                              <input 
                                                  type="number" 
                                                  placeholder="0"
                                                  className="w-full border border-green-300 p-2 rounded bg-white text-sm font-bold text-green-800"
                                                  value={newAssignment.paidAmount ?? ''}
                                                  onChange={e => setNewAssignment({...newAssignment, paidAmount: Number(e.target.value)})}
                                              />
                                          </div>
                                          <div>
                                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Worker Due (TK)</label>
                                              <div className="w-full border p-2 rounded bg-gray-100 text-gray-800 font-bold flex items-center justify-between text-sm">
                                                  <span>৳{Math.max(0, (Number(newAssignment.paymentAmount) || 0) - (Number(newAssignment.paidAmount) || 0)).toLocaleString()}</span>
                                                  <span className="text-[11px] text-gray-400 font-normal">Auto-calc</span>
                                              </div>
                                          </div>
                                          <div>
                                              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Status</label>
                                              <select 
                                                  className="w-full border p-2 rounded bg-white text-sm"
                                                  value={newAssignment.status || 'assigned'}
                                                  onChange={e => setNewAssignment({...newAssignment, status: e.target.value as any})}
                                              >
                                                  <option value="assigned">Assigned</option>
                                                  <option value="completed">Completed</option>
                                              </select>
                                          </div>
                                          <div className="md:col-span-2 lg:col-span-4 flex justify-end items-center gap-3 mt-2">
                                              <button 
                                                type="button" 
                                                onClick={resetWorkerForm}
                                                className="px-4 py-2 border rounded text-gray-600 hover:bg-gray-200 text-sm font-medium"
                                                disabled={loading}
                                              >
                                                  Cancel
                                              </button>
                                              <button 
                                                onClick={handleAssignWorker}
                                                disabled={loading}
                                                className="bg-green-600 text-white px-6 py-2 rounded font-bold hover:bg-green-700 disabled:opacity-50 transition text-sm flex items-center gap-1.5"
                                              >
                                                  {loading ? <Loader2 size={16} className="animate-spin"/> : (newAssignment.id ? <CheckCircle size={16}/> : <Save size={16}/>)}
                                                  {loading ? "Saving..." : (newAssignment.id ? "Update Assignment" : "Save Assignment")}
                                              </button>
                                          </div>
                                      </div>
                                  </div>
                              )}

                              {assignments.length > 0 ? (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      {assignments.map(a => {
                                          const worker = workers.find(w => w.id === a.workerId);
                                          const contract = Number(a.paymentAmount) || 0;
                                          const paid = Number(a.paidAmount) || 0;
                                          const due = Math.max(0, contract - paid);
                                          return (
                                              <div key={a.id} className="border p-4 rounded-lg bg-white shadow-sm flex flex-col gap-2 hover:border-gray-300 transition">
                                                  <div className="flex justify-between items-start">
                                                      <div>
                                                          <p className="font-bold text-gray-900 text-base">{worker ? worker.name : 'Unknown Worker'}</p>
                                                          <p className="text-xs text-gray-500 font-medium">{worker ? worker.role : ''}</p>
                                                      </div>
                                                      <div className="flex flex-col items-end gap-1.5">
                                                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${a.status === "completed" ? "bg-green-100 text-green-800" : "bg-yellow-100 text-yellow-800"}`}>
                                                              {a.status}
                                                          </span>
                                                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                              {worker?.phone && (
                                                                  <a
                                                                      href={generateWhatsAppUrl(worker.phone, `হ্যালো ${worker.name}, অ্যাসাইনমেন্ট "${a.eventTitle}" সম্পর্কে চিত্রবর্ণ থেকে বার্তা...`)}
                                                                      target="_blank"
                                                                      rel="noopener noreferrer"
                                                                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition shadow-sm"
                                                                      title="Worker কে WhatsApp করুন"
                                                                  >
                                                                      <MessageSquare size={12}/> WA
                                                                  </a>
                                                              )}
                                                              {due > 0 ? (
                                                                  <button 
                                                                      onClick={() => openPaymentModal(a, 'full')} 
                                                                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition shadow-sm"
                                                                      title={`বাকি ৳${due.toLocaleString()} পরিশোধ করুন (Mark as Paid)`}
                                                                      disabled={loading}
                                                                  >
                                                                      <CheckCircle size={12}/> Paid
                                                                  </button>
                                                              ) : (
                                                                  <button 
                                                                      onClick={() => openPaymentModal(a, 'set')} 
                                                                      className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300 px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition"
                                                                      title="সম্পূর্ণ পরিশোধিত (Payment Details / Edit)"
                                                                      disabled={loading}
                                                                  >
                                                                      <CheckCircle size={12}/> Paid
                                                                  </button>
                                                              )}
                                                              <button 
                                                                  onClick={() => openPaymentModal(a, 'add')} 
                                                                  className="bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition shadow-sm"
                                                                  title="Add or update advance payment"
                                                                  disabled={loading}
                                                              >
                                                                  <DollarSign size={12}/> Advance
                                                              </button>
                                                              <button 
                                                                  onClick={() => setSelectedAssignmentForDetails(a)} 
                                                                  className="bg-gray-50 text-gray-700 hover:bg-gray-100 border border-gray-200 px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition"
                                                                  title="View full assignment details"
                                                                  disabled={loading}
                                                              >
                                                                  <Eye size={12}/> Details
                                                              </button>
                                                              <button 
                                                                  onClick={() => { 
                                                                      setNewAssignment({
                                                                          id: a.id,
                                                                          workerId: a.workerId,
                                                                          bookingId: a.bookingId,
                                                                          eventTitle: a.eventTitle,
                                                                          eventDate: a.eventDate,
                                                                          eventTime: a.eventTime,
                                                                          eventSchedule: a.eventSchedule ? [...a.eventSchedule] : [],
                                                                          eventLocation: a.eventLocation,
                                                                          brideName: a.brideName,
                                                                          groomName: a.groomName,
                                                                          paymentAmount: a.paymentAmount || 0,
                                                                          paidAmount: a.paidAmount || 0,
                                                                          fileDeliveryDate: a.fileDeliveryDate,
                                                                          deliveryTime: a.deliveryTime,
                                                                          fileStatus: a.fileStatus,
                                                                          status: a.status
                                                                      }); 
                                                                      setShowWorkerForm(true); 
                                                                  }} 
                                                                  className="bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition" 
                                                                  title="Edit assignment without duplicate"
                                                                  disabled={loading}
                                                              >
                                                                  <Edit size={12}/> Edit
                                                              </button>
                                                              <button 
                                                                  onClick={() => handleDeleteAssignment(a.id)} 
                                                                  className="bg-red-50 text-red-500 hover:bg-red-100 border border-red-200 px-2 py-1 rounded text-xs font-bold flex items-center gap-1 transition"
                                                                  title="Delete assignment"
                                                                  disabled={loading}
                                                              >
                                                                  <Trash2 size={12}/> Delete
                                                              </button>
                                                          </div>
                                                      </div>
                                                  </div>
                                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 pt-2 border-t border-gray-100">
                                                      <div>
                                                          <p className="text-[10px] text-gray-400 font-bold uppercase">Event</p>
                                                          <p className="text-sm font-semibold truncate text-gray-800">{a.eventTitle}</p>
                                                      </div>
                                                      <div>
                                                          <p className="text-[10px] text-gray-400 font-bold uppercase">Date</p>
                                                          <p className="text-sm font-semibold text-gray-800">{a.eventDate}</p>
                                                          {a.eventSchedule && a.eventSchedule.filter(s => s.date).map((s, idx) => (
                                                              <p key={idx} className="text-xs text-gray-600">
                                                                  {s.subject ? s.subject + ': ' : ''}{s.date}
                                                              </p>
                                                          ))}
                                                      </div>
                                                      <div className="bg-green-50/50 p-1.5 rounded border border-green-100">
                                                          <p className="text-[10px] text-gray-500 font-bold uppercase">Contract / Adv</p>
                                                          <p className="text-sm font-bold text-gray-800">৳{contract.toLocaleString()}</p>
                                                          <p className="text-xs font-bold text-green-700">
                                                              {due === 0 && contract > 0 ? "Paid: " : "Adv: "}৳{paid.toLocaleString()}
                                                          </p>
                                                      </div>
                                                      <div className="bg-gray-50 p-1.5 rounded border border-gray-100">
                                                          <p className="text-[10px] text-gray-400 font-bold uppercase">Worker Due</p>
                                                          <p className={`text-sm font-bold ${due > 0 ? "text-red-600" : "text-green-600"}`}>
                                                              ৳{due.toLocaleString()}
                                                              {due === 0 && contract > 0 && <span className="text-[10px] font-semibold text-green-600 block">(পরিশোধিত)</span>}
                                                          </p>
                                                      </div>
                                                  </div>
                                              </div>
                                          )
                                      })}
                                  </div>
                              ) : (
                                  <p className="text-gray-500 text-sm italic">No workers assigned to this booking yet.</p>
                              )}
                              
                              <div className="mt-6 bg-green-50 p-4 rounded-lg border border-green-200">
                                  <h4 className="font-bold text-green-800 mb-3 border-b border-green-200 pb-2">Accounts & Profit Summary</h4>
                                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                      <div>
                                          <p className="text-xs text-gray-500 font-bold uppercase">Total Contract</p>
                                          <p className="text-lg font-bold text-gray-800">৳{(Number(totalPrice) || 0).toLocaleString()}</p>
                                      </div>
                                      <div>
                                          <p className="text-xs text-gray-500 font-bold uppercase">Total Worker Costs</p>
                                          <p className="text-lg font-bold text-red-600">৳{assignments.reduce((sum, a) => sum + (Number(a.paymentAmount) || 0), 0).toLocaleString()}</p>
                                      </div>
                                      <div>
                                          <p className="text-xs text-gray-500 font-bold uppercase">Worker Advance Paid</p>
                                          <p className="text-lg font-bold text-blue-600">৳{assignments.reduce((sum, a) => sum + (Number(a.paidAmount) || 0), 0).toLocaleString()}</p>
                                      </div>
                                      <div>
                                          <p className="text-xs text-gray-500 font-bold uppercase">Worker Total Due</p>
                                          <p className="text-lg font-bold text-amber-700">৳{assignments.reduce((sum, a) => sum + Math.max(0, (Number(a.paymentAmount) || 0) - (Number(a.paidAmount) || 0)), 0).toLocaleString()}</p>
                                      </div>
                                      <div className="col-span-2 md:col-span-4 pt-2 border-t border-green-200 flex justify-between items-center">
                                          <span className="text-sm font-bold text-gray-700">Estimated Net Profit (Contract - Worker Costs):</span>
                                          <span className="text-xl font-black text-green-700">৳{((Number(totalPrice) || 0) - assignments.reduce((sum, a) => sum + (Number(a.paymentAmount) || 0), 0)).toLocaleString()}</span>
                                      </div>
                                  </div>
                              </div>
                          </div>
                      )}
                  </div>
              </div>
          </div>

          {/* Quick Advance Payment Modal */}
          {advanceModalAssignment && (
              <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4">
                  <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-5 border border-gray-200 animate-[fadeIn_0.15s]">
                      <div className="flex justify-between items-center border-b pb-3 mb-4">
                          <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700">
                                  <DollarSign size={18}/>
                              </div>
                              <div>
                                  <h3 className="text-base font-bold text-gray-900">Worker Payment & Advance</h3>
                                  <p className="text-xs text-gray-500">টাকা পরিশোধ, অগ্রিম এন্ট্রি বা পরিবর্তন করুন</p>
                              </div>
                          </div>
                          <button 
                              onClick={() => setAdvanceModalAssignment(null)} 
                              className="p-1 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition"
                          >
                              <X size={18}/>
                          </button>
                      </div>

                      <div className="bg-gray-50 p-3.5 rounded-lg mb-4 border border-gray-200 text-sm">
                          <p className="font-bold text-gray-900">
                              {workers.find(w => w.id === advanceModalAssignment.workerId)?.name || 'Worker'}
                          </p>
                          <p className="text-xs text-gray-500">{advanceModalAssignment.eventTitle}</p>
                          <div className="grid grid-cols-3 gap-2 mt-3 text-center">
                              <div className="bg-white p-2 rounded border">
                                  <span className="text-[10px] text-gray-400 uppercase font-bold block">Contract</span>
                                  <span className="font-bold text-gray-800">৳{(Number(advanceModalAssignment.paymentAmount) || 0).toLocaleString()}</span>
                              </div>
                              <div className="bg-green-50 p-2 rounded border border-green-200">
                                  <span className="text-[10px] text-green-600 uppercase font-bold block">Paid / Adv</span>
                                  <span className="font-bold text-green-700">৳{(Number(advanceModalAssignment.paidAmount) || 0).toLocaleString()}</span>
                              </div>
                              <div className="bg-red-50 p-2 rounded border border-red-200">
                                  <span className="text-[10px] text-red-600 uppercase font-bold block">Current Due</span>
                                  <span className="font-bold text-red-600">৳{Math.max(0, (Number(advanceModalAssignment.paymentAmount) || 0) - (Number(advanceModalAssignment.paidAmount) || 0)).toLocaleString()}</span>
                              </div>
                          </div>
                      </div>

                      <div className="space-y-3">
                          <div className="flex gap-1.5">
                              <button 
                                  type="button"
                                  onClick={() => {
                                      setAdvanceInputMode('full');
                                      setAdvanceInputAmount(String(Number(advanceModalAssignment.paymentAmount) || 0));
                                  }} 
                                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold border transition flex items-center justify-center gap-1 ${advanceInputMode === "full" ? "bg-emerald-600 text-white border-emerald-600 shadow-sm" : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"}`}
                              >
                                  <CheckCircle size={13}/> Full Paid
                              </button>
                              <button 
                                  type="button"
                                  onClick={() => {
                                      setAdvanceInputMode('add');
                                      setAdvanceInputAmount('');
                                  }} 
                                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold border transition flex items-center justify-center gap-1 ${advanceInputMode === "add" ? "bg-green-600 text-white border-green-600 shadow-sm" : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"}`}
                              >
                                  + Add Payment
                              </button>
                              <button 
                                  type="button"
                                  onClick={() => {
                                      setAdvanceInputMode('set');
                                      setAdvanceInputAmount(String(Number(advanceModalAssignment.paidAmount) || 0));
                                  }} 
                                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold border transition flex items-center justify-center gap-1 ${advanceInputMode === "set" ? "bg-blue-600 text-white border-blue-600 shadow-sm" : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"}`}
                              >
                                  Set Total
                              </button>
                          </div>

                          {advanceInputMode === 'full' ? (
                              <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-lg text-center space-y-1">
                                  <p className="text-xs font-bold text-emerald-800 uppercase">Confirm Full Payment</p>
                                  <p className="text-2xl font-black text-emerald-700">
                                      ৳{(Number(advanceModalAssignment.paymentAmount) || 0).toLocaleString()}
                                  </p>
                                  <p className="text-xs text-gray-600">
                                      বাকি <strong>৳{Math.max(0, (Number(advanceModalAssignment.paymentAmount) || 0) - (Number(advanceModalAssignment.paidAmount) || 0)).toLocaleString()}</strong> পরিশোধ হয়ে যাবে এবং মোট পরিশোধ হবে <strong>৳{(Number(advanceModalAssignment.paymentAmount) || 0).toLocaleString()}</strong> (Due: ৳0)।
                                  </p>
                              </div>
                          ) : (
                              <div>
                                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                                      {advanceInputMode === 'add' ? 'Amount to Add (৳)' : 'New Total Paid Amount (৳)'}
                                  </label>
                                  <input 
                                      type="number" 
                                      placeholder="0" 
                                      className="w-full border-2 border-emerald-500 p-2.5 rounded-lg text-lg font-bold text-gray-900 outline-none focus:ring-2 focus:ring-emerald-400"
                                      value={advanceInputAmount}
                                      onChange={e => setAdvanceInputAmount(e.target.value)}
                                      autoFocus
                                  />
                                  {advanceInputAmount && !isNaN(Number(advanceInputAmount)) && (
                                      <p className="text-xs text-gray-600 mt-1.5">
                                          New Total Paid: <strong className="text-green-700">৳{(advanceInputMode === 'add' ? (Number(advanceModalAssignment.paidAmount) || 0) + Number(advanceInputAmount) : Number(advanceInputAmount)).toLocaleString()}</strong> | Remaining Due: <strong className="text-red-600">৳{Math.max(0, (Number(advanceModalAssignment.paymentAmount) || 0) - (advanceInputMode === 'add' ? (Number(advanceModalAssignment.paidAmount) || 0) + Number(advanceInputAmount) : Number(advanceInputAmount))).toLocaleString()}</strong>
                                      </p>
                                  )}
                              </div>
                          )}

                          <div className="flex justify-end gap-2 pt-3 border-t">
                              <button 
                                  type="button" 
                                  onClick={() => setAdvanceModalAssignment(null)}
                                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded text-sm font-bold"
                                  disabled={savingAdvance}
                              >
                                  Cancel
                              </button>
                              <button 
                                  type="button" 
                                  onClick={handleSaveQuickAdvance}
                                  disabled={savingAdvance || (advanceInputMode !== 'full' && !advanceInputAmount)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 disabled:opacity-50 transition shadow-sm"
                              >
                                  {savingAdvance ? <Loader2 size={16} className="animate-spin"/> : <CheckCircle size={16}/>}
                                  {savingAdvance ? 'Saving...' : (advanceInputMode === 'full' ? 'Confirm Full Paid' : 'Save Payment')}
                              </button>
                          </div>
                      </div>
                  </div>
              </div>
          )}

          {/* View / Edit Assignment Details Modal */}
          {selectedAssignmentForDetails && (
              <AssignmentDetailsModal 
                  assignment={selectedAssignmentForDetails} 
                  onClose={() => setSelectedAssignmentForDetails(null)} 
                  onUpdated={async (updated) => {
                      setAssignments(prev => prev.map(a => String(a.id) === String(updated.id) ? updated : a));
                      const fresh = await StorageService.fetchAssignments();
                      setAssignments(fresh.filter(a => String(a.bookingId) === String(booking.id)));
                      setSelectedAssignmentForDetails(updated);
                  }}
              />
          )}

          {/* Invoice Preview Modal for Admin */}
          {showInvoicePreview && (
              <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-3 sm:p-4 animate-[fadeIn_0.2s]">
                  <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[92vh] overflow-hidden flex flex-col relative">
                      <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b bg-gray-50">
                          <span className="font-bold text-gray-800 text-sm flex items-center gap-2">
                              <FileText size={16} className="text-indigo-600" />
                              Invoice Preview ({getInvoiceCode(booking.id)})
                          </span>
                          <button
                              type="button"
                              onClick={() => setShowInvoicePreview(false)}
                              className="p-1.5 hover:bg-gray-200 rounded-full transition cursor-pointer"
                              aria-label="Close invoice preview"
                          >
                              <X size={20} />
                          </button>
                      </div>
                      <div className="overflow-y-auto flex-1">
                          <InvoiceCard booking={getFullPayload()} />
                      </div>
                  </div>
              </div>
          )}
      </div>,
      document.body
    );
};

const AssignmentDetailsModal = ({ 
    assignment, 
    onClose, 
    onUpdated 
}: { 
    assignment: WorkerAssignment; 
    onClose: () => void; 
    onUpdated?: (updated: WorkerAssignment) => void; 
}) => {
    const [currentAssignment, setCurrentAssignment] = useState<WorkerAssignment>(assignment);
    const [isEditing, setIsEditing] = useState(false);
    const [workers, setWorkers] = useState<User[]>([]);
    const [saving, setSaving] = useState(false);
    const [editData, setEditData] = useState<WorkerAssignment>({
        ...assignment,
        eventSchedule: assignment.eventSchedule ? [...assignment.eventSchedule] : []
    });

    useEffect(() => {
        StorageService.fetchUsers().then(users => setWorkers(users.filter(u => isWorker(u.role))));
    }, []);

    useEffect(() => {
        setCurrentAssignment(assignment);
        setEditData({
            ...assignment,
            eventSchedule: assignment.eventSchedule ? [...assignment.eventSchedule] : []
        });
    }, [assignment]);

    const handleSaveEdit = async () => {
        if (!editData.workerId || !editData.eventTitle) {
            alert("Worker and Event Title are required.");
            return;
        }

        const effectiveEventDate = editData.eventDate || editData.eventSchedule?.find(s => s.date)?.date || '';
        if (!effectiveEventDate) {
            alert("Please provide an Event Date or at least one schedule date.");
            return;
        }

        setSaving(true);
        try {
            const payload: WorkerAssignment = {
                id: currentAssignment.id,
                workerId: editData.workerId,
                bookingId: editData.bookingId || currentAssignment.bookingId,
                eventTitle: editData.eventTitle.trim(),
                eventDate: effectiveEventDate,
                eventTime: editData.eventTime || '',
                eventSchedule: (editData.eventSchedule || []).filter(s => s.date || s.subject),
                eventLocation: editData.eventLocation || '',
                brideName: editData.brideName || '',
                groomName: editData.groomName || '',
                paymentAmount: Number(editData.paymentAmount) || 0,
                paidAmount: Number(editData.paidAmount) || 0,
                fileDeliveryDate: editData.fileDeliveryDate || '',
                deliveryTime: editData.deliveryTime || '',
                fileStatus: editData.fileStatus || 'pending',
                status: editData.status || 'assigned'
            };

            await StorageService.updateAssignment(payload);
            setCurrentAssignment(payload);
            setIsEditing(false);
            if (onUpdated) {
                onUpdated(payload);
            }
            alert("Assignment details updated successfully!");
        } catch (err: any) {
            console.error("Failed to update assignment details:", err);
            alert(`Failed to save changes: ${err?.message || 'Error occurred'}`);
        } finally {
            setSaving(false);
        }
    };

    const currentWorker = workers.find(w => w.id === currentAssignment.workerId);

    return createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s]">
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-5 border-b flex justify-between items-center sticky top-0 bg-white z-10">
                    <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800">
                        <Briefcase size={22} className="text-blue-600"/> 
                        {isEditing ? 'Edit Assignment Details' : 'Assignment Details'}
                    </h2>
                    <div className="flex items-center gap-2">
                        {!isEditing && (
                            <button 
                                onClick={() => {
                                    setEditData({
                                        ...currentAssignment,
                                        eventSchedule: currentAssignment.eventSchedule ? [...currentAssignment.eventSchedule] : []
                                    });
                                    setIsEditing(true);
                                }}
                                className="bg-blue-50 text-blue-600 hover:bg-blue-100 px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 transition"
                            >
                                <Edit size={14}/> Edit
                            </button>
                        )}
                        <button onClick={onClose} className="hover:bg-gray-100 p-1.5 rounded-full text-gray-500 hover:text-gray-800">
                            <X size={20}/>
                        </button>
                    </div>
                </div>
                
                {isEditing ? (
                    <div className="p-6 space-y-4">
                        <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 text-xs text-blue-800 flex items-center gap-2">
                            <Edit size={16} className="shrink-0"/>
                            <span>Update the assigned worker information, event schedule, dates, payments, and delivery details.</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Assigned Worker *</label>
                                <select 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.workerId || ''}
                                    onChange={e => setEditData({...editData, workerId: e.target.value})}
                                >
                                    <option value="">-- Select Worker --</option>
                                    {workers.map(w => (
                                        <option key={w.id} value={w.id}>{w.name} ({w.role})</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Event Title *</label>
                                <input 
                                    type="text" 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.eventTitle || ''}
                                    onChange={e => setEditData({...editData, eventTitle: e.target.value})}
                                    placeholder="e.g. Wedding Photography"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Location / Venue</label>
                                <input 
                                    type="text" 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.eventLocation || ''}
                                    onChange={e => setEditData({...editData, eventLocation: e.target.value})}
                                    placeholder="e.g. Dhaka Community Center"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Bride Name</label>
                                    <input 
                                        type="text" 
                                        className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                        value={editData.brideName || ''}
                                        onChange={e => setEditData({...editData, brideName: e.target.value})}
                                        placeholder="Bride name"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Groom Name</label>
                                    <input 
                                        type="text" 
                                        className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                        value={editData.groomName || ''}
                                        onChange={e => setEditData({...editData, groomName: e.target.value})}
                                        placeholder="Groom name"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Main Event Date *</label>
                                <input 
                                    type="date" 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.eventDate || ''}
                                    onChange={e => setEditData({...editData, eventDate: e.target.value})}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Event Time</label>
                                <input 
                                    type="text" 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.eventTime || ''}
                                    onChange={e => setEditData({...editData, eventTime: e.target.value})}
                                    placeholder="e.g. 7:00 PM"
                                />
                            </div>

                            {/* Multi-date Schedule */}
                            <div className="md:col-span-2 bg-gray-50 p-3 rounded-lg border border-gray-200">
                                <div className="flex justify-between items-center mb-2">
                                    <label className="text-xs font-bold text-gray-700 uppercase">Event Schedule / Multi-dates</label>
                                    <button 
                                        type="button" 
                                        onClick={() => setEditData({
                                            ...editData, 
                                            eventSchedule: [...(editData.eventSchedule || []), { date: '', subject: '' }]
                                        })}
                                        className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1"
                                    >
                                        <Plus size={12}/> Add Date Row
                                    </button>
                                </div>
                                {(editData.eventSchedule || []).length === 0 ? (
                                    <p className="text-xs text-gray-400 italic">No extra scheduled dates. Click above to add.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {(editData.eventSchedule || []).map((s, idx) => (
                                            <div key={idx} className="flex items-center gap-2">
                                                <input 
                                                    type="text"
                                                    placeholder="Subject (e.g. Holud / Reception)"
                                                    className="w-1/2 border border-gray-300 p-1.5 rounded text-xs bg-white"
                                                    value={s.subject || ''}
                                                    onChange={e => {
                                                        const updated = [...(editData.eventSchedule || [])];
                                                        updated[idx] = { ...updated[idx], subject: e.target.value };
                                                        setEditData({...editData, eventSchedule: updated});
                                                    }}
                                                />
                                                <input 
                                                    type="date"
                                                    className="w-1/2 border border-gray-300 p-1.5 rounded text-xs bg-white"
                                                    value={s.date || ''}
                                                    onChange={e => {
                                                        const updated = [...(editData.eventSchedule || [])];
                                                        updated[idx] = { ...updated[idx], date: e.target.value };
                                                        setEditData({...editData, eventSchedule: updated});
                                                    }}
                                                />
                                                <button 
                                                    type="button" 
                                                    onClick={() => {
                                                        const updated = (editData.eventSchedule || []).filter((_, i) => i !== idx);
                                                        setEditData({...editData, eventSchedule: updated});
                                                    }}
                                                    className="p-1.5 text-red-500 hover:bg-red-50 rounded"
                                                >
                                                    <Trash2 size={14}/>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Contract Amount (৳) *</label>
                                <input 
                                    type="number" 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.paymentAmount || ''}
                                    onChange={e => setEditData({...editData, paymentAmount: Number(e.target.value)})}
                                    placeholder="0"
                                />
                            </div>

                            <div>
                                <div className="flex justify-between items-center mb-1">
                                    <label className="block text-xs font-bold text-gray-600 uppercase">Advance / Paid Amount (৳)</label>
                                    <button 
                                        type="button" 
                                        onClick={() => setEditData({...editData, paidAmount: Number(editData.paymentAmount) || 0})}
                                        className="text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 rounded font-bold transition shadow-xs flex items-center gap-1"
                                        title="সম্পূর্ণ পরিশোধ হিসেবে সেট করুন"
                                    >
                                        <CheckCircle size={10}/> Paid (৳{(Number(editData.paymentAmount) || 0).toLocaleString()})
                                    </button>
                                </div>
                                <input 
                                    type="number" 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.paidAmount ?? ''}
                                    onChange={e => setEditData({...editData, paidAmount: Number(e.target.value)})}
                                    placeholder="0"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">File Delivery Deadline</label>
                                <input 
                                    type="date" 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.fileDeliveryDate || ''}
                                    onChange={e => setEditData({...editData, fileDeliveryDate: e.target.value})}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Delivery Time</label>
                                <input 
                                    type="text" 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.deliveryTime || ''}
                                    onChange={e => setEditData({...editData, deliveryTime: e.target.value})}
                                    placeholder="e.g. 5:00 PM"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">File Status</label>
                                <select 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.fileStatus || 'pending'}
                                    onChange={e => setEditData({...editData, fileStatus: e.target.value as any})}
                                >
                                    <option value="pending">Pending</option>
                                    <option value="completed">Completed</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 uppercase mb-1">Assignment Status</label>
                                <select 
                                    className="w-full border border-gray-300 p-2 rounded bg-white text-sm"
                                    value={editData.status || 'assigned'}
                                    onChange={e => setEditData({...editData, status: e.target.value as any})}
                                >
                                    <option value="assigned">Assigned</option>
                                    <option value="completed">Completed</option>
                                </select>
                            </div>
                        </div>

                        <div className="p-4 border-t flex justify-end gap-3 pt-4">
                            <button 
                                type="button"
                                onClick={() => setIsEditing(false)}
                                disabled={saving}
                                className="px-4 py-2 border rounded text-gray-600 hover:bg-gray-100 text-sm font-bold"
                            >
                                Cancel
                            </button>
                            <button 
                                type="button"
                                onClick={handleSaveEdit}
                                disabled={saving}
                                className="bg-green-600 text-white px-6 py-2 rounded text-sm font-bold hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                            >
                                {saving ? <Loader2 size={16} className="animate-spin"/> : <Save size={16}/>}
                                {saving ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="p-6 space-y-6">
                        {/* Header Info */}
                        <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                            <div className="flex justify-between items-start">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-800">{currentAssignment.eventTitle}</h3>
                                    {currentWorker && (
                                        <div className="flex items-center gap-2 mt-1">
                                            <p className="text-sm font-semibold text-blue-600">
                                                Assigned to: {currentWorker.name} ({currentWorker.role})
                                            </p>
                                            {currentWorker.phone && (
                                                <a
                                                    href={generateWhatsAppUrl(currentWorker.phone, `হ্যালো ${currentWorker.name}, ইভেন্ট "${currentAssignment.eventTitle}" এর দায়িত্ব ও ডিটেইলস নিয়ে চিত্রবর্ণ থেকে মেসেজ করা হচ্ছে...`)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 rounded text-xs font-bold flex items-center gap-1 shadow-sm transition"
                                                    title="Worker কে WhatsApp করুন"
                                                >
                                                    <MessageSquare size={11} /> WhatsApp
                                                </a>
                                            )}
                                        </div>
                                    )}
                                    <p className="text-gray-500 flex items-center gap-2 mt-1 text-sm">
                                        <MapPin size={16}/> {currentAssignment.eventLocation || 'Location not specified'}
                                    </p>
                                </div>
                                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${currentAssignment.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}`}>
                                    {currentAssignment.status}
                                </span>
                            </div>
                        </div>

                        {/* Couple Info */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="bg-pink-50 p-4 rounded border border-pink-100">
                                <p className="text-xs font-bold text-pink-600 uppercase mb-1">Bride Name</p>
                                <p className="font-bold text-gray-800">{currentAssignment.brideName || 'N/A'}</p>
                            </div>
                            <div className="bg-blue-50 p-4 rounded border border-blue-100">
                                <p className="text-xs font-bold text-blue-600 uppercase mb-1">Groom Name</p>
                                <p className="font-bold text-gray-800">{currentAssignment.groomName || 'N/A'}</p>
                            </div>
                        </div>

                        {/* Schedule */}
                        <div className="border border-gray-200 rounded overflow-hidden">
                            <div className="bg-gray-100 p-3 font-bold text-sm text-gray-700 border-b">Event Schedule</div>
                            <div className="p-4 bg-white">
                                {currentAssignment.eventSchedule && currentAssignment.eventSchedule.some(s => s.date) ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        {currentAssignment.eventSchedule.filter(s => s.date).map((s, i) => (
                                            <div key={i} className="flex items-center gap-3 p-2 border rounded bg-gray-50">
                                                <div className="bg-black text-white w-8 h-8 flex items-center justify-center rounded font-bold text-xs">{i+1}</div>
                                                <div>
                                                    <p className="font-bold text-sm">{s.subject || 'Event'}</p>
                                                    <p className="text-xs text-gray-500">{s.date}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-4">
                                        <div>
                                            <p className="text-xs font-bold text-gray-500">Date</p>
                                            <p className="font-bold">{currentAssignment.eventDate}</p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-gray-500">Time</p>
                                            <p className="font-bold">{currentAssignment.eventTime || 'N/A'}</p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Financials */}
                        <div className="grid grid-cols-3 gap-4 text-center">
                            <div className="bg-gray-100 p-4 rounded">
                                <p className="text-xs font-bold text-gray-500 uppercase">Contract</p>
                                <p className="text-xl font-bold text-gray-800">৳{Number(currentAssignment.paymentAmount || 0).toLocaleString()}</p>
                            </div>
                            <div className="bg-green-100 p-4 rounded">
                                <p className="text-xs font-bold text-green-600 uppercase">Paid / Adv</p>
                                <p className="text-xl font-bold text-green-700">৳{Number(currentAssignment.paidAmount || 0).toLocaleString()}</p>
                            </div>
                            <div className="bg-red-100 p-4 rounded">
                                <p className="text-xs font-bold text-red-600 uppercase">Due</p>
                                <p className="text-xl font-bold text-red-700">৳{Math.max(0, (Number(currentAssignment.paymentAmount) || 0) - (Number(currentAssignment.paidAmount) || 0)).toLocaleString()}</p>
                            </div>
                        </div>

                        {/* Delivery Info */}
                        <div className="bg-purple-50 p-4 rounded border border-purple-100 flex justify-between items-center">
                            <div>
                                <p className="text-xs font-bold text-purple-600 uppercase mb-1">File Delivery Deadline</p>
                                <p className="font-bold text-gray-800 flex items-center gap-2">
                                    <Calendar size={16}/> {currentAssignment.fileDeliveryDate || 'Not Set'}
                                </p>
                                {currentAssignment.deliveryTime && <p className="text-xs text-blue-600 font-bold mt-1">Time: {currentAssignment.deliveryTime}</p>}
                            </div>
                            <div className="text-right">
                                <p className="text-xs font-bold text-purple-600 uppercase mb-1">Status</p>
                                <span className={`px-3 py-1 rounded text-xs font-bold uppercase ${currentAssignment.fileStatus === 'completed' ? 'bg-green-500 text-white' : 'bg-yellow-400 text-black'}`}>
                                    {currentAssignment.fileStatus || 'Pending'}
                                </span>
                            </div>
                        </div>

                        <div className="p-4 border-t bg-gray-50 flex flex-wrap justify-between items-center gap-2">
                            <div className="flex items-center gap-2">
                                <button 
                                    onClick={() => {
                                        setEditData({
                                            ...currentAssignment,
                                            eventSchedule: currentAssignment.eventSchedule ? [...currentAssignment.eventSchedule] : []
                                        });
                                        setIsEditing(true);
                                    }}
                                    className="bg-blue-600 text-white px-4 py-2 rounded font-bold hover:bg-blue-700 flex items-center gap-1.5 text-sm transition shadow-xs"
                                >
                                    <Edit size={16}/> Edit Assignment
                                </button>
                                {Math.max(0, (Number(currentAssignment.paymentAmount) || 0) - (Number(currentAssignment.paidAmount) || 0)) > 0 && (
                                    <button 
                                        onClick={async () => {
                                            const fullPaid = Number(currentAssignment.paymentAmount) || 0;
                                            try {
                                                const updated = { ...currentAssignment, paidAmount: fullPaid };
                                                await StorageService.saveAssignment(updated);
                                                setCurrentAssignment(updated);
                                                if (onUpdated) onUpdated(updated);
                                            } catch (err) {
                                                console.error("Failed to mark assignment full paid", err);
                                            }
                                        }}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded font-bold flex items-center gap-1.5 text-sm transition shadow-xs"
                                        title="সম্পূর্ণ বকেয়া পরিশোধ হিসেবে চিহ্নিত করুন"
                                    >
                                        <CheckCircle size={16}/> Mark Paid (৳{(Number(currentAssignment.paymentAmount) || 0).toLocaleString()})
                                    </button>
                                )}
                            </div>
                            <button onClick={onClose} className="bg-black text-white px-6 py-2 rounded font-bold hover:bg-gray-800 text-sm">
                                Close
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
};

const getBookingEventDateDisplay = (b: BookingData) => {
    const dates = [
        b.holudDate && `${b.holudDate} (Holud)`,
        b.weddingDate && `${b.weddingDate} (Wedding)`,
        b.receptionDate && `${b.receptionDate} (Reception)`,
        b.otherEventDate && `${b.otherEventDate} (Other)`,
        ...(b.extraDates || []).map(ed => ed.date && `${ed.date} (${ed.title || 'Other'})`)
    ].filter(Boolean);
    return dates.length > 0 ? dates.join(', ') : b.bookingDate;
};

const AccountsDashboard = () => {
    const [stats, setStats] = useState({ income: 0, collected: 0, expense: 0, profit: 0, due: 0 });
    const [clientStats, setClientStats] = useState<any[]>([]);
    const [workerStats, setWorkerStats] = useState<any[]>([]);
    const [allBookings, setAllBookings] = useState<BookingData[]>([]);
    const [allAssignments, setAllAssignments] = useState<WorkerAssignment[]>([]);
    const [allUsers, setAllUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState<'overview' | 'clients' | 'workers'>('overview');
    const [selectedClient, setSelectedClient] = useState<any | null>(null);
    const [selectedWorker, setSelectedWorker] = useState<any | null>(null);
    const [viewAssignment, setViewAssignment] = useState<WorkerAssignment | null>(null);
    const [selectedMonth, setSelectedMonth] = useState<string>('all');
    const [filterType, setFilterType] = useState<'all' | 'month' | 'year'>('all');
    const [availableMonths, setAvailableMonths] = useState<string[]>([]);
    const [availableYears, setAvailableYears] = useState<string[]>([]);

    useEffect(() => {
        const load = async () => {
            const bookings = await StorageService.fetchBookings();
            const assignments = await StorageService.fetchAssignments();
            const users = await StorageService.fetchUsers();
            
            setAllBookings(bookings);
            setAllAssignments(assignments);
            setAllUsers(users);

            const months = new Set<string>();
            const years = new Set<string>();

            bookings.forEach(b => {
                const dates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                if (b.extraDates) {
                    b.extraDates.forEach(ed => { if (ed.date) dates.push(ed.date); });
                }
                
                dates.forEach(date => {
                    if (date) {
                        const monthMatch = String(date).match(/^(\d{4})-(\d{2})/);
                        if (monthMatch) {
                            months.add(`${monthMatch[1]}-${monthMatch[2]}`);
                            years.add(monthMatch[1]);
                        }
                    }
                });
            });
            assignments.forEach(a => {
                const dates = [a.eventDate].filter(Boolean);
                if (a.eventSchedule && a.eventSchedule.length > 0) {
                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                dates.forEach(date => {
                    if (date) {
                        const monthMatch = String(date).match(/^(\d{4})-(\d{2})/);
                        if (monthMatch) {
                            months.add(`${monthMatch[1]}-${monthMatch[2]}`);
                            years.add(monthMatch[1]);
                        }
                    }
                });
            });
            
            // Add current year so it's always available
            years.add(new Date().getFullYear().toString());
            
            // Generate all 12 months for all available years
            years.forEach(year => {
                for (let i = 1; i <= 12; i++) {
                    months.add(`${year}-${i.toString().padStart(2, '0')}`);
                }
            });

            setAvailableMonths(Array.from(months).sort().reverse());
            setAvailableYears(Array.from(years).sort().reverse());
            
            setLoading(false);
        };
        load();
    }, []);



    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
            ? allBookings 
            : allBookings.filter(b => {
                const eventDates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                if (b.extraDates) {
                    b.extraDates.forEach(ed => { if (ed.date) eventDates.push(ed.date); });
                }
                // Assign to the first valid event date to prevent double counting across months
                // and to strictly align with event dates (not booking dates)
                if (eventDates.length > 0) {
                    return isDateInFilter(eventDates[0], selectedMonth);
                }
                return false; // If no event dates, it doesn't belong to any specific month's accounts
            });
    }, [allBookings, selectedMonth]);

    const filteredAssignments = useMemo(() => {
        return selectedMonth === 'all'
            ? allAssignments
            : allAssignments.filter(a => {
                const dates = [a.eventDate].filter(Boolean);
                if (a.eventSchedule && a.eventSchedule.length > 0) {
                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                return dates.length > 0 ? dates.some(d => isDateInFilter(d, selectedMonth)) : false;
            });
    }, [allAssignments, selectedMonth]);

    useEffect(() => {
        if (loading) return;

        // Overall Stats
        const totalCollected = filteredBookings.reduce((sum, b) => sum + (b.totalPrice - b.dueAmount), 0);
        const totalBookingValue = filteredBookings.reduce((sum, b) => sum + b.totalPrice, 0);
        const totalDue = filteredBookings.reduce((sum, b) => sum + b.dueAmount, 0);
        const totalExpense = filteredAssignments.reduce((sum, a) => sum + (a.paymentAmount || 0), 0);
        
        setStats({
            income: totalBookingValue,
            collected: totalCollected,
            expense: totalExpense,
            profit: totalBookingValue - totalExpense,
            due: totalDue
        });

        // Client Stats
        const cStats: any = {};
        filteredBookings.forEach(b => {
            let key = b.clientId;
            const user = allUsers.find(u => u.id === b.clientId);
            if (!key || key === 'anonymous' || (user && user.role === 'admin')) {
                key = b.clientPhone || b.clientName || `guest_${b.id}`;
            }
            if (!cStats[key]) {
                cStats[key] = {
                    id: key,
                    name: b.clientName || (user ? user.name : 'Guest Client'),
                    phone: b.clientPhone || (user ? user.phone : ''),
                    totalContract: 0,
                    paid: 0,
                    due: 0,
                    bookingsCount: 0
                };
            }
            cStats[key].totalContract += b.totalPrice;
            cStats[key].paid += (b.totalPrice - b.dueAmount);
            cStats[key].due += b.dueAmount;
            
            let eventCount = 1;
            const dates = [b.weddingDate, b.holudDate, b.receptionDate, b.otherEventDate].filter(Boolean);
            if (b.extraDates) {
                b.extraDates.forEach(ed => { if (ed.date) dates.push(ed.date); });
            }
            if (selectedMonth !== 'all') {
                const monthDates = dates.filter(date => date && date.startsWith(selectedMonth));
                eventCount = monthDates.length > 0 ? monthDates.length : 1;
            } else {
                eventCount = dates.length > 0 ? dates.length : 1;
            }
            cStats[key].bookingsCount += eventCount;
        });
        setClientStats(Object.values(cStats).sort((a: any, b: any) => b.due - a.due));

        // Worker Stats
        const wStats: any = {};
        filteredAssignments.forEach(a => {
            if (!wStats[a.workerId]) {
                const worker = allUsers.find(u => u.id === a.workerId);
                wStats[a.workerId] = {
                    id: a.workerId,
                    name: worker ? worker.name : 'Unknown Worker',
                    role: worker ? worker.role : '',
                    phone: worker ? worker.phone : '',
                    totalContract: 0,
                    paid: 0,
                    due: 0,
                    assignmentsCount: 0
                };
            }
            wStats[a.workerId].totalContract += a.paymentAmount;
            wStats[a.workerId].paid += (a.paidAmount || 0);
            wStats[a.workerId].due += (a.paymentAmount - (a.paidAmount || 0));
            
            let eventCount = 1;
            const dates = [a.eventDate].filter(Boolean);
            if (a.eventSchedule && a.eventSchedule.length > 0) {
                a.eventSchedule.forEach(s => {
                    if (s.date) dates.push(s.date);
                });
            }
            if (selectedMonth !== 'all') {
                const monthDates = dates.filter(date => date && date.startsWith(selectedMonth));
                eventCount = monthDates.length > 0 ? monthDates.length : 1;
            } else {
                eventCount = dates.length > 0 ? dates.length : 1;
            }
            wStats[a.workerId].assignmentsCount += eventCount;
        });
        setWorkerStats(Object.values(wStats).sort((a: any, b: any) => b.due - a.due));

    }, [filteredBookings, filteredAssignments, allUsers, loading, selectedMonth]);

    if (loading) return <div>Loading Accounts...</div>;

    // --- Detail Views ---

    if (selectedClient) {
        const clientBookings = filteredBookings.filter(b => {
            let key = b.clientId;
            const user = allUsers.find(u => u.id === b.clientId);
            if (!key || key === 'anonymous' || (user && user.role === 'admin')) {
                key = b.clientPhone || b.clientName || `guest_${b.id}`;
            }
            return key === selectedClient.id;
        });
        return (
            <div className="space-y-6 animate-[fadeIn_0.3s]">
                <button onClick={() => setSelectedClient(null)} className="flex items-center gap-2 text-gray-600 hover:text-black font-bold mb-4">
                    <ChevronLeft size={20}/> Back to Accounts
                </button>
                
                <div className="bg-white p-6 rounded-lg shadow border-l-4 border-blue-500">
                    <h2 className="text-2xl font-bold flex items-center gap-2"><UserIcon size={24}/> {selectedClient.name}</h2>
                    <div className="flex items-center gap-3 mt-1">
                        <p className="text-gray-500">{selectedClient.phone}</p>
                        {selectedClient.phone && (
                            <a
                                href={generateWhatsAppUrl(selectedClient.phone, `প্রিয় ${selectedClient.name}, চিত্রবর্ণ থেকে আপনার সাথে যোগাযোগ করা হচ্ছে...`)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 shadow-sm transition"
                                title="WhatsApp এ মেসেজ দিন"
                            >
                                <MessageSquare size={12} /> WhatsApp
                            </a>
                        )}
                    </div>
                    <div className="grid grid-cols-3 gap-4 mt-4 bg-gray-50 p-4 rounded">
                        <div>
                            <p className="text-xs font-bold text-gray-500 uppercase">Total Contract</p>
                            <p className="text-xl font-bold">৳{selectedClient.totalContract.toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-green-600 uppercase">Total Paid</p>
                            <p className="text-xl font-bold text-green-700">৳{selectedClient.paid.toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-red-600 uppercase">Total Due</p>
                            <p className="text-xl font-bold text-red-700">৳{selectedClient.due.toLocaleString()}</p>
                        </div>
                    </div>
                </div>

                <h3 className="font-bold text-lg mt-6">Booking History</h3>
                <div className="bg-white rounded shadow overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-gray-100 text-xs uppercase font-bold text-gray-600">
                            <tr>
                                <th className="p-4">Date</th>
                                <th className="p-4">Event</th>
                                <th className="p-4">Couple</th>
                                <th className="p-4 text-right">Total</th>
                                <th className="p-4 text-right">Paid</th>
                                <th className="p-4 text-right">Due</th>
                                <th className="p-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {clientBookings.map(b => (
                                <tr key={b.id} className="hover:bg-gray-50">
                                    <td className="p-4 text-sm">{getBookingEventDateDisplay(b)}</td>
                                    <td className="p-4 font-medium">{b.eventLocation}</td>
                                    <td className="p-4 text-sm text-gray-600">
                                        {(b.brideName || b.groomName) ? (
                                            <div className="flex items-center gap-1">
                                                <Heart size={12} className="text-pink-500"/>
                                                <span>{b.brideName} & {b.groomName}</span>
                                            </div>
                                        ) : <span className="text-gray-400">-</span>}
                                    </td>
                                    <td className="p-4 text-right font-bold">৳{b.totalPrice.toLocaleString()}</td>
                                    <td className="p-4 text-right text-green-600">৳{(b.totalPrice - b.dueAmount).toLocaleString()}</td>
                                    <td className="p-4 text-right text-red-600 font-bold">৳{b.dueAmount.toLocaleString()}</td>
                                    <td className="p-4 text-center"><span className="bg-gray-100 px-2 py-1 rounded text-xs uppercase font-bold">{b.status}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    }

    if (selectedWorker) {
        const workerAssignments = filteredAssignments.filter(a => a.workerId === selectedWorker.id);
        return (
            <div className="space-y-6 animate-[fadeIn_0.3s]">
                {viewAssignment && <AssignmentDetailsModal assignment={viewAssignment} onClose={() => setViewAssignment(null)} />}
                
                <button onClick={() => setSelectedWorker(null)} className="flex items-center gap-2 text-gray-600 hover:text-black font-bold mb-4">
                    <ChevronLeft size={20}/> Back to Accounts
                </button>
                
                <div className="bg-white p-6 rounded-lg shadow border-l-4 border-purple-500">
                    <h2 className="text-2xl font-bold flex items-center gap-2"><Briefcase size={24}/> {selectedWorker.name}</h2>
                    <div className="flex items-center gap-3 mt-1">
                        <p className="text-gray-500 uppercase text-xs font-bold bg-gray-100 inline-block px-2 py-1 rounded">{selectedWorker.role}</p>
                        {selectedWorker.phone && (
                            <a
                                href={generateWhatsAppUrl(selectedWorker.phone, `হ্যালো ${selectedWorker.name}, চিত্রবর্ণ অফিস থেকে মেসেজ করা হয়েছে...`)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded text-xs font-bold flex items-center gap-1 shadow-sm transition"
                                title="WhatsApp এ মেসেজ দিন"
                            >
                                <MessageSquare size={12} /> WhatsApp
                            </a>
                        )}
                    </div>
                    <div className="grid grid-cols-3 gap-4 mt-4 bg-gray-50 p-4 rounded">
                        <div>
                            <p className="text-xs font-bold text-gray-500 uppercase">Total Contract</p>
                            <p className="text-xl font-bold">৳{selectedWorker.totalContract.toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-green-600 uppercase">Total Paid</p>
                            <p className="text-xl font-bold text-green-700">৳{selectedWorker.paid.toLocaleString()}</p>
                        </div>
                        <div>
                            <p className="text-xs font-bold text-red-600 uppercase">Total Due</p>
                            <p className="text-xl font-bold text-red-700">৳{selectedWorker.due.toLocaleString()}</p>
                        </div>
                    </div>
                </div>

                <h3 className="font-bold text-lg mt-6">Assignment History</h3>
                <p className="text-xs text-gray-500 mb-2">Click on a row to view full details</p>
                <div className="bg-white rounded shadow overflow-hidden">
                    <table className="w-full text-left">
                        <thead className="bg-gray-100 text-xs uppercase font-bold text-gray-600">
                            <tr>
                                <th className="p-4">Event Info</th>
                                <th className="p-4">Couple</th>
                                <th className="p-4">Schedule</th>
                                <th className="p-4 text-right">Contract</th>
                                <th className="p-4 text-right">Paid</th>
                                <th className="p-4 text-right">Due</th>
                                <th className="p-4 text-center">Deadline</th>
                                <th className="p-4 text-center">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {workerAssignments.map(a => (
                                <tr key={a.id} onClick={() => setViewAssignment(a)} className="hover:bg-purple-50 cursor-pointer transition">
                                    <td className="p-4">
                                        <p className="font-bold text-gray-800">{a.eventTitle}</p>
                                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-1"><MapPin size={10}/> {a.eventLocation}</p>
                                    </td>
                                    <td className="p-4 text-sm text-gray-600">
                                        {(a.brideName || a.groomName) ? (
                                            <div className="flex items-center gap-1">
                                                <Heart size={12} className="text-pink-500"/>
                                                <span>{a.brideName} & {a.groomName}</span>
                                            </div>
                                        ) : <span className="text-gray-400">-</span>}
                                    </td>
                                    <td className="p-4 text-gray-500 text-sm">
                                        {a.eventSchedule && a.eventSchedule.some(s => s.date) ? (
                                            <div className="space-y-1">
                                                {a.eventSchedule.filter(s => s.date).map((s, i) => (
                                                    <div key={i} className="flex gap-2 text-xs">
                                                        <span className="font-bold text-gray-700">{s.subject || 'Event'}:</span>
                                                        <span>{s.date}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <>
                                                <p>{a.eventDate}</p>
                                                <p className="text-xs text-blue-600 font-bold">{a.eventTime}</p>
                                            </>
                                        )}
                                    </td>
                                    <td className="p-4 text-right font-bold">৳{a.paymentAmount.toLocaleString()}</td>
                                    <td className="p-4 text-right text-green-600">৳{(a.paidAmount || 0).toLocaleString()}</td>
                                    <td className="p-4 text-right text-red-600 font-bold">৳{(a.paymentAmount - (a.paidAmount || 0)).toLocaleString()}</td>
                                    <td className="p-4 text-center text-xs">
                                        {a.fileDeliveryDate ? (
                                            <div className="flex flex-col items-center">
                                                <span className="bg-red-50 text-red-700 px-2 py-1 rounded border border-red-100 mb-1">{a.fileDeliveryDate}</span>
                                                {a.deliveryTime && <span className="text-blue-600 font-bold">{a.deliveryTime}</span>}
                                                <span className={`mt-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold ${a.fileStatus === 'completed' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{a.fileStatus || 'pending'}</span>
                                            </div>
                                        ) : '-'}
                                    </td>
                                    <td className="p-4 text-center"><span className="bg-gray-100 px-2 py-1 rounded text-xs uppercase font-bold">{a.status}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <h2 className="text-2xl font-bold">Accounts Overview <span className="text-sm text-red-500 font-normal">({filteredBookings.length} bookings, {filteredAssignments.length} assignments in filter)</span></h2>
                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                    <select 
                        value={filterType} 
                        onChange={(e) => {
                            const val = e.target.value as any;
                            setFilterType(val);
                            setSelectedMonth('all');
                        }}
                        className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                    >
                        <option value="all">All Time</option>
                        <option value="month">Monthly</option>
                        <option value="year">Yearly</option>
                    </select>

                    {filterType === 'month' && (
                        <select 
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                            className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                        >
                            <option value="all">Select Month</option>
                            {availableMonths.map(m => (
                                <option key={m} value={m}>{new Date(Number(m.split('-')[0]), Number(m.split('-')[1]) - 1, 1).toLocaleString('en-default', { month: 'long', year: 'numeric' })}</option>
                            ))}
                        </select>
                    )}

                    {filterType === 'year' && (
                        <select 
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                            className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                        >
                            <option value="all">Select Year</option>
                            {availableYears.map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    )}
                </div>
            </div>
            
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                <div className="bg-green-100 p-6 rounded-lg text-center">
                    <h3 className="text-green-800 font-bold uppercase text-xs">Total Income</h3>
                    <p className="text-3xl font-bold text-green-900">৳{stats.income.toLocaleString()}</p>
                </div>
                <div className="bg-teal-100 p-6 rounded-lg text-center">
                    <h3 className="text-teal-800 font-bold uppercase text-xs">Total Collected</h3>
                    <p className="text-3xl font-bold text-teal-900">৳{stats.collected.toLocaleString()}</p>
                </div>
                <div className="bg-red-100 p-6 rounded-lg text-center">
                    <h3 className="text-red-800 font-bold uppercase text-xs">Total Expense</h3>
                    <p className="text-3xl font-bold text-red-900">৳{stats.expense.toLocaleString()}</p>
                </div>
                 <div className="bg-blue-100 p-6 rounded-lg text-center">
                    <h3 className="text-blue-800 font-bold uppercase text-xs">Net Profit</h3>
                    <p className="text-3xl font-bold text-blue-900">৳{stats.profit.toLocaleString()}</p>
                </div>
                 <div className="bg-yellow-100 p-6 rounded-lg text-center">
                    <h3 className="text-yellow-800 font-bold uppercase text-xs">Market Due</h3>
                    <p className="text-3xl font-bold text-yellow-900">৳{stats.due.toLocaleString()}</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-4 border-b">
                <button onClick={() => setTab('overview')} className={`pb-2 px-4 font-bold ${tab === 'overview' ? 'border-b-2 border-black text-black' : 'text-gray-500 hover:text-black'}`}>Overview</button>
                <button onClick={() => setTab('clients')} className={`pb-2 px-4 font-bold ${tab === 'clients' ? 'border-b-2 border-black text-black' : 'text-gray-500 hover:text-black'}`}>Client Accounts</button>
                <button onClick={() => setTab('workers')} className={`pb-2 px-4 font-bold ${tab === 'workers' ? 'border-b-2 border-black text-black' : 'text-gray-500 hover:text-black'}`}>Worker Accounts</button>
            </div>

            {/* Content */}
            {tab === 'clients' && (
                <div className="bg-white rounded shadow overflow-x-auto animate-[fadeIn_0.3s]">
                    <div className="p-4 border-b bg-gray-50 flex justify-between items-center">
                        <h3 className="font-bold text-lg">Client Ledger</h3>
                        <span className="text-xs text-gray-500">Click on a name to view details</span>
                    </div>
                    <table className="w-full text-left">
                        <thead className="bg-gray-100 text-xs uppercase font-bold text-gray-600">
                            <tr>
                                <th className="p-4">Client Name</th>
                                <th className="p-4 text-center">Events</th>
                                <th className="p-4 text-right">Total Contract</th>
                                <th className="p-4 text-right">Paid (Received)</th>
                                <th className="p-4 text-right">Due (Receivable)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {clientStats.map((c: any) => (
                                <tr key={c.id} onClick={() => setSelectedClient(c)} className="hover:bg-blue-50 cursor-pointer transition">
                                    <td className="p-4">
                                        <p className="font-bold text-blue-600 hover:underline">{c.name}</p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <p className="text-xs text-gray-500">{c.phone}</p>
                                            {c.phone && (
                                                <a
                                                    href={generateWhatsAppUrl(c.phone, `প্রিয় ${c.name}, চিত্রবর্ণ থেকে আপনার সাথে যোগাযোগ করা হচ্ছে...`)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm transition"
                                                    title="WhatsApp এ মেসেজ দিন"
                                                >
                                                    <MessageSquare size={10} /> WA
                                                </a>
                                            )}
                                        </div>
                                    </td>
                                    <td className="p-4 text-center">{c.bookingsCount}</td>
                                    <td className="p-4 text-right font-bold">৳{c.totalContract.toLocaleString()}</td>
                                    <td className="p-4 text-right text-green-600 font-medium">৳{c.paid.toLocaleString()}</td>
                                    <td className="p-4 text-right text-red-600 font-bold">৳{c.due.toLocaleString()}</td>
                                </tr>
                            ))}
                            {clientStats.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-gray-500">No client data available</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}

            {tab === 'workers' && (
                <div className="bg-white rounded shadow overflow-x-auto animate-[fadeIn_0.3s]">
                    <div className="p-4 border-b bg-gray-50 flex justify-between items-center">
                        <h3 className="font-bold text-lg">Worker Ledger</h3>
                        <span className="text-xs text-gray-500">Click on a name to view details</span>
                    </div>
                    <table className="w-full text-left">
                        <thead className="bg-gray-100 text-xs uppercase font-bold text-gray-600">
                            <tr>
                                <th className="p-4">Worker Name</th>
                                <th className="p-4 text-center">Assignments</th>
                                <th className="p-4 text-right">Total Contract</th>
                                <th className="p-4 text-right">Paid</th>
                                <th className="p-4 text-right">Due (Payable)</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {workerStats.map((w: any) => (
                                <tr key={w.id} onClick={() => setSelectedWorker(w)} className="hover:bg-purple-50 cursor-pointer transition">
                                    <td className="p-4">
                                        <p className="font-bold text-purple-600 hover:underline">{w.name}</p>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <p className="text-xs text-gray-500 uppercase bg-gray-100 px-2 py-0.5 rounded inline-block border border-gray-200">{w.role}</p>
                                            {w.phone && (
                                                <a
                                                    href={generateWhatsAppUrl(w.phone, `হ্যালো ${w.name}, চিত্রবর্ণ অফিস থেকে মেসেজ করা হয়েছে...`)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shadow-sm transition"
                                                    title="WhatsApp এ মেসেজ দিন"
                                                >
                                                    <MessageSquare size={10} /> WA
                                                </a>
                                            )}
                                        </div>
                                    </td>
                                    <td className="p-4 text-center">{w.assignmentsCount}</td>
                                    <td className="p-4 text-right font-bold">৳{w.totalContract.toLocaleString()}</td>
                                    <td className="p-4 text-right text-green-600 font-medium">৳{w.paid.toLocaleString()}</td>
                                    <td className="p-4 text-right text-red-600 font-bold">৳{w.due.toLocaleString()}</td>
                                </tr>
                            ))}
                             {workerStats.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-gray-500">No worker data available</td></tr>}
                        </tbody>
                    </table>
                </div>
            )}
            
            {tab === 'overview' && (
                <div className="bg-white p-10 rounded-lg shadow text-center border border-gray-200">
                    <Calculator size={48} className="mx-auto text-gray-300 mb-4"/>
                    <h3 className="text-xl font-bold text-gray-700">Detailed Financial Breakdown</h3>
                    <p className="text-gray-500 mb-6">Select a tab above to view detailed ledgers for Clients or Workers.</p>
                    <div className="flex justify-center gap-4">
                        <button onClick={() => setTab('clients')} className="bg-black text-white px-6 py-2 rounded font-bold hover:bg-gray-800">View Client Accounts</button>
                        <button onClick={() => setTab('workers')} className="bg-white text-black border border-black px-6 py-2 rounded font-bold hover:bg-gray-50">View Worker Accounts</button>
                    </div>
                </div>
            )}
        </div>
    );
};



const InvoiceCard = ({ booking: b }: { booking: BookingData }) => {
    const [downloading, setDownloading] = useState(false);
    const [downloadMsg, setDownloadMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    const totalPrice = Number(b.totalPrice) || 0;
    const advancePayment = Number(b.advancePayment) || 0;
    const paidAmount = Number(b.paidAmount) || 0;
    const dueAmount = Math.max(0, totalPrice - advancePayment - paidAmount);
    const invoiceCode = getInvoiceCode(b.id);
    const issueDate = formatInvoiceDate(b.submissionDate, b.bookingDate);

    const hasServiceRows =
        Boolean(Number(b.photographerCount) > 0) ||
        Boolean(Number(b.cinematographerCount) > 0) ||
        Boolean(b.droneDuration) ||
        Boolean(b.needsAlbum) ||
        Boolean(b.needsPendrive) ||
        Boolean(b.instantPhotoDelivery);

    const handleDownloadJpg = async () => {
        if (downloading) return;
        setDownloading(true);
        setDownloadMsg(null);
        try {
            const res = await downloadInvoiceJpg({ ...b, dueAmount });
            setDownloadMsg({ type: 'success', text: `Downloaded: ${res.fileName}` });
            setTimeout(() => setDownloadMsg(null), 4000);
        } catch (err: any) {
            console.error('Invoice JPG download failed:', err);
            setDownloadMsg({ type: 'error', text: err?.message || 'Failed to download invoice JPG.' });
        } finally {
            setDownloading(false);
        }
    };

    return (
        <div className="bg-white rounded-xl shadow-2xl border border-gray-100 print:shadow-none print:border-none print:rounded-none w-full flex flex-col font-sans overflow-hidden">
            {/* Invoice Header (Brand Colors) */}
            <div className="bg-gradient-to-r from-gray-900 to-gray-800 text-white p-6 sm:p-10 print:rounded-none border-t-4 border-yellow-400">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-6">
                    <div>
                        <h1 className="text-4xl font-black font-['Hind_Siliguri'] text-yellow-400 tracking-tight">চিত্রবর্ণ</h1>
                        <p className="text-gray-300 text-sm font-medium tracking-widest uppercase mt-1">Chitroborno</p>
                        <p className="text-gray-400 text-xs mt-2 max-w-xs">Premium Candid Wedding Photography & Cinematic Videography.</p>
                    </div>
                    <div className="text-left sm:text-right">
                        <div className="inline-block bg-white/10 backdrop-blur-sm px-4 py-2 rounded-lg border border-white/10">
                            <h2 className="text-2xl font-bold text-white uppercase tracking-wider mb-1">Invoice</h2>
                            <p className="text-yellow-400 font-mono text-sm font-semibold">#{invoiceCode}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="p-6 sm:p-10 flex-1">
                {/* Meta Information Bar */}
                <div className="flex flex-wrap justify-between items-center bg-gray-50 p-4 rounded-lg border border-gray-200 mb-8 gap-4">
                    <div>
                        <p className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">Date of Issue</p>
                        <p className="font-semibold text-gray-800">{issueDate}</p>
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">Status</p>
                        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${b.status === 'confirmed' ? 'bg-green-100 text-green-700 border border-green-200' : b.status === 'completed' ? 'bg-blue-100 text-blue-700 border border-blue-200' : b.status === 'cancelled' ? 'bg-red-100 text-red-700 border border-red-200' : 'bg-yellow-100 text-yellow-700 border border-yellow-200'}`}>
                            {b.status || 'pending'}
                        </span>
                    </div>
                    {b.eventType && (
                        <div>
                            <p className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">Event Type</p>
                            <p className="font-semibold text-gray-800 capitalize">{b.eventType}</p>
                        </div>
                    )}
                    {b.packageName && (
                        <div>
                            <p className="text-xs text-gray-500 uppercase font-bold tracking-wider mb-1">Package Selected</p>
                            <p className="font-bold text-blue-700">{b.packageName}</p>
                        </div>
                    )}
                </div>

                {/* Billing & Event Info */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
                    {/* Billed To */}
                    <div className="relative">
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-yellow-400 rounded-full"></div>
                        <div className="pl-4">
                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Billed To</h4>
                            <h3 className="text-xl font-bold text-gray-900 mb-1">{b.clientName || 'Valued Client'}</h3>
                            {b.clientPhone && <p className="text-gray-600 font-medium mb-1">{b.clientPhone}</p>}
                            {b.clientEmail && <p className="text-gray-500 text-sm mb-1">{b.clientEmail}</p>}
                            {b.address && <p className="text-gray-500 text-sm">{b.address}</p>}
                        </div>
                    </div>

                    {/* Event Details */}
                    <div className="relative">
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-full"></div>
                        <div className="pl-4">
                            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Event Details</h4>
                            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                                <div className="text-gray-500">Location:</div>
                                <div className="font-semibold text-gray-900 text-right">{b.eventLocation || '-'}</div>
                                <div className="text-gray-500">Main Event:</div>
                                <div className="font-semibold text-gray-900 text-right">{b.bookingDate || issueDate}</div>
                                {b.brideName && (
                                    <>
                                        <div className="text-gray-500">Bride:</div>
                                        <div className="font-semibold text-gray-900 text-right">{b.brideName}</div>
                                    </>
                                )}
                                {b.groomName && (
                                    <>
                                        <div className="text-gray-500">Groom:</div>
                                        <div className="font-semibold text-gray-900 text-right">{b.groomName}</div>
                                    </>
                                )}
                                {b.companyName && (
                                    <>
                                        <div className="text-gray-500">Company:</div>
                                        <div className="font-semibold text-gray-900 text-right">{b.companyName}</div>
                                    </>
                                )}
                                {b.personName && (
                                    <>
                                        <div className="text-gray-500">Person:</div>
                                        <div className="font-semibold text-gray-900 text-right">{b.personName}</div>
                                    </>
                                )}
                                {b.birthdayAge && (
                                    <>
                                        <div className="text-gray-500">Age:</div>
                                        <div className="font-semibold text-gray-900 text-right">{b.birthdayAge}</div>
                                    </>
                                )}
                                {b.shootType && (
                                    <>
                                        <div className="text-gray-500">Shoot Type:</div>
                                        <div className="font-semibold text-gray-900 text-right">{b.shootType}</div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Additional Event Dates */}
                {(b.holudDate || b.weddingDate || b.receptionDate || b.otherEventDate || (b.extraDates && b.extraDates.length > 0)) && (
                    <div className="mb-10">
                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 border-b border-gray-100 pb-2">Event Schedule</h4>
                        <div className="flex flex-wrap gap-3">
                            {b.holudDate && <div className="bg-orange-50 border border-orange-100 px-4 py-2 rounded-lg"><span className="text-xs text-orange-600 block uppercase font-bold">Holud</span><span className="font-semibold text-gray-800 text-sm">{b.holudDate}</span></div>}
                            {b.weddingDate && <div className="bg-red-50 border border-red-100 px-4 py-2 rounded-lg"><span className="text-xs text-red-600 block uppercase font-bold">Wedding</span><span className="font-semibold text-gray-800 text-sm">{b.weddingDate}</span></div>}
                            {b.receptionDate && <div className="bg-purple-50 border border-purple-100 px-4 py-2 rounded-lg"><span className="text-xs text-purple-600 block uppercase font-bold">Reception</span><span className="font-semibold text-gray-800 text-sm">{b.receptionDate}</span></div>}
                            {b.otherEventDate && <div className="bg-gray-50 border border-gray-200 px-4 py-2 rounded-lg"><span className="text-xs text-gray-600 block uppercase font-bold">Other Event</span><span className="font-semibold text-gray-800 text-sm">{b.otherEventDate}</span></div>}
                            {Array.isArray(b.extraDates) && b.extraDates.map((ed, i) => ed?.date ? (
                                <div key={i} className="bg-sky-50 border border-sky-100 px-4 py-2 rounded-lg">
                                    <span className="text-xs text-sky-600 block uppercase font-bold">{ed.title || 'Event'}</span>
                                    <span className="font-semibold text-gray-800 text-sm">{ed.date}</span>
                                </div>
                            ) : null)}
                        </div>
                    </div>
                )}

                {/* Services Table */}
                <div className="mb-10 rounded-xl overflow-hidden border border-gray-200">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-gray-900 text-white">
                            <tr>
                                <th className="p-4 font-bold text-sm uppercase tracking-wider w-2/3">Service Description</th>
                                <th className="p-4 font-bold text-sm uppercase tracking-wider text-right">Qty / Details</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 bg-white">
                            {Number(b.photographerCount) > 0 ? (
                                <tr className="hover:bg-gray-50 transition-colors">
                                    <td className="p-4 text-gray-800 font-medium">Senior Photographers</td>
                                    <td className="p-4 text-right font-bold text-gray-900">{b.photographerCount}</td>
                                </tr>
                            ) : null}
                            {Number(b.cinematographerCount) > 0 ? (
                                <tr className="hover:bg-gray-50 transition-colors">
                                    <td className="p-4 text-gray-800 font-medium">Cinematographers</td>
                                    <td className="p-4 text-right font-bold text-gray-900">{b.cinematographerCount}</td>
                                </tr>
                            ) : null}
                            {b.droneDuration ? (
                                <tr className="hover:bg-gray-50 transition-colors">
                                    <td className="p-4 text-gray-800 font-medium">Drone Coverage</td>
                                    <td className="p-4 text-right font-bold text-gray-900">{b.droneDuration}</td>
                                </tr>
                            ) : null}
                            {b.needsAlbum ? (
                                <tr className="bg-blue-50/50 hover:bg-blue-50 transition-colors">
                                    <td className="p-4 text-blue-900 font-bold flex items-center gap-2"><CheckCircle size={16} className="text-blue-500"/> Premium Printed Album</td>
                                    <td className="p-4 text-right font-bold text-blue-700">Included</td>
                                </tr>
                            ) : null}
                            {b.needsPendrive ? (
                                <tr className="bg-purple-50/50 hover:bg-purple-50 transition-colors">
                                    <td className="p-4 text-purple-900 font-bold flex items-center gap-2"><CheckCircle size={16} className="text-purple-500"/> Pendrive</td>
                                    <td className="p-4 text-right font-bold text-purple-700">Included</td>
                                </tr>
                            ) : null}
                            {b.instantPhotoDelivery ? (
                                <tr className="bg-emerald-50/50 hover:bg-emerald-50 transition-colors">
                                    <td className="p-4 text-emerald-900 font-bold flex items-center gap-2"><CheckCircle size={16} className="text-emerald-500"/> Instant Photo Delivery</td>
                                    <td className="p-4 text-right font-bold text-emerald-700">Included</td>
                                </tr>
                            ) : null}
                            {!hasServiceRows && (
                                <tr className="hover:bg-gray-50 transition-colors">
                                    <td className="p-4 text-gray-800 font-medium">
                                        {b.packageName ? `Package: ${b.packageName}` : 'Event Photography & Cinematography Coverage'}
                                    </td>
                                    <td className="p-4 text-right font-bold text-gray-900">Booked</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Financials */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-t border-gray-200 pt-8">
                    <div className="w-full md:flex-1 space-y-3 min-w-0">
                        {b.paymentMethodNumber && (
                            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Payment Method</h4>
                                <p className="font-semibold text-gray-800">{b.paymentMethodNumber}</p>
                            </div>
                        )}
                        {Array.isArray(b.paymentHistory) && b.paymentHistory.length > 0 && (
                            <div className="bg-blue-50/70 p-4 rounded-lg border border-blue-200">
                                <h4 className="text-xs font-bold text-blue-800 uppercase tracking-widest mb-2">Payment History / Paid Dates</h4>
                                <div className="space-y-1.5">
                                    {b.paymentHistory.filter((p) => Number(p?.amount) > 0).map((entry) => (
                                        <div key={entry.id} className="flex items-center justify-between gap-3 text-sm">
                                            <span className="text-blue-900 font-medium">
                                                {entry.date ? formatInvoiceDate(entry.date) : 'Date N/A'}
                                                {entry.note ? ` (${entry.note})` : ''}
                                            </span>
                                            <span className="font-bold text-blue-700 whitespace-nowrap shrink-0 tabular-nums">৳ {Number(entry.amount).toLocaleString()}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    
                    <div className="w-full md:w-[340px] lg:w-[370px] shrink-0 bg-gray-900 text-white rounded-xl p-6 shadow-lg">
                        <div className="space-y-3">
                            <div className="flex justify-between items-center gap-4 text-gray-300">
                                <span className="whitespace-nowrap">Total Amount</span>
                                <span className="font-semibold text-lg whitespace-nowrap shrink-0 tabular-nums">৳ {totalPrice.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center gap-4 text-green-400">
                                <span className="whitespace-nowrap">Advance Paid</span>
                                <span className="font-semibold text-lg whitespace-nowrap shrink-0 tabular-nums">- ৳ {advancePayment.toLocaleString()}</span>
                            </div>
                            {paidAmount > 0 && (
                                <div className="flex justify-between items-center gap-4 text-blue-400">
                                    <span className="whitespace-nowrap">Paid Amount</span>
                                    <span className="font-semibold text-lg whitespace-nowrap shrink-0 tabular-nums">- ৳ {paidAmount.toLocaleString()}</span>
                                </div>
                            )}
                            <div className="border-t border-gray-700 pt-4 mt-2 flex justify-between items-center gap-4">
                                <span className="font-bold uppercase tracking-wider text-sm whitespace-nowrap shrink-0">Due Amount</span>
                                {totalPrice > 0 && dueAmount <= 0 ? (
                                    <span className="text-xl font-black text-green-400 whitespace-nowrap shrink-0">PAID</span>
                                ) : (
                                    <span className="text-2xl sm:text-[26px] font-black text-yellow-400 whitespace-nowrap shrink-0 tabular-nums">৳ {dueAmount.toLocaleString()}</span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Footer */}
            <div className="bg-gray-100 p-6 text-center border-t border-gray-200 print:rounded-none">
                <p className="font-bold text-gray-800 mb-1">Thank you for choosing Chitroborno!</p>
                <p className="text-sm text-gray-500 mb-4">We look forward to capturing your beautiful moments.</p>
                <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-1 text-xs text-gray-500 font-medium uppercase tracking-widest">
                    <span>01779491166</span>
                    <span>•</span>
                    <span>fb.com/chitroborno</span>
                    <span>•</span>
                    <span>www.chitroborno.online</span>
                </div>
            </div>
            
            <div className="p-5 bg-white border-t border-gray-100 flex flex-col items-center gap-3 print:hidden">
                {downloadMsg && (
                    <div className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 ${downloadMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                        {downloadMsg.type === 'success' ? <CheckCircle size={14} /> : <AlertTriangle size={14} />}
                        <span>{downloadMsg.text}</span>
                    </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                        type="button"
                        onClick={handleDownloadJpg}
                        disabled={downloading}
                        className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white px-7 py-3 rounded-full shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all flex items-center gap-2 font-bold tracking-wide text-sm cursor-pointer disabled:opacity-60"
                    >
                        {downloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                        <span>{downloading ? 'Generating JPG...' : 'Download Invoice (JPG)'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => window.print()}
                        className="bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-300 px-5 py-3 rounded-full transition-all flex items-center gap-2 font-bold text-sm cursor-pointer"
                    >
                        <Printer size={16} />
                        <span>Print</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

const ClientDashboard = ({ user, currentView, onChangeView, onUpdateUser }: any) => {
    const [bookings, setBookings] = useState<BookingData[]>([]);
    const [otherEvents, setOtherEvents] = useState<BookingData[]>([]);
    const [openGalleryUrl, setOpenGalleryUrl] = useState<string | null>(null);
    const [galleryTitle, setGalleryTitle] = useState<string>('');
    const [eventPins, setEventPins] = useState<Record<string, string>>({});
    const [unlockedEvents, setUnlockedEvents] = useState<Record<string, boolean>>({});
    const [pinErrors, setPinErrors] = useState<Record<string, string>>({});
    const [galleryTab, setGalleryTab] = useState<'my-events' | 'other-events'>('my-events');
    const [selectedBooking, setSelectedBooking] = useState<BookingData | null>(null);
    
    // 1. Define common fetch function
    const fetchData = useCallback(async () => {
        if (!(currentView === 'my-bookings' || currentView === 'gallery' || currentView === 'invoice' || currentView === 'film')) return;

        // 1. Fetch Supabase Bookings
        const allSupabase = await StorageService.fetchBookings();
        setBookings(allSupabase.filter(b => b.clientId === user.id));
        
        // Other Events from Supabase:
        // Shows events marked as public where the admin has provided a gallery link.
        // We ensure we handle null/undefined isPublic values as TRUE by default.
        const publicSupabase = allSupabase.filter(b => {
             const hasGallery = (b.galleryLink && b.galleryLink.trim() !== '') || 
                               (b.videoGalleryLink && b.videoGalleryLink.trim() !== '');
             const isPublic = b.isPublic !== false; // If isPublic is undefined or true, it's public
             return isPublic && hasGallery;
        });

        // 2. Fetch Firestore Events (Admin manually posted ones)
        let firestoreEvents: BookingData[] = [];
        try {
            const q = query(collection(db, "events"), orderBy("createdAt", "desc"));
            const querySnapshot = await getDocs(q);
            firestoreEvents = querySnapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    clientId: 'admin',
                    clientName: data.title || 'Admin Event',
                    clientPhone: '',
                    address: '',
                    bookingDate: data.date || '',
                    groomName: '',
                    brideName: '',
                    eventLocation: data.title || '',
                    totalPrice: 0,
                    advancePayment: 0,
                    paymentMethodNumber: '',
                    dueAmount: 0,
                    status: 'completed',
                    submissionDate: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
                    galleryLink: data.galleryLink || data.link || data.googleDriveLink || data.driveLink || '',
                    eventPin: data.pin || '',
                    isPublic: true
                } as BookingData;
            });
        } catch (err) {
            console.error("Error fetching firestore events:", err);
        }

        // 3. Static Events from Website Content
        const staticEvents: BookingData[] = (websiteContent.findMyPhotos || []).map(e => ({
            id: `static-${e.id}`,
            clientId: 'static',
            clientName: e.title,
            clientPhone: '',
            address: '',
            bookingDate: e.date,
            groomName: '',
            brideName: '',
            eventLocation: e.title,
            totalPrice: 0,
            advancePayment: 0,
            paymentMethodNumber: '',
            dueAmount: 0,
            status: 'completed',
            submissionDate: new Date(e.date).toISOString(),
            galleryLink: '', 
            isPublic: true,
            packageName: e.type,
            eventPin: ''
        } as BookingData));

        // 4. Merge and Final Filter
        const merged = [...publicSupabase, ...firestoreEvents, ...staticEvents];
        
        // 5. Unique and filter strictly for events with a gallery link
        const uniqueMerged = merged.reduce((acc, curr) => {
            const exists = acc.find(item => item.id === curr.id);
            if (!exists) {
                // Show if it has at least one gallery link
                const hasLink = (curr.galleryLink && curr.galleryLink.trim() !== '') || 
                               (curr.videoGalleryLink && curr.videoGalleryLink.trim() !== '');
                
                if (hasLink) {
                    acc.push(curr);
                }
            }
            return acc;
        }, [] as BookingData[]);

        uniqueMerged.sort((a, b) => {
            const dateA = new Date(a.bookingDate || 0).getTime();
            const dateB = new Date(b.bookingDate || 0).getTime();
            return dateB - dateA;
        });

        setOtherEvents(uniqueMerged);
    }, [currentView, user.id]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        // Request notification permission
        if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
            Notification.requestPermission();
        }

        // Setup real-time listener for ALL updates to bookings table
        // This handles "auto add" of new events for all users
        const channel = supabase
            .channel('public:bookings_all')
            .on(
                'postgres_changes',
                {
                    event: '*', // Listen for ALL events (INSERT, UPDATE, DELETE)
                    schema: 'public',
                    table: 'bookings'
                },
                (payload) => {
                    const newBooking = payload.new as any;
                    const oldBooking = payload.old as any;
                    
                    // Specific logic for notifications (only for OWN bookings)
                    if (newBooking && newBooking.client_id === user.id) {
                        // Check if status changed
                        if (oldBooking && newBooking.status !== oldBooking.status) {
                            if ('Notification' in window && Notification.permission === 'granted') {
                                new Notification('Booking Update', {
                                    body: `Your booking status is now: ${newBooking.status}`,
                                });
                            }
                        }
                        
                        // Check if gallery link was added
                        if (oldBooking && newBooking.gallery_link !== oldBooking.gallery_link && newBooking.gallery_link) {
                            if ('Notification' in window && Notification.permission === 'granted') {
                                new Notification('Photos Ready!', {
                                    body: `Your event photos are now available in the gallery.`,
                                });
                            }
                        }
                    }

                    // Refresh data for "Other Events" and personal "Bookings"
                    fetchData();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user.id, fetchData]);

    const handleUnlock = (eventId: string, correctPin: string) => {
        const inputPin = (eventPins[eventId] || '').trim().toUpperCase();
        const targetPin = (correctPin || '').trim().toUpperCase();
        
        if (inputPin === targetPin && targetPin !== '') {
            setUnlockedEvents(prev => ({ ...prev, [eventId]: true }));
            setPinErrors(prev => ({ ...prev, [eventId]: '' }));
        } else {
            setPinErrors(prev => ({ ...prev, [eventId]: 'ভুল পিন! আবার চেষ্টা করুন।' }));
            // Clear error after 3 seconds
            setTimeout(() => {
                setPinErrors(prev => ({ ...prev, [eventId]: '' }));
            }, 3000);
        }
    };

    const handleOpenGallery = (b: BookingData) => {
        const link = b.galleryLink || b.videoGalleryLink;
        if (link) {
            setOpenGalleryUrl(link);
            setGalleryTitle(b.clientName || 'Event Gallery');
        }
    };
    const [selectedPackage, setSelectedPackage] = useState<string | undefined>();

    if (currentView === 'packages') {
        return <PackagesView onBookPackage={(packageName) => {
            setSelectedPackage(packageName);
            onChangeView('book');
        }} />;
    }

    if (currentView === 'my-bookings') {
        return (
            <div className="space-y-4">
                <h2 className="text-2xl font-bold mb-4">My Bookings</h2>
                {bookings.length === 0 ? (
                    <div className="text-center py-10 bg-white rounded shadow">
                        <p className="text-gray-500 mb-4">You haven't made any bookings yet.</p>
                        <button onClick={() => onChangeView('book')} className="bg-black text-white px-6 py-2 rounded font-bold">Book Now</button>
                    </div>
                ) : (
                    <div className="grid gap-4">
                        {bookings.map(b => (
                            <div 
                              key={b.id} 
                              onClick={() => setSelectedBooking(b)}
                              className="bg-white p-6 rounded shadow border-l-4 border-yellow-400 cursor-pointer hover:bg-gray-50 transition group"
                            >
                                 <div className="flex justify-between items-start">
                                     <div>
                                         <h3 className="font-bold text-xl group-hover:text-yellow-600 transition">{b.eventLocation}</h3>
                                         <p className="text-gray-500 text-sm">{b.bookingDate}</p>
                                         {b.packageName && <p className="text-blue-600 text-sm font-semibold mt-1">{b.packageName}</p>}
                                     </div>
                                     <span className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-xs font-bold uppercase">{b.status}</span>
                                 </div>
                                 <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                                     <div>
                                         <p className="text-gray-500">Total Price</p>
                                         <p className="font-bold">৳{b.totalPrice.toLocaleString()}</p>
                                     </div>
                                     <div>
                                         <p className="text-gray-500">Due Amount</p>
                                         <p className="font-bold text-red-600">৳{b.dueAmount.toLocaleString()}</p>
                                     </div>
                                 </div>
                                 <div className="mt-4 pt-4 border-t border-gray-100 flex justify-end">
                                     <span className="text-xs font-bold text-gray-400 group-hover:text-black transition flex items-center gap-1">View Details <ChevronRight size={14}/></span>
                                 </div>
                            </div>
                        ))}
                    </div>
                )}
                {selectedBooking && (
                    <div className="fixed inset-0 bg-black/60 z-50 flex justify-center items-center p-3 sm:p-4 print:p-0 print:bg-white animate-[fadeIn_0.2s]">
                        <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full relative print:m-0 print:shadow-none print:w-full max-h-[92vh] flex flex-col overflow-hidden">
                            <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b bg-gray-50 print:hidden">
                                <span className="font-bold text-gray-800 text-sm flex items-center gap-2">
                                    <FileText size={16} className="text-indigo-600" />
                                    Invoice ({getInvoiceCode(selectedBooking.id)})
                                </span>
                                <button 
                                    onClick={() => setSelectedBooking(null)} 
                                    className="bg-gray-200 hover:bg-gray-300 rounded-full p-1.5 transition-colors cursor-pointer"
                                    aria-label="Close invoice"
                                >
                                    <X size={20}/>
                                </button>
                            </div>
                            <div className="overflow-y-auto flex-1">
                                <InvoiceCard booking={selectedBooking} />
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (currentView === 'invoice') {
        return (
            <div className="space-y-8 animate-[fadeIn_0.3s] pb-8">
                <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><FileText /> My Invoices</h2>
                {bookings.length === 0 ? (
                    <div className="text-center py-10 bg-white rounded shadow">
                        <p className="text-gray-500 mb-4">No invoices found.</p>
                    </div>
                ) : (
                    bookings.map(b => (
                        <div key={b.id} className="mb-8">
                            <InvoiceCard booking={b} />
                        </div>
                    ))
                )}
            </div>
        );
    }

    if (currentView === 'gallery') {
         return (
            <div className="space-y-4">
                <div className="flex border-b mb-6">
                    <button 
                        className={`px-4 py-2 font-bold ${galleryTab === 'my-events' ? 'border-b-2 border-black text-black' : 'text-gray-500 hover:text-black'}`}
                        onClick={() => setGalleryTab('my-events')}
                    >
                        My Events Photos
                    </button>
                    <button 
                        className={`px-4 py-2 font-bold ${galleryTab === 'other-events' ? 'border-b-2 border-black text-black' : 'text-gray-500 hover:text-black'}`}
                        onClick={() => setGalleryTab('other-events')}
                    >
                        Other Events Photos
                    </button>
                </div>

                {galleryTab === 'my-events' ? (
                    <>
                        <h2 className="text-2xl font-bold mb-4">My Gallery & Deliverables</h2>
                        {bookings.map(b => (
                            <div key={b.id} className="bg-white p-6 rounded shadow">
                                <h3 className="font-bold border-b pb-2 mb-4">{b.bookingDate} - {b.eventLocation}</h3>
                                
                                <div className="grid md:grid-cols-2 gap-6">
                                    <div className="bg-gray-50 p-4 rounded text-center">
                                        <h4 className="font-bold text-gray-700 mb-2 flex items-center justify-center gap-2"><ImageIcon size={18}/> Photography</h4>
                                        {b.galleryLink ? (
                                            <button 
                                                onClick={() => {
                                                    setGalleryTitle(`${b.eventLocation} - Photos`);
                                                    setOpenGalleryUrl(b.galleryLink || '');
                                                }} 
                                                className="inline-block bg-black text-white px-4 py-2 rounded text-sm font-bold hover:bg-gray-800"
                                            >
                                                View Photos
                                            </button>
                                        ) : (
                                            <p className="text-sm text-gray-500 italic">Photos not yet available.</p>
                                        )}
                                        {b.clientDeliveryDate && <p className="text-xs text-gray-400 mt-2">Est. Delivery: {b.clientDeliveryDate}</p>}
                                    </div>

                                    <div className="bg-gray-50 p-4 rounded text-center">
                                        <h4 className="font-bold text-gray-700 mb-2 flex items-center justify-center gap-2"><Video size={18}/> Cinematography</h4>
                                        {b.videoGalleryLink ? (
                                            <button 
                                                onClick={() => {
                                                    setGalleryTitle(`${b.eventLocation} - Videos`);
                                                    setOpenGalleryUrl(b.videoGalleryLink || '');
                                                }} 
                                                className="inline-block bg-red-600 text-white px-4 py-2 rounded text-sm font-bold hover:bg-red-700"
                                            >
                                                Watch Video
                                            </button>
                                        ) : (
                                            <p className="text-sm text-gray-500 italic">Video not yet available.</p>
                                        )}
                                        {b.videoDeliveryDate && <p className="text-xs text-gray-400 mt-2">Est. Delivery: {b.videoDeliveryDate}</p>}
                                    </div>
                                </div>
                            </div>
                        ))}
                         {bookings.length === 0 && <p className="text-gray-500">No active bookings found.</p>}
                    </>
                ) : (
                    <>
                        <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><FolderOpen /> Other Events Photos</h2>
                        <p className="text-gray-600 mb-6">Browse photos and videos from other public events.</p>
                        
                        {otherEvents.length === 0 ? (
                            <div className="text-center py-10 bg-white rounded shadow">
                                <p className="text-gray-500">No other public events available right now.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {otherEvents.map(b => {
                                    const isUnlocked = !b.eventPin || unlockedEvents[b.id];
                                    const displayName = (b.groomName && b.brideName) 
                                        ? `${b.groomName} & ${b.brideName}` 
                                        : (b.clientName || 'Wedding Event');
                                    
                                    return (
                                        <div key={b.id} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 flex flex-col hover:shadow-xl transition-all duration-300 group h-full">
                                            <div className="h-40 bg-gray-900 relative overflow-hidden">
                                                    <img 
                                                        src={b.coverPhotoUrl?.includes('drive.google.com') 
                                                            ? `https://lh3.googleusercontent.com/u/0/d/${b.coverPhotoUrl.match(/\/file\/d\/(.+?)\//)?.[1] || b.coverPhotoUrl.match(/id=(.+?)(&|$)/)?.[1]}=w800-h800-iv1` 
                                                            : (b.coverPhotoUrl || `https://images.unsplash.com/photo-1519741497674-611481863552?w=800&q=80`)} 
                                                        alt="Event" 
                                                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 opacity-80"
                                                    />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent flex flex-col justify-end p-4">
                                                    <h3 className="text-white font-bold text-lg leading-tight drop-shadow-md">{displayName}</h3>
                                                    <p className="text-white/80 text-xs mt-1 flex items-center gap-1"><Calendar size={12}/> {b.bookingDate}</p>
                                                </div>
                                                {!isUnlocked && b.eventPin && (
                                                    <div className="absolute top-3 right-3 bg-white/10 backdrop-blur-md text-white p-1.5 rounded-full border border-white/20">
                                                        <Lock size={14}/>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="p-4 flex-grow flex flex-col">
                                                {!isUnlocked && b.eventPin ? (
                                                    <div className="mt-auto pt-3 border-t border-gray-50 space-y-3">
                                                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-md border border-amber-100 w-fit">
                                                            <Lock size={12}/> PIN PROTECTED
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <input 
                                                                type="text" 
                                                                placeholder="PIN"
                                                                className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 text-xs font-mono tracking-widest focus:border-yellow-500 focus:bg-white outline-none transition-all uppercase"
                                                                value={eventPins[b.id] || ''}
                                                                onChange={e => setEventPins(prev => ({...prev, [b.id]: e.target.value}))}
                                                                onKeyDown={e => e.key === 'Enter' && handleUnlock(b.id, b.eventPin || '')}
                                                            />
                                                            <button 
                                                                onClick={() => handleUnlock(b.id, b.eventPin || '')}
                                                                className="bg-yellow-500 text-white w-9 h-9 rounded-lg flex items-center justify-center hover:bg-yellow-600 transition-all active:scale-95"
                                                            >
                                                                <ArrowRight size={16}/>
                                                            </button>
                                                        </div>
                                                        {pinErrors[b.id] && <p className="text-[10px] text-red-500 font-bold text-center mt-1">{pinErrors[b.id]}</p>}
                                                    </div>
                                                ) : (
                                                    <div className="mt-auto pt-3 border-t border-gray-100 flex flex-col gap-2">
                                                        {b.eventPin && (
                                                            <div className="flex items-center gap-1 text-[10px] text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full border border-green-100 w-fit mb-1">
                                                                <CheckCircle size={10}/> UNLOCKED
                                                            </div>
                                                        )}
                                                        
                                                        {b.galleryLink && (
                                                            <button 
                                                                onClick={() => {
                                                                    setGalleryTitle(`${displayName} - Photos`);
                                                                    setOpenGalleryUrl(b.galleryLink || '');
                                                                }}
                                                                className="w-full flex items-center justify-center gap-2 bg-gray-900 hover:bg-black text-white py-2 rounded-lg text-xs font-bold transition-all"
                                                            >
                                                                <ImageIcon size={14} className="text-yellow-400"/> View Photos
                                                            </button>
                                                        )}
                                                        {b.videoGalleryLink && (
                                                            <button 
                                                                onClick={() => {
                                                                    setGalleryTitle(`${displayName} - Videos`);
                                                                    setOpenGalleryUrl(b.videoGalleryLink || '');
                                                                }}
                                                                className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white py-2 rounded-lg text-xs font-bold transition-all"
                                                            >
                                                                <Video size={14}/> Watch Videos
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
                 
                 {openGalleryUrl && createPortal(
                     <DriveGallery 
                         folderUrl={openGalleryUrl} 
                         title={galleryTitle}
                         onClose={() => setOpenGalleryUrl(null)} 
                     />,
                     document.body
                 )}
            </div>
         );
    }

    if (currentView === 'book') {
        return (
            <div className="bg-white rounded-xl shadow-xl overflow-hidden animate-[fadeIn_0.3s]">
                <BookingForm 
                    user={user} 
                    selectedPackage={selectedPackage} 
                    onSuccess={() => {
                        setSelectedPackage(undefined);
                        onChangeView('my-bookings');
                    }} 
                />
            </div>
        );
    }

    if (currentView === 'settings') {
        return <ProfileSettings user={user} onUpdateUser={onUpdateUser} />;
    }

    return null;
};

const WorkerAssignmentsManager = ({ worker, onBack }: { worker: User; onBack: () => void }) => {
    const [assignments, setAssignments] = useState<WorkerAssignment[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [viewAssignment, setViewAssignment] = useState<WorkerAssignment | null>(null);
    
    // Stats
    const totalContract = assignments.reduce((sum, a) => sum + (a.paymentAmount || 0), 0);
    const totalPaid = assignments.reduce((sum, a) => sum + (a.paidAmount || 0), 0);
    const totalDue = totalContract - totalPaid;
    
    // New Assignment Form State
    const [newAssign, setNewAssign] = useState<Partial<WorkerAssignment>>({
        eventTitle: '',
        eventDate: '',
        eventTime: '',
        eventSchedule: Array(6).fill({ date: '', subject: '' }),
        eventLocation: '',
        brideName: '',
        groomName: '',
        paymentAmount: 0,
        paidAmount: 0,
        fileDeliveryDate: '',
        deliveryTime: '',
        fileStatus: 'pending',
        status: 'assigned'
    });

    const loadAssignments = async () => {
        setLoading(true);
        try {
            const all = await StorageService.fetchAssignments();
            setAssignments(all.filter(a => a.workerId === worker.id));
        } catch (error) {
            console.error("Error loading assignments in WorkerAssignmentsManager:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadAssignments(); }, [worker.id]);

    const handleSave = async () => {
        if (!newAssign.eventTitle || !newAssign.paymentAmount) return alert("Fill required fields (Event Title, Payment)");
        try {
            const payload = {
                id: newAssign.id || '',
                workerId: worker.id,
                eventTitle: newAssign.eventTitle!,
                eventDate: newAssign.eventDate || new Date().toISOString().split('T')[0],
                eventTime: newAssign.eventTime || '',
                eventSchedule: newAssign.eventSchedule,
                eventLocation: newAssign.eventLocation || '',
                brideName: newAssign.brideName,
                groomName: newAssign.groomName,
                paymentAmount: Number(newAssign.paymentAmount),
                paidAmount: Number(newAssign.paidAmount || 0),
                fileDeliveryDate: newAssign.fileDeliveryDate || '',
                deliveryTime: newAssign.deliveryTime || '',
                fileStatus: newAssign.fileStatus || 'pending',
                status: 'assigned'
            } as WorkerAssignment;

            if (newAssign.id) {
                await StorageService.updateAssignment(payload);
            } else {
                await StorageService.saveAssignment(payload);
            }

            setShowForm(false);
            setNewAssign({ 
                eventTitle: '', eventDate: '', eventTime: '', eventSchedule: Array(6).fill({ date: '', subject: '' }), eventLocation: '', 
                brideName: '', groomName: '', paymentAmount: 0, paidAmount: 0, fileDeliveryDate: '', deliveryTime: '', fileStatus: 'pending' 
            });
            loadAssignments();
        } catch (e) { console.error(e); alert("Failed to save. Check database schema."); }
    };

    const handleEdit = (assignment: WorkerAssignment) => {
        setNewAssign({
            ...assignment,
            eventSchedule: assignment.eventSchedule || Array(6).fill({ date: '', subject: '' })
        });
        setShowForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const [processingId, setProcessingId] = useState<string | null>(null);

    const handleClearDue = async (assignment: WorkerAssignment) => {
    // Removed confirm for iframe compatibility
        setProcessingId(assignment.id);
        try {
            await StorageService.updateAssignment({
                ...assignment,
                paidAmount: assignment.paymentAmount
            });
            await loadAssignments();
        } catch (e: any) { 
            console.error(e);
            alert(`Failed to update payment. Error: ${e.message || 'Unknown error'}. Please run the Database Fix.`); 
        } finally {
            setProcessingId(null);
        }
    };

    const handleDelete = async (id: string) => {
        console.log("Attempting to delete assignment with ID:", id);
    // Removed confirm for iframe compatibility
        setProcessingId(id);
        try {
            const success = await StorageService.deleteAssignment(id);
            console.log("Delete result:", success);
            await loadAssignments();
        } catch (e: any) {
            console.error("Delete operation failed:", e);
            alert(`Failed to delete. Error: ${e.message || 'Unknown error'}. 
            
If this assignment was created before the database fix, its ID might be invalid. Try refreshing the page.`);
        } finally {
            setProcessingId(null);
        }
    };

    return (
        <div className="bg-white rounded-lg shadow-lg p-6 min-h-[50vh] animate-[fadeIn_0.3s] text-gray-900">
            {viewAssignment && (
                <AssignmentDetailsModal 
                    assignment={viewAssignment} 
                    onClose={() => setViewAssignment(null)} 
                />
            )}
            {/* Header with Profile Info */}
            <div className="border-b pb-4 mb-6">
                <button onClick={onBack} className="text-gray-500 hover:text-black flex items-center gap-1 mb-3 text-sm font-bold"><ChevronLeft size={16}/> Back to Workers List</button>
                
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <h2 className="text-3xl font-bold flex items-center gap-3 text-gray-900">
                             <div className="bg-yellow-100 p-2 rounded-full"><UserIcon className="text-yellow-600" size={32}/></div>
                             {worker.name}
                        </h2>
                        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-gray-600">
                             <span className="flex items-center gap-2 bg-gray-100 px-3 py-1 rounded-full font-bold uppercase text-xs tracking-wider border border-gray-200">{worker.role}</span>
                             <span className="flex items-center gap-2"><Phone size={16} className="text-gray-400"/> {worker.phone || 'No WhatsApp'}</span>
                             <span className="flex items-center gap-2"><Mail size={16} className="text-gray-400"/> {worker.email || 'No Email'}</span>
                             <span className="flex items-center gap-2"><Calendar size={16} className="text-gray-400"/> Joined: {worker.joinedDate ? new Date(worker.joinedDate).toLocaleDateString() : 'N/A'}</span>
                        </div>
                    </div>
                    <button onClick={() => setShowForm(!showForm)} className="bg-black text-white px-5 py-2.5 rounded-lg font-bold flex items-center gap-2 hover:bg-gray-800 transition shadow-md">
                        {showForm ? <X size={18}/> : <Plus size={18}/>} {showForm ? 'Cancel' : 'New Assignment'}
                    </button>
                </div>
            </div>

            {/* Financial Stats Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex flex-col items-center justify-center text-center shadow-sm">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-widest">Total Contract Value</p>
                    <p className="text-3xl font-bold text-gray-800 mt-2">৳ {totalContract.toLocaleString()}</p>
                </div>
                 <div className="bg-green-50 p-4 rounded-lg border border-green-100 flex flex-col items-center justify-center text-center shadow-sm">
                    <p className="text-xs font-bold text-green-600 uppercase tracking-widest">Total Paid</p>
                    <p className="text-3xl font-bold text-gray-800 mt-2">৳ {totalPaid.toLocaleString()}</p>
                </div>
                 <div className="bg-red-50 p-4 rounded-lg border border-red-100 flex flex-col items-center justify-center text-center shadow-sm">
                    <p className="text-xs font-bold text-red-600 uppercase tracking-widest">Total Due</p>
                    <p className="text-3xl font-bold text-red-700 mt-2">৳ {totalDue.toLocaleString()}</p>
                </div>
            </div>

            {showForm && createPortal(
                <div className="fixed inset-0 bg-black bg-opacity-75 z-[9999] flex items-center justify-center p-4 animate-[fadeIn_0.2s]">
                    <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b flex justify-between items-center sticky top-0 bg-white z-10">
                            <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2"><Plus size={24}/> {newAssign.id ? 'Update Task' : 'Create New Task / Assignment'}</h3>
                            <button onClick={() => setShowForm(false)} className="p-2 hover:bg-gray-100 rounded-full transition"><X size={24}/></button>
                        </div>
                        <div className="p-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 mb-1">Event Title</label>
                                    <input placeholder="e.g. Wedding @ Raowa" className="w-full p-2 border border-gray-300 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={newAssign.eventTitle || ''} onChange={e => setNewAssign({...newAssign, eventTitle: e.target.value})} />
                                </div>
                                <div className="col-span-1 md:col-span-2 bg-gray-100 p-3 rounded">
                                     <label className="block text-xs font-bold text-gray-600 mb-2">Event Schedule (Date & Subject)</label>
                                     <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                         {newAssign.eventSchedule?.map((slot, idx) => (
                                             <div key={idx} className="flex gap-2">
                                                 <input 
                                                     type="date" 
                                                     className="w-1/3 p-2 border border-gray-300 rounded text-xs focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" 
                                                     value={slot.date || ''} 
                                                     onChange={e => {
                                                         const newSched = [...(newAssign.eventSchedule || [])];
                                                         newSched[idx] = { ...newSched[idx], date: e.target.value };
                                                         setNewAssign({ ...newAssign, eventSchedule: newSched });
                                                     }} 
                                                 />
                                                 <input 
                                                     placeholder={`Event ${idx + 1} Subject (e.g. Holud)`} 
                                                     className="w-2/3 p-2 border border-gray-300 rounded text-xs focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" 
                                                     value={slot.subject || ''} 
                                                     onChange={e => {
                                                         const newSched = [...(newAssign.eventSchedule || [])];
                                                         newSched[idx] = { ...newSched[idx], subject: e.target.value };
                                                         setNewAssign({ ...newAssign, eventSchedule: newSched });
                                                     }} 
                                                 />
                                             </div>
                                         ))}
                                     </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-600 mb-1">Venue / Location</label>
                                    <input placeholder="Location" className="w-full p-2 border border-gray-300 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={newAssign.eventLocation || ''} onChange={e => setNewAssign({...newAssign, eventLocation: e.target.value})} />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                     <div>
                                         <label className="block text-xs font-bold text-gray-600 mb-1">Bride Name</label>
                                         <input placeholder="Bride Name" className="w-full p-2 border border-gray-300 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={newAssign.brideName || ''} onChange={e => setNewAssign({...newAssign, brideName: e.target.value})} />
                                     </div>
                                     <div>
                                         <label className="block text-xs font-bold text-gray-600 mb-1">Groom Name</label>
                                         <input placeholder="Groom Name" className="w-full p-2 border border-gray-300 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={newAssign.groomName || ''} onChange={e => setNewAssign({...newAssign, groomName: e.target.value})} />
                                     </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                     <div>
                                         <label className="block text-xs font-bold text-gray-600 mb-1">Contract ৳</label>
                                         <input type="number" className="w-full p-2 border border-gray-300 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={newAssign.paymentAmount || ''} onChange={e => setNewAssign({...newAssign, paymentAmount: Number(e.target.value)})} />
                                     </div>
                                     <div>
                                         <label className="block text-xs font-bold text-gray-600 mb-1">Paid ৳</label>
                                         <input type="number" className="w-full p-2 border border-gray-300 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={newAssign.paidAmount || ''} onChange={e => setNewAssign({...newAssign, paidAmount: Number(e.target.value)})} />
                                     </div>
                                     <div>
                                         <label className="block text-xs font-bold text-red-600 mb-1">File Deadline</label>
                                         <input type="date" className="w-full p-2 border border-red-200 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none bg-red-50" value={newAssign.fileDeliveryDate || ''} onChange={e => setNewAssign({...newAssign, fileDeliveryDate: e.target.value})} />
                                     </div>
                                     <div>
                                         <label className="block text-xs font-bold text-blue-600 mb-1">Delivery Time</label>
                                         <input type="time" className="w-full p-2 border border-blue-200 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none bg-blue-50" value={newAssign.deliveryTime || ''} onChange={e => setNewAssign({...newAssign, deliveryTime: e.target.value})} />
                                     </div>
                                </div>
                                <div>
                                     <label className="block text-xs font-bold text-purple-600 mb-1">File Delivery Status</label>
                                     <select className="w-full p-2 border border-purple-200 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none bg-purple-50" value={newAssign.fileStatus || 'pending'} onChange={e => setNewAssign({...newAssign, fileStatus: e.target.value as any})}>
                                         <option value="pending">Pending</option>
                                         <option value="completed">Completed</option>
                                     </select>
                                </div>
                            </div>
                            <div className="mt-6 flex gap-3">
                                <button onClick={handleSave} className="flex-1 bg-black text-white py-3 rounded-lg font-bold hover:bg-gray-800 transition shadow">{newAssign.id ? 'Update Task' : 'Save & Assign Task'}</button>
                                <button onClick={() => setShowForm(false)} className="flex-1 bg-gray-200 text-gray-800 py-3 rounded-lg font-bold hover:bg-gray-300 transition">Cancel</button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {loading ? <div className="text-center py-10">Loading assignments...</div> : (
                <div className="overflow-x-auto rounded-lg border border-gray-200">
                    <table className="w-full text-left bg-white">
                        <thead>
                            <tr className="bg-gray-50 text-gray-600 uppercase text-xs font-bold border-b">
                                <th className="p-4">Event Info</th>
                                <th className="p-4">Couple</th>
                                <th className="p-4">Date/Time</th>
                                <th className="p-4 text-right">Contract</th>
                                <th className="p-4 text-right">Paid</th>
                                <th className="p-4 text-right">Due</th>
                                <th className="p-4 text-center">Deadline</th>
                                <th className="p-4 text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {assignments.map(a => (
                                <tr key={a.id} className="hover:bg-gray-50 transition cursor-pointer group" onClick={() => setViewAssignment(a)}>
                                    <td className="p-4">
                                        <p className="font-bold text-gray-800 group-hover:text-blue-600 transition">{a.eventTitle}</p>
                                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-1"><MapPin size={10}/> {a.eventLocation}</p>
                                    </td>
                                    <td className="p-4 text-sm text-gray-600">
                                        {(a.brideName || a.groomName) ? (
                                            <div className="flex items-center gap-1">
                                                <Heart size={12} className="text-pink-500"/>
                                                <span>{a.brideName} & {a.groomName}</span>
                                            </div>
                                        ) : <span className="text-gray-400">-</span>}
                                    </td>
                                    <td className="p-4 text-gray-500 text-sm">
                                        {a.eventSchedule && a.eventSchedule.some(s => s.date) ? (
                                            <div className="space-y-1">
                                                {a.eventSchedule.filter(s => s.date).map((s, i) => (
                                                    <div key={i} className="flex gap-2 text-xs">
                                                        <span className="font-bold text-gray-700">{s.subject || 'Event'}:</span>
                                                        <span>{s.date}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <>
                                                <p>{a.eventDate}</p>
                                                <p className="text-xs text-blue-600 font-bold">{a.eventTime}</p>
                                            </>
                                        )}
                                    </td>
                                    <td className="p-4 text-right font-bold text-gray-800">৳{a.paymentAmount}</td>
                                    <td className="p-4 text-right text-green-600 font-medium">৳{a.paidAmount}</td>
                                    <td className="p-4 text-right text-red-600 font-bold">৳{Math.max(0, a.paymentAmount - a.paidAmount)}</td>
                                    <td className="p-4 text-center text-xs">
                                        {a.fileDeliveryDate ? (
                                            <div className="flex flex-col items-center">
                                                <span className="bg-red-50 text-red-700 px-2 py-1 rounded border border-red-100 mb-1">{a.fileDeliveryDate}</span>
                                                {a.deliveryTime && <span className="text-blue-600 font-bold">{a.deliveryTime}</span>}
                                                <span className={`mt-1 px-2 py-0.5 rounded text-[10px] uppercase font-bold ${a.fileStatus === 'completed' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{a.fileStatus || 'pending'}</span>
                                            </div>
                                        ) : '-'}
                                    </td>
                                    <td className="p-4 text-center">
                                        <div className="flex flex-col gap-2" onClick={(e) => e.stopPropagation()}>
                                            <button 
                                                onClick={() => handleEdit(a)} 
                                                disabled={processingId === a.id}
                                                className="bg-blue-50 text-blue-600 hover:bg-blue-100 p-2 rounded transition text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                                            >
                                                <Edit size={14}/> Edit
                                            </button>
                                            {a.paymentAmount - a.paidAmount > 0 && (
                                                <button 
                                                    onClick={() => handleClearDue(a)} 
                                                    disabled={processingId === a.id}
                                                    className="bg-green-50 text-green-600 hover:bg-green-100 p-2 rounded transition text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                                                >
                                                    {processingId === a.id ? <div className="animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-green-600"></div> : <CheckCircle size={14}/>} Clear Due
                                                </button>
                                            )}
                                            <button 
                                                onClick={() => handleDelete(a.id)} 
                                                disabled={processingId === a.id}
                                                className="bg-red-50 text-red-400 hover:text-red-600 hover:bg-red-100 p-2 rounded transition text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-50"
                                            >
                                                {processingId === a.id ? <div className="animate-spin rounded-full h-3 w-3 border-t-2 border-b-2 border-red-400"></div> : <Trash2 size={14}/>} Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {assignments.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="p-8 text-center text-gray-400">No active assignments for this worker.</td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
};

const WorkerAccounts = ({ user }: { user: User }) => {
    const [allAssignments, setAllAssignments] = useState<WorkerAssignment[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewAssignment, setViewAssignment] = useState<WorkerAssignment | null>(null);
    const [filterType, setFilterType] = useState<'all' | 'month' | 'year'>('all');
    const [selectedFilter, setSelectedFilter] = useState<string>('all');
    const [availableMonths, setAvailableMonths] = useState<string[]>([]);
    const [availableYears, setAvailableYears] = useState<string[]>([]);

    useEffect(() => {
        const load = async () => {
            const all = await StorageService.fetchAssignments();
            const workerAssignments = all.filter(a => a.workerId === user.id);
            setAllAssignments(workerAssignments);
            
            const months = new Set<string>();
            const years = new Set<string>();
            
            workerAssignments.forEach(a => {
                const dates = [a.eventDate].filter(Boolean);
                if (a.eventSchedule && a.eventSchedule.length > 0) {
                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                dates.forEach(date => {
                    if (date) {
                        const monthMatch = String(date).match(/^(\d{4})-(\d{2})/);
                        if (monthMatch) {
                            months.add(`${monthMatch[1]}-${monthMatch[2]}`);
                            years.add(monthMatch[1]);
                        }
                    }
                });
            });
            
            // Add current year so it's always available
            years.add(new Date().getFullYear().toString());
            
            // Generate all 12 months for all available years
            years.forEach(year => {
                for (let i = 1; i <= 12; i++) {
                    months.add(`${year}-${i.toString().padStart(2, '0')}`);
                }
            });

            setAvailableMonths(Array.from(months).sort().reverse());
            setAvailableYears(Array.from(years).sort().reverse());
            setLoading(false);
        };
        load();
    }, [user.id]);

    const filteredAssignments = useMemo(() => {
        if (selectedFilter === 'all') return allAssignments;
        return allAssignments.filter(a => {
            const dates = [a.eventDate].filter(Boolean);
            if (a.eventSchedule && a.eventSchedule.length > 0) {
                a.eventSchedule.forEach(s => {
                    if (s.date) dates.push(s.date);
                });
            }
            return dates.some(date => date && isDateInFilter(date, selectedFilter));
        });
    }, [allAssignments, selectedFilter]);

    const totalContract = filteredAssignments.reduce((sum, a) => sum + (a.paymentAmount || 0), 0);
    const totalPaid = filteredAssignments.reduce((sum, a) => sum + (a.paidAmount || 0), 0);
    const totalDue = Math.max(0, totalContract - totalPaid);

    if (loading) return <div className="p-10 text-center">Loading accounts...</div>;

    return (
        <div className="space-y-6 animate-[fadeIn_0.3s]">
            {viewAssignment && <AssignmentDetailsModal assignment={viewAssignment} onClose={() => setViewAssignment(null)} />}
            
            <div className="bg-gray-900 text-white p-6 rounded-lg shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-2xl font-bold flex items-center gap-2"><Calculator size={24}/> Accounts & Payments</h2>
                    <p className="text-gray-400 text-sm mt-1">Financial summary and delivery status</p>
                </div>
                
                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                    <select 
                        value={filterType} 
                        onChange={(e) => {
                            const val = e.target.value as any;
                            setFilterType(val);
                            setSelectedFilter('all');
                        }}
                        className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                    >
                        <option value="all">All Time</option>
                        <option value="month">Monthly</option>
                        <option value="year">Yearly</option>
                    </select>

                    {filterType === 'month' && (
                        <select 
                            value={selectedFilter}
                            onChange={(e) => setSelectedFilter(e.target.value)}
                            className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                        >
                            <option value="all">Select Month</option>
                            {availableMonths.map(m => (
                                <option key={m} value={m}>{new Date(Number(m.split('-')[0]), Number(m.split('-')[1]) - 1, 1).toLocaleString('en-default', { month: 'long', year: 'numeric' })}</option>
                            ))}
                        </select>
                    )}

                    {filterType === 'year' && (
                        <select 
                            value={selectedFilter}
                            onChange={(e) => setSelectedFilter(e.target.value)}
                            className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                        >
                            <option value="all">Select Year</option>
                            {availableYears.map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    )}
                </div>
            </div>
            
            {/* Financial Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-blue-50 p-6 rounded-lg border border-blue-100 text-center shadow-sm">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-widest">Total Contract Value</p>
                    <p className="text-3xl font-bold text-gray-800 mt-2">৳ {totalContract.toLocaleString()}</p>
                </div>
                 <div className="bg-green-50 p-6 rounded-lg border border-green-100 text-center shadow-sm">
                    <p className="text-xs font-bold text-green-600 uppercase tracking-widest">Total Received</p>
                    <p className="text-3xl font-bold text-gray-800 mt-2">৳ {totalPaid.toLocaleString()}</p>
                </div>
                 <div className="bg-red-50 p-6 rounded-lg border border-red-100 text-center shadow-sm">
                    <p className="text-xs font-bold text-red-600 uppercase tracking-widest">Total Receivable (Due)</p>
                    <p className="text-3xl font-bold text-red-700 mt-2">৳ {totalDue.toLocaleString()}</p>
                </div>
            </div>

            {/* Ledger Table */}
            <div className="bg-white rounded-lg shadow border border-gray-200 overflow-hidden">
                <div className="p-4 border-b bg-gray-50 flex justify-between items-center">
                    <div>
                        <h3 className="font-bold text-lg text-gray-800">Financial Ledger</h3>
                        <p className="text-xs text-gray-500">History of all assignments and payments</p>
                    </div>
                    {selectedFilter !== 'all' && (
                        <span className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-xs font-bold">
                            Filter: {selectedFilter}
                        </span>
                    )}
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead className="bg-gray-100 text-xs uppercase font-bold text-gray-600">
                            <tr>
                                <th className="p-4">Event</th>
                                <th className="p-4">Date</th>
                                <th className="p-4 text-right">Contract</th>
                                <th className="p-4 text-right">Received</th>
                                <th className="p-4 text-right">Due</th>
                                <th className="p-4 text-center">Delivery Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {filteredAssignments.map(a => (
                                <tr key={a.id} onClick={() => setViewAssignment(a)} className="hover:bg-gray-50 cursor-pointer transition group">
                                    <td className="p-4">
                                        <p className="font-bold text-gray-800 group-hover:text-blue-600 transition">{a.eventTitle}</p>
                                        <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5"><MapPin size={10}/> {a.eventLocation}</p>
                                    </td>
                                    <td className="p-4 text-sm text-gray-600">{a.eventDate}</td>
                                    <td className="p-4 text-right font-bold text-gray-800">৳{a.paymentAmount.toLocaleString()}</td>
                                    <td className="p-4 text-right text-green-600 font-medium">৳{(a.paidAmount || 0).toLocaleString()}</td>
                                    <td className="p-4 text-right text-red-600 font-bold">৳{(a.paymentAmount - (a.paidAmount || 0)).toLocaleString()}</td>
                                    <td className="p-4 text-center">
                                        <span className={`px-2 py-1 rounded text-[10px] uppercase font-bold ${a.fileStatus === 'completed' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                            {a.fileStatus || 'pending'}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                            {filteredAssignments.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-gray-500">No assignment history found for this period.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const WorkerDashboard = ({ user, view, onCloseSettings, onUpdateUser }: any) => {
    const [allAssignments, setAllAssignments] = useState<WorkerAssignment[]>([]);
    const [selectedAssignment, setSelectedAssignment] = useState<WorkerAssignment | null>(null);
    const [filterType, setFilterType] = useState<'all' | 'month' | 'year'>('all');
    const [selectedFilter, setSelectedFilter] = useState<string>('all');
    const [availableMonths, setAvailableMonths] = useState<string[]>([]);
    const [availableYears, setAvailableYears] = useState<string[]>([]);
    
    useEffect(() => {
        const load = async () => {
            const all = await StorageService.fetchAssignments();
            const workerAssignments = all.filter(a => a.workerId === user.id);
            setAllAssignments(workerAssignments);

            const months = new Set<string>();
            const years = new Set<string>();
            
            workerAssignments.forEach(a => {
                const dates = [a.eventDate].filter(Boolean);
                if (a.eventSchedule && a.eventSchedule.length > 0) {
                    a.eventSchedule.forEach(s => {
                        if (s.date) dates.push(s.date);
                    });
                }
                dates.forEach(date => {
                    if (date) {
                        const monthMatch = String(date).match(/^(\d{4})-(\d{2})/);
                        if (monthMatch) {
                            months.add(`${monthMatch[1]}-${monthMatch[2]}`);
                            years.add(monthMatch[1]);
                        }
                    }
                });
            });
            
            // Add current year so it's always available
            years.add(new Date().getFullYear().toString());
            
            // Generate all 12 months for all available years
            years.forEach(year => {
                for (let i = 1; i <= 12; i++) {
                    months.add(`${year}-${i.toString().padStart(2, '0')}`);
                }
            });

            setAvailableMonths(Array.from(months).sort().reverse());
            setAvailableYears(Array.from(years).sort().reverse());
        };
        if (view === 'assignments' || view === 'accounts') load();
    }, [view, user.id]);

    const filteredAssignments = useMemo(() => {
        if (selectedFilter === 'all') return allAssignments;
        return allAssignments.filter(a => {
            const dates = [a.eventDate].filter(Boolean);
            if (a.eventSchedule && a.eventSchedule.length > 0) {
                a.eventSchedule.forEach(s => {
                    if (s.date) dates.push(s.date);
                });
            }
            return dates.some(date => date && isDateInFilter(date, selectedFilter));
        });
    }, [allAssignments, selectedFilter]);

    if (view === 'accounts') {
        return <WorkerAccounts user={user} />;
    }

    if (view === 'settings') {
        return <ProfileSettings user={user} onUpdateUser={onUpdateUser} onClose={onCloseSettings} />;
    }

    return (
        <div className="space-y-6">
            {selectedAssignment && (
                <AssignmentDetailsModal 
                    assignment={selectedAssignment} 
                    onClose={() => setSelectedAssignment(null)} 
                />
            )}
            <div className="bg-gray-900 text-white p-6 rounded-lg shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold mb-1">Hello, {user.name}</h1>
                    <p className="text-gray-400 uppercase text-sm font-bold">{user.role}</p>
                </div>

                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                    <select 
                        value={filterType} 
                        onChange={(e) => {
                            const val = e.target.value as any;
                            setFilterType(val);
                            setSelectedFilter('all');
                        }}
                        className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                    >
                        <option value="all">All Time</option>
                        <option value="month">Monthly</option>
                        <option value="year">Yearly</option>
                    </select>

                    {filterType === 'month' && (
                        <select 
                            value={selectedFilter}
                            onChange={(e) => setSelectedFilter(e.target.value)}
                            className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                        >
                            <option value="all">Select Month</option>
                            {availableMonths.map(m => (
                                <option key={m} value={m}>{new Date(Number(m.split('-')[0]), Number(m.split('-')[1]) - 1, 1).toLocaleString('en-default', { month: 'long', year: 'numeric' })}</option>
                            ))}
                        </select>
                    )}

                    {filterType === 'year' && (
                        <select 
                            value={selectedFilter}
                            onChange={(e) => setSelectedFilter(e.target.value)}
                            className="bg-gray-800 text-white border border-gray-700 rounded px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-yellow-500"
                        >
                            <option value="all">Select Year</option>
                            {availableYears.map(y => (
                                <option key={y} value={y}>{y}</option>
                            ))}
                        </select>
                    )}
                </div>
            </div>

            <h3 className="font-bold text-lg text-gray-800 border-b pb-2 flex justify-between items-center">
                <span>Assigned Events</span>
                {selectedFilter !== 'all' && (
                    <span className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-xs font-bold font-['Hind_Siliguri']">
                        ফিল্টার: {selectedFilter}
                    </span>
                )}
            </h3>
            
            {filteredAssignments.length === 0 ? <p className="text-gray-500 py-4">No assignments found for this period.</p> : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {filteredAssignments.map(a => (
                         <div 
                            key={a.id} 
                            onClick={() => setSelectedAssignment(a)}
                            className="bg-white p-5 rounded-lg shadow border border-gray-100 flex flex-col h-full hover:shadow-md transition cursor-pointer group"
                         >
                             <div className="flex justify-between items-start mb-3 border-b pb-2">
                                 <h4 className="font-bold text-lg text-gray-800 group-hover:text-blue-600 transition">{a.eventTitle}</h4>
                                 <span className="bg-blue-50 text-blue-700 px-2 py-1 rounded text-xs font-bold uppercase">{a.status}</span>
                             </div>
                             
                             <div className="space-y-3 text-sm text-gray-600 mb-4 flex-grow">
                                 <div className="space-y-2 mb-2">
                                     {a.eventSchedule && a.eventSchedule.some(s => s.date) ? (
                                         a.eventSchedule.filter(s => s.date).map((s, i) => (
                                             <div key={i} className="flex items-center gap-2 text-sm">
                                                 <Calendar size={14} className="text-gray-400"/> 
                                                 <span className="font-bold text-gray-700 w-20">{s.subject || 'Event'}:</span>
                                                 <span>{s.date}</span>
                                             </div>
                                         ))
                                     ) : (
                                        <div className="flex items-center gap-2">
                                            <Calendar size={16} className="text-gray-400"/> 
                                            <span className="font-semibold">{a.eventDate}</span>
                                            {a.eventTime && <span className="text-blue-600 text-xs font-bold bg-blue-50 px-1 rounded">{a.eventTime}</span>}
                                        </div>
                                     )}
                                 </div>
                                 <div className="flex items-center gap-2">
                                     <MapPin size={16} className="text-gray-400"/> 
                                     <span>{a.eventLocation}</span>
                                 </div>
                                 {(a.brideName || a.groomName) && (
                                     <div className="flex items-start gap-2 bg-pink-50 p-2 rounded border border-pink-100">
                                         <Heart size={16} className="text-pink-500 mt-0.5 shrink-0"/>
                                         <div>
                                            {a.brideName && <p><span className="text-xs text-pink-700 font-bold uppercase">Bride:</span> {a.brideName}</p>}
                                            {a.groomName && <p><span className="text-xs text-pink-700 font-bold uppercase">Groom:</span> {a.groomName}</p>}
                                         </div>
                                     </div>
                                 )}
                             </div>

                             <div className="mt-auto space-y-2">
                                 {a.fileDeliveryDate && (
                                     <div className="text-xs bg-red-50 text-red-700 p-2 rounded border border-red-100 font-bold text-center">
                                         Deadline: {a.fileDeliveryDate} {a.deliveryTime && `at ${a.deliveryTime}`}
                                     </div>
                                 )}
                                 <div className="bg-gray-50 p-3 rounded flex justify-between items-center text-sm">
                                     <span>Payment: <span className="font-bold text-gray-800">৳{a.paymentAmount}</span></span>
                                     {a.paymentAmount - a.paidAmount > 0 ? (
                                         <span className="text-red-600 font-bold bg-white px-2 py-1 rounded border border-red-100">Due: ৳{a.paymentAmount - a.paidAmount}</span>
                                     ) : (
                                         <span className="text-green-600 font-bold flex items-center gap-1"><CheckCircle size={14}/> Paid</span>
                                     )}
                                 </div>
                             </div>
                         </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const SchemaCheck = () => {
    const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading');
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        const check = async () => {
            try {
                // Try to select the new columns to see if they exist
                const { error } = await supabase.from('assignments').select('event_schedule, delivery_time, file_status').limit(1);
                if (error) {
                    throw error;
                }
                setStatus('ok');
            } catch (e: any) {
                console.error("Schema Check Failed:", e);
                setStatus('error');
                setErrorMsg(e.message || "Unknown schema error");
            }
        };
        check();
    }, []);

    if (status === 'loading') return <div className="text-xs text-gray-500">Checking database health...</div>;
    
    if (status === 'error') return (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 mb-4 rounded shadow-sm animate-pulse">
            <p className="font-bold flex items-center gap-2"><AlertTriangle size={18}/> Database Error Detected!</p>
            <p className="text-sm mt-1">The database is missing required columns or permissions.</p>
            <p className="text-xs mt-1 font-mono bg-red-50 p-1 rounded">{errorMsg}</p>
            <p className="text-sm mt-2 font-bold">Please click "Fix Database" above and run the SQL code.</p>
        </div>
    );

    return <div className="bg-green-50 border-l-4 border-green-500 text-green-700 p-2 mb-4 rounded text-xs flex items-center gap-2"><CheckCircle size={14}/> Database Schema is Healthy</div>;
};

const CalendarView = ({ bookings, onSelectBooking }: { bookings: BookingData[]; onSelectBooking: (b: BookingData) => void }) => {
    const [currentDate, setCurrentDate] = useState(new Date());
    
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    
    const monthNames = ["January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];
    
    const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
    
    const days = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
        days.push(<div key={`empty-${i}`} className="h-24 border border-gray-100 bg-gray-50"></div>);
    }
    
    for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        
        // Find all events for this specific date across all bookings
        const dayEvents: { clientName: string; eventType: string; id: string; booking: BookingData }[] = [];
        bookings.forEach(b => {
            if (b.holudDate === dateStr) dayEvents.push({ clientName: b.clientName, eventType: 'Holud', id: `${b.id}-holud`, booking: b });
            if (b.weddingDate === dateStr) dayEvents.push({ clientName: b.clientName, eventType: 'Wedding', id: `${b.id}-wedding`, booking: b });
            if (b.receptionDate === dateStr) dayEvents.push({ clientName: b.clientName, eventType: 'Reception', id: `${b.id}-reception`, booking: b });
            if (b.otherEventDate === dateStr) dayEvents.push({ clientName: b.clientName, eventType: 'Other', id: `${b.id}-other`, booking: b });
            if (b.extraDates && b.extraDates.length > 0) {
                b.extraDates.forEach((ed, idx) => {
                    if (ed.date === dateStr) dayEvents.push({ clientName: b.clientName, eventType: ed.title || 'Other', id: `${b.id}-extra-${idx}`, booking: b });
                });
            }
        });
        
        days.push(
            <div key={d} className={`h-24 border border-gray-100 p-1 overflow-y-auto ${dayEvents.length > 0 ? 'bg-yellow-50' : 'bg-white'}`}>
                <div className="flex justify-between items-start">
                    <span className={`text-sm font-bold ${dayEvents.length > 0 ? 'text-yellow-600' : 'text-gray-400'}`}>{d}</span>
                    {dayEvents.length > 0 && (
                        <span className="bg-yellow-500 text-white text-[10px] px-1 rounded-full font-bold">
                            {dayEvents.length}
                        </span>
                    )}
                </div>
                <div className="mt-1 space-y-0.5">
                    {dayEvents.map(ev => (
                        <div 
                          key={ev.id} 
                          onClick={() => onSelectBooking(ev.booking)}
                          className="text-[8px] leading-tight bg-white border border-yellow-200 px-1 rounded text-gray-700 shadow-sm cursor-pointer hover:bg-yellow-100 transition"
                        >
                            <span className="font-bold text-yellow-600 block uppercase">{ev.eventType}</span>
                            <span className="truncate block">{ev.clientName}</span>
                        </div>
                    ))}
                </div>
            </div>
        );
    }
    
    return (
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
            <div className="bg-gray-900 text-white p-4 flex justify-between items-center">
                <button onClick={prevMonth} className="p-2 hover:bg-gray-800 rounded-full transition"><ChevronLeft size={20}/></button>
                <h3 className="text-xl font-bold">{monthNames[month]} {year}</h3>
                <button onClick={nextMonth} className="p-2 hover:bg-gray-800 rounded-full transition"><ChevronRight size={20}/></button>
            </div>
            <div className="grid grid-cols-7 bg-gray-100 border-b">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                    <div key={day} className="py-2 text-center text-xs font-bold text-gray-500 uppercase">{day}</div>
                ))}
            </div>
            <div className="grid grid-cols-7">
                {days}
            </div>
        </div>
    );
};

const AdminDashboard = ({ view, user, onUpdateUser }: { view: string, user: User, onUpdateUser: (u: User) => Promise<void> }) => {
  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [workers, setWorkers] = useState<User[]>([]);
  const [clients, setClients] = useState<User[]>([]);
  const [messageLogs, setMessageLogs] = useState<any[]>([]);
  const [selectedBooking, setSelectedBooking] = useState<BookingData|null>(null);
  const [selectedWorker, setSelectedWorker] = useState<User|null>(null);
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [showDBFix, setShowDBFix] = useState(false);
  const [bookingFilter, setBookingFilter] = useState<'all' | 'pending' | 'confirmed' | 'completed' | 'cancelled'>('all');

  // Reset selected worker when view changes
  useEffect(() => {
    setSelectedWorker(null);
    setSelectedBooking(null);
  }, [view]);

  const handleToggleExtra = async (e: React.MouseEvent, b: BookingData, field: 'needsAlbum' | 'needsPendrive') => {
      e.stopPropagation();
      const updated = { ...b, [field]: !b[field] };
      
      // Optimistic UI update for list
      setBookings(prev => prev.map(bk => bk.id === b.id ? updated : bk));
      // Also update selectedBooking if it's currently open
      setSelectedBooking(prev => prev?.id === b.id ? updated : prev);
      
      try {
          await StorageService.updateBooking(updated);
      } catch (err) {
          console.error("Failed to update extra:", err);
          setBookings(prev => prev.map(bk => bk.id === b.id ? b : bk));
          setSelectedBooking(prev => prev?.id === b.id ? b : prev);
          alert("Failed to update extra option.");
      }
  };

  useEffect(() => {
    console.log("AdminDashboard: selectedBooking changed to:", selectedBooking);
  }, [selectedBooking]);

  const handleCloseBookingDetails = useCallback(() => {
    console.log("AdminDashboard: Closing booking details");
    setSelectedBooking(null);
  }, []);

  const handleCloseWorkerDetails = useCallback(() => {
    setSelectedWorker(null);
  }, []);

  const refresh = async () => {
     try {
         const b = await StorageService.fetchBookings();
         setBookings(b.sort((x,y) => new Date(y.submissionDate).getTime() - new Date(x.submissionDate).getTime()));
         const u = await StorageService.fetchUsers();
         setWorkers(u.filter(x => isWorker(x.role)));
         setClients(u.filter(x => x.role === UserRole.CLIENT));

         // Fetch automation logs for blue-tick SMS indicator
         try {
           const logRes = await fetch('/api/automation/status');
           if (logRes.ok) {
             const statusData = await logRes.json();
             if (Array.isArray(statusData.logs)) {
               setMessageLogs(statusData.logs);
             }
           }
         } catch (e) {
           console.warn("Could not load message logs for blue ticks:", e);
         }
     } catch(e) { console.error("Refresh failed", e); }
  };
  useEffect(() => { refresh(); }, [view]);

  // Helper map to quickly check if a booking or phone received Automas SMS
  const sentSmsPhones = useMemo(() => {
    const set = new Set<string>();
    messageLogs.forEach(l => {
      if (l.status === 'sent') {
        if (l.recipient_phone) {
          set.add(String(l.recipient_phone).trim());
          set.add(String(l.recipient_phone).replace(/^88/, '').trim());
        }
        if (l.booking_id) {
          set.add(`booking_${l.booking_id}`);
        }
      }
    });
    return set;
  }, [messageLogs]);

  if (view === 'accounts') return <AccountsDashboard />;
  if (view === 'packages') return <PackagesManager />;
  if (view === 'automation') return <AutomationDashboard onSelectBooking={(b) => setSelectedBooking(b)} />;
  if (view === 'settings') return <ProfileSettings user={user} onUpdateUser={onUpdateUser} />;

  const renderBookingDetailsModal = () => {
    if (!selectedBooking) return null;
    console.log("AdminDashboard: Rendering BookingDetailsModal for:", selectedBooking.id);
    return (
      <BookingDetailsModal 
        booking={selectedBooking} 
        onClose={handleCloseBookingDetails} 
        onUpdateStatus={async (updatedBooking: any) => { 
            try {
                const updated = await StorageService.updateBooking(updatedBooking); 
                if (updated) {
                    setSelectedBooking(updated);
                    setBookings(prev => prev.map(b => b.id === updated.id ? updated : b));
                }
                await refresh(); 
            } catch (error: any) {
                console.error("AdminDashboard: Update status/payment failed:", error);
                throw error;
            }
        }} 
        onUpdateGallery={async (updatedBooking: BookingData) => { 
            try {
                const updated = await StorageService.updateBooking(updatedBooking); 
                if (updated) {
                    setSelectedBooking(updated);
                    setBookings(prev => prev.map(b => b.id === updated.id ? updated : b));
                }
                await refresh(); 
            } catch (error: any) {
                console.error("AdminDashboard: Save gallery failed:", error);
                throw error;
            }
        }}
        onDelete={async (id: string) => {
            try {
                console.log("AdminDashboard: Deleting booking:", id);
                await StorageService.deleteBooking(id);
                await refresh();
                setSelectedBooking(null);
                alert("Booking deleted successfully");
            } catch (error: any) {
                console.error("AdminDashboard: Delete failed:", error);
                alert("Failed to delete booking: " + (error.message || "Unknown error"));
                throw error;
            }
        }}
      />
    );
  };

  return (
      <div className="space-y-4">
          <div className="flex justify-between items-center bg-gray-900 text-white p-4 rounded-lg shadow">
             <h1 className="text-2xl font-bold capitalize flex items-center gap-2">
                 {view}
                 <span className="text-[10px] bg-green-500 text-white px-2 py-0.5 rounded-full font-normal lowercase flex items-center gap-1">
                     <Lock size={10}/> admin
                 </span>
             </h1>
             <div className="flex gap-2">
                 {view === 'bookings' && (
                     <button
                        onClick={() => setShowBookingForm(true)} 
                        className="bg-yellow-500 text-black px-4 py-2 rounded-md font-bold text-sm hover:bg-yellow-400 transition flex items-center gap-2"
                     >
                        <Plus size={16}/> New Booking
                     </button>
                 )}
                 <button onClick={refresh} className="p-2 hover:bg-gray-700 rounded-full transition"><RefreshCw size={20}/></button>
             </div>
          </div>
          
          {showDBFix && <DBFixModal onClose={() => setShowDBFix(false)} />}
          
          {showBookingForm && createPortal(
              <div className="fixed inset-0 bg-white z-50 flex flex-col animate-[fadeIn_0.2s]">
                  {/* Full Page Header */}
                  <div className="flex justify-between items-center bg-gray-900 text-white p-4 pt-[calc(1rem+env(safe-area-inset-top))] shadow-lg sticky top-0 z-10">
                      <div className="flex items-center gap-4">
                          <button 
                            onClick={() => setShowBookingForm(false)} 
                            className="p-2 hover:bg-gray-700 rounded-full transition"
                          >
                              <ChevronLeft size={24}/>
                          </button>
                          <h2 className="text-xl font-bold">নতুন বুকিং এন্ট্রি (Admin Mode)</h2>
                      </div>
                      <button 
                        onClick={() => setShowBookingForm(false)} 
                        className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded font-bold text-sm transition"
                      >
                          Cancel
                      </button>
                  </div>

                  {/* Full Page Content Area */}
                  <div className="flex-1 overflow-y-auto bg-gray-50 pb-[env(safe-area-inset-bottom)]">
                      <div className="max-w-5xl mx-auto p-4 md:p-8">
                          <div className="bg-white rounded-xl shadow-xl overflow-hidden">
                              <BookingForm user={user} onSuccess={() => {
                                  setShowBookingForm(false);
                                  refresh();
                              }} />
                          </div>
                          <div className="h-10"></div> {/* Bottom spacing */}
                      </div>
                  </div>
              </div>,
              document.body
          )}

          {view === 'calendar' && (
              <CalendarView bookings={bookings} onSelectBooking={(b) => {
                  console.log("AdminDashboard: Calendar booking selected:", b);
                  setSelectedBooking(b);
              }} />
          )}
          
          {view === 'bookings' && (
              <div className="space-y-4">
                  <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-hide">
                      {['all', 'pending', 'confirmed', 'completed', 'cancelled'].map(f => (
                          <button
                              key={f}
                              onClick={() => setBookingFilter(f as any)}
                              className={`px-4 py-1.5 rounded-full text-sm font-bold capitalize whitespace-nowrap transition-colors ${bookingFilter === f ? 'bg-black text-white' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}
                          >
                              {f}
                          </button>
                      ))}
                  </div>
                  <div className="grid gap-3">
                      {bookings.filter(b => bookingFilter === 'all' || b.status === bookingFilter).map(b => (
                          <div key={b.id} onClick={() => {
                              console.log("AdminDashboard: Booking list item clicked:", b);
                              setSelectedBooking(b);
                          }} className="bg-white p-4 rounded shadow cursor-pointer hover:bg-gray-50 transition border-l-4 border-transparent hover:border-yellow-400">
                              <div className="flex justify-between items-start">
                                  <div className="flex flex-col">
                                      <div className="flex items-center gap-2">
                                          <span className="font-bold text-lg">{b.clientName}</span>
                                          {b.isPublic && (
                                              <span className="bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Public</span>
                                          )}
                                      </div>
                                      {(b.brideName || b.groomName) && (
                                          <span className="text-sm text-pink-600 font-semibold flex items-center gap-1 mt-1">
                                              <Heart size={12} /> {b.brideName} & {b.groomName}
                                          </span>
                                      )}
                                      <p className="text-sm text-gray-500 mt-2">{getBookingEventDateDisplay(b)} • {b.eventLocation}</p>
                                      <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
                                          <span className="bg-amber-50 text-amber-900 border border-amber-300 px-2 py-0.5 rounded font-semibold flex items-center gap-1">
                                              <Calendar size={12} className="text-amber-700" />
                                              Main Date: <strong className="font-bold text-amber-950">{b.bookingDate || (b.submissionDate ? b.submissionDate.split('T')[0] : 'Auto')}</strong>
                                          </span>
                                          {b.submissionDate && (
                                              <span className="text-[11px] text-gray-500 font-medium">
                                                  (ফর্ম পূরণ: {new Date(b.submissionDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })})
                                              </span>
                                          )}
                                      </div>
                                      {b.packageName && <p className="text-xs text-blue-600 font-semibold mt-1">{b.packageName}</p>}
                                      {(() => {
                                          const listDue = Math.max(0, (Number(b.totalPrice) || 0) - (Number(b.advancePayment) || 0) - (Number(b.paidAmount) || 0));
                                          return (
                                              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                                                  {Number(b.paidAmount || 0) > 0 && (
                                                      <span className="bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded font-bold whitespace-nowrap tabular-nums">
                                                          Paid: ৳{Number(b.paidAmount).toLocaleString()}
                                                          {b.paidDate ? ` • ${formatInvoiceDate(b.paidDate)}` : ''}
                                                      </span>
                                                  )}
                                                  <span className={`px-2 py-0.5 rounded font-bold whitespace-nowrap tabular-nums border ${listDue > 0 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
                                                      {listDue > 0 ? `Due: ৳${listDue.toLocaleString()}` : 'PAID'}
                                                  </span>
                                              </div>
                                          );
                                      })()}
                                  </div>
                                  <div className="flex flex-col items-end gap-2">
                                      <span className={`text-xs px-2 py-1 rounded font-bold uppercase h-fit ${b.status === 'confirmed' ? 'bg-green-100 text-green-700' : b.status === 'completed' ? 'bg-blue-100 text-blue-700' : b.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>{b.status}</span>
                                      
                                      <div className="flex flex-col items-end gap-1.5 mt-1">
                                          {b.clientPhone && (sentSmsPhones.has(String(b.clientPhone).trim()) || 
                                            sentSmsPhones.has(String(b.clientPhone).replace(/^88/, '').trim()) || 
                                            sentSmsPhones.has(`booking_${b.id}`)) && (
                                              <span 
                                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300 shadow-2xs"
                                                  title="Automas SMS ইতিমধ্যে পাঠানো হয়েছে"
                                              >
                                                  <CheckCheck size={11} className="text-blue-600 stroke-[2.5]" />
                                                  <span>SMS Sent</span>
                                              </span>
                                          )}
                                          <button 
                                              onClick={(e) => handleToggleExtra(e, b, 'needsAlbum')} 
                                              className={`text-[10px] px-3 py-1 rounded-full font-bold shadow-sm transition-all border ${b.needsAlbum ? 'bg-blue-500 text-white border-blue-600' : 'bg-white text-gray-400 border-gray-200 hover:bg-gray-50'}`}
                                          >
                                              {b.needsAlbum ? '✅ Album' : '+ Add Album'}
                                          </button>
                                          <button 
                                              onClick={(e) => handleToggleExtra(e, b, 'needsPendrive')} 
                                              className={`text-[10px] px-3 py-1 rounded-full font-bold shadow-sm transition-all border ${b.needsPendrive ? 'bg-purple-500 text-white border-purple-600' : 'bg-white text-gray-400 border-gray-200 hover:bg-gray-50'}`}
                                          >
                                              {b.needsPendrive ? '✅ Pendrive' : '+ Add Pendrive'}
                                          </button>
                                      </div>
                                  </div>
                              </div>
                          </div>
                      ))}
                      {bookings.filter(b => bookingFilter === 'all' || b.status === bookingFilter).length === 0 && (
                          <div className="text-center text-gray-500 py-10 bg-white rounded shadow">
                              No {bookingFilter !== 'all' ? bookingFilter : ''} bookings found.
                          </div>
                      )}
                  </div>
              </div>
          )}

          {view === 'workers' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {workers.map(w => (
                      <div key={w.id} className="bg-white p-5 rounded shadow flex justify-between items-center border-l-4 border-yellow-500">
                          <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-full bg-gray-200 overflow-hidden flex-shrink-0 border border-gray-300">
                                  {w.photoUrl ? (
                                      <img src={w.photoUrl} alt={w.name} className="w-full h-full object-cover" />
                                  ) : (
                                      <div className="w-full h-full flex items-center justify-center text-gray-400"><UserIcon size={24}/></div>
                                  )}
                              </div>
                              <div>
                                  <p className="font-bold text-lg">{w.name}</p>
                                  <div className="text-sm text-gray-500 space-y-1">
                                      <p className="uppercase text-xs font-bold tracking-wide">{w.role}</p>
                                      <div className="flex items-center gap-2">
                                          <p className="flex items-center gap-1"><Phone size={12}/> {w.phone || 'No WhatsApp'}</p>
                                          {w.phone && (
                                              <a
                                                  href={generateWhatsAppUrl(w.phone, `হ্যালো ${w.name}, চিত্রবর্ণ অফিস থেকে মেসেজ করা হয়েছে...`)}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 shadow-sm transition"
                                                  title="WhatsApp এ চ্যাট করুন"
                                              >
                                                  <MessageSquare size={10} /> WhatsApp
                                              </a>
                                          )}
                                      </div>
                                  </div>
                              </div>
                          </div>
                          <button onClick={() => setSelectedWorker(w)} className="bg-black text-white px-4 py-2 rounded text-sm font-bold shadow hover:bg-gray-800">Manage</button>
                      </div>
                  ))}
              </div>
          )}
          
          {view === 'clients' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {clients.map(c => (
                      <div key={c.id} className="bg-white p-5 rounded shadow flex justify-between items-center border-l-4 border-blue-500">
                          <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-full bg-gray-200 overflow-hidden flex-shrink-0 border border-gray-300">
                                  {c.photoUrl ? (
                                      <img src={c.photoUrl} alt={c.name} className="w-full h-full object-cover" />
                                  ) : (
                                      <div className="w-full h-full flex items-center justify-center text-gray-400"><UserIcon size={24}/></div>
                                  )}
                              </div>
                              <div>
                                  <p className="font-bold text-lg">{c.name}</p>
                                  <div className="text-sm text-gray-500 space-y-1">
                                      <p className="uppercase text-xs font-bold tracking-wide">{c.role}</p>
                                      <div className="flex items-center gap-2">
                                          <p className="flex items-center gap-1"><Phone size={12}/> {c.phone || 'No WhatsApp'}</p>
                                          {c.phone && (
                                              <a
                                                  href={generateWhatsAppUrl(c.phone, `প্রিয় ${c.name}, চিত্রবর্ণ থেকে আপনার সাথে যোগাযোগ করা হচ্ছে...`)}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-0.5 rounded text-[11px] font-bold flex items-center gap-1 shadow-sm transition"
                                                  title="WhatsApp এ মেসেজ দিন"
                                              >
                                                  <MessageSquare size={10} /> WhatsApp
                                              </a>
                                          )}
                                      </div>
                                  </div>
                              </div>
                          </div>
                      </div>
                  ))}
              </div>
          )}
          
          {selectedWorker && createPortal(
              <div className="fixed inset-0 bg-black bg-opacity-75 z-[9998] flex items-center justify-center p-4 animate-[fadeIn_0.2s]">
                  <div className="bg-white rounded-lg shadow-2xl w-full max-w-6xl max-h-[95vh] overflow-y-auto relative">
                      <button 
                        onClick={handleCloseWorkerDetails} 
                        className="absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-full transition z-20"
                      >
                          <X size={24}/>
                      </button>
                      <WorkerAssignmentsManager worker={selectedWorker} onBack={handleCloseWorkerDetails} />
                  </div>
              </div>,
              document.body
          )}

          {renderBookingDetailsModal()}
      </div>
  );
};

const BookingApp = () => {
  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  const [currentView, setCurrentView] = useState('book'); // Default view
  const currentViewRef = useRef('book'); // Ref to track current view without triggering effects
  
  // Update refs whenever state changes
  useEffect(() => {
    currentViewRef.current = currentView;
  }, [currentView]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const [loading, setLoading] = useState(() => {
    if (typeof window !== 'undefined') {
      // Fast check: if no supabase token, we can show login immediately
      const keys = Object.keys(localStorage);
      const hasToken = keys.some(k => k.includes('auth-token'));
      return hasToken; // Only wait if we likely have a session
    }
    return true;
  });
  const [guestBooking, setGuestBooking] = useState<BookingData | null>(null);

  // PWA Install Prompt Logic
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallPopup, setShowInstallPopup] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showCount, setShowCount] = useState(0);
  const [showFallbackInstructions, setShowFallbackInstructions] = useState(false);

  useEffect(() => {
    // Detect iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  useEffect(() => {
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
    if (isStandalone) {
      return;
    }

    // Show popup 4 times with intervals (3s first time, 30s subsequent times)
    if (!showInstallPopup && showCount < 4) {
      const delay = showCount === 0 ? 3000 : 30000;
      const timer = setTimeout(() => {
        setShowInstallPopup(true);
        setShowFallbackInstructions(false);
        setShowCount(prev => prev + 1);
      }, delay);
      
      return () => clearTimeout(timer);
    }
  }, [showInstallPopup, showCount]);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      console.log(`User response to the install prompt: ${outcome}`);
      setDeferredPrompt(null);
      setShowInstallPopup(false);
    } else if (isIOS) {
      // For iOS, we just show the instructions in the UI instead of an alert
      // The popup itself will contain the instructions
    } else {
      // Fallback for others
      setShowFallbackInstructions(true);
    }
  };

  useEffect(() => {
    // Check local storage or supabase session on mount
    const checkSession = async () => {
        // Silent fast timeout for background session check
        const timeout = setTimeout(() => {
            setLoading(false);
        }, 3000); 

        try {
            const { data, error } = await supabase.auth.getSession();
            if (error) {
                if (error.message?.includes('Refresh Token') || error.message?.includes('invalid_grant')) {
                    console.warn("Supabase session expired or refresh token invalid. Session cleared.");
                    try {
                        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
                        Object.keys(localStorage).forEach(k => {
                            if (k.includes('-auth-token')) localStorage.removeItem(k);
                        });
                    } catch (_) {}
                } else {
                    throw error;
                }
            }

            if (data?.session?.user) {
                 // Fetch profile
                 let profile = await StorageService.getUser(data.session.user.id);

                 if (!profile && data.session.user.email) {
                     // Extra check to ensure we don't overwrite if it was a timeout
                     const { data: existingProfile } = await supabase.from('profiles').select('*').eq('id', data.session.user.id).single();
                     if (!existingProfile) {
                         profile = {
                             id: data.session.user.id,
                             name: data.session.user.user_metadata?.full_name || data.session.user.email.split('@')[0],
                             email: data.session.user.email,
                             phone: '',
                             role: data.session.user.email === 'shadmanalif486@gmail.com' ? UserRole.ADMIN : UserRole.CLIENT,
                             joinedDate: new Date().toISOString()
                         };
                         StorageService.saveUser(profile).catch(() => {});
                     } else {
                         // It existed but getUser failed (e.g. timeout)
                         profile = {
                             id: existingProfile.id,
                             name: existingProfile.name,
                             email: existingProfile.email,
                             phone: existingProfile.phone || '',
                             role: existingProfile.role as UserRole,
                             joinedDate: existingProfile.joined_date,
                             photoUrl: existingProfile.photo_url
                         };
                     }
                 }

                  if (profile) {
                     const isFirstSettingUser = !userRef.current;
                     if (!userRef.current || userRef.current.id !== profile.id || JSON.stringify(userRef.current) !== JSON.stringify(profile)) {
                        setUser(profile);
                     }
                     
                     // Set default view ONLY if we are at the starting page AND this is the initial login/restore
                     const latestView = currentViewRef.current;
                     // Valid dashboard views - if we are already on one, don't redirect
                     const isDashboardView = [
                       'my-bookings', 'packages', 'invoice', 'gallery', 'film', 
                       'settings', 'bookings', 'calendar', 'clients', 'workers', 
                       'accounts', 'assignments'
                     ].includes(latestView);
                     
                     // Only redirect if at a start page and it's the very first user set, and NOT on a dashboard
                     const isAtStart = latestView === 'login' || !latestView || (latestView === 'book' && isFirstSettingUser);
                     
                     if (isAtStart && isFirstSettingUser && !isDashboardView) {
                       if (profile.role === UserRole.ADMIN) setCurrentView('bookings');
                       else if (isWorker(profile.role)) setCurrentView('assignments');
                       else setCurrentView('my-bookings');
                     }
                  }
            }
        } catch (e: any) {
            if (e && e.message && (e.message.includes('Refresh Token Not Found') || e.message.includes('Invalid Refresh Token') || e.message.includes('invalid_grant'))) {
                // Ignore expected token expiration/absence errors and clean storage
                try {
                    Object.keys(localStorage).forEach(k => {
                        if (k.includes('-auth-token')) localStorage.removeItem(k);
                    });
                } catch (_) {}
            } else {
                console.warn("Session check returned error:", e);
            }
        } finally {
            clearTimeout(timeout);
            setLoading(false);
        }
    };

    checkSession();

    // BroadcastChannel for cross-tab auth state sync
    const authChannel = new BroadcastChannel('supabase_auth_sync');
    authChannel.onmessage = (event) => {
        if (event.data.type === 'AUTH_LOGOUT') {
            setUser(null);
            setCurrentView('book');
        } else if (event.data.type === 'AUTH_LOGIN') {
            checkSession(); 
        }
    };

    // Listen for auth changes
    console.log("Supabase: Initializing Auth State Listener");
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        console.log(`Supabase Auth Event: ${event}`, session?.user?.id ? `(User: ${session.user.id})` : '(No Session)');
        
        if (event === 'SIGNED_OUT') {
            setUser(null);
            setCurrentView('book');
            authChannel.postMessage({ type: 'AUTH_LOGOUT' });
        } else if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user) {
            setTimeout(async () => {
                const isFirstSettingUser = !userRef.current;
                console.log("Supabase: Processing session for user:", session.user.id);
                
                let profile = await StorageService.getUser(session.user.id).catch((e) => {
                    console.error("Profile fetch error in listener:", e);
                    return null;
                });
                
                if (!profile && session.user.email) {
                    const { data: existingProfile } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
                    if (existingProfile) {
                        profile = {
                            id: existingProfile.id,
                            name: existingProfile.name,
                            email: existingProfile.email,
                            phone: existingProfile.phone || '',
                            role: existingProfile.role as UserRole,
                            joinedDate: existingProfile.joined_date,
                            photoUrl: existingProfile.photo_url
                        };
                    } else {
                        profile = {
                            id: session.user.id,
                            name: session.user.user_metadata?.full_name || 'User',
                            email: session.user.email,
                            phone: '',
                            role: session.user.email === 'shadmanalif486@gmail.com' ? UserRole.ADMIN : UserRole.CLIENT,
                            joinedDate: new Date().toISOString()
                        };
                        await StorageService.saveUser(profile).catch(() => {});
                    }
                }

                if (profile) {
                    const wasLoggedIn = !!userRef.current;
                    if (!userRef.current || userRef.current.id !== profile.id || JSON.stringify(userRef.current) !== JSON.stringify(profile)) {
                        setUser(profile);
                    }

                    const latestView = currentViewRef.current;
                    
                    // If we are definitely on the login page OR it's the first time we detect the user and they are on the default landing page
                    // AND we were not already logged in (to prevent redirects on session refresh)
                    const isAuthPage = latestView === 'login' || !latestView;
                    const isLandingPage = latestView === 'book';
                    
                    if (!wasLoggedIn && (isAuthPage || isLandingPage)) {
                        if (profile.role === UserRole.ADMIN) {
                            if (latestView !== 'bookings') setCurrentView('bookings');
                        } else if (isWorker(profile.role)) {
                            if (latestView !== 'assignments') setCurrentView('assignments');
                        } else {
                            if (latestView !== 'my-bookings' && latestView !== 'book') {
                                setCurrentView('my-bookings');
                            } else if (latestView === 'login') {
                                setCurrentView('my-bookings');
                            }
                        }
                    }
                    authChannel.postMessage({ type: 'AUTH_LOGIN' });
                }
            }, 0);
        }
    });

    return () => {
        subscription.unsubscribe();
        authChannel.close();
    };
  }, []); // Run once on mount

  const handleLogin = (loggedInUser: User) => {
      setUser(loggedInUser);
      if (loggedInUser.role === UserRole.ADMIN) setCurrentView('bookings');
      else if (isWorker(loggedInUser.role)) setCurrentView('assignments');
      else setCurrentView('my-bookings');
  };

  const handleLogout = async () => {
      try {
          await supabase.auth.signOut();
      } catch (e) {
          console.warn("SignOut notice:", e);
      }
      try {
          Object.keys(localStorage).forEach(key => {
              if (key.includes('-auth-token')) localStorage.removeItem(key);
          });
      } catch (_) {}
      setUser(null);
      setGuestBooking(null);
      setCurrentView('login');
  };

  const renderInstallPopup = () => {
    if (!showInstallPopup) return null;
    return (
      <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-72 bg-white rounded-2xl shadow-xl border border-gray-100 p-4 z-[100] animate-[bounceIn_0.5s]">
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center gap-2">
            <div className="bg-blue-50 p-1.5 rounded-full">
              <DownloadCloud className="text-blue-600" size={18} />
            </div>
            <h3 className="font-bold text-gray-900 text-sm">Chitroborno App</h3>
          </div>
          <button onClick={() => setShowInstallPopup(false)} className="text-gray-400 hover:text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-full p-1 transition-colors">
            <X size={16} />
          </button>
        </div>
        
        {isIOS ? (
          <div className="space-y-2 mb-3 mt-3">
            <p className="text-xs text-gray-600 font-['Hind_Siliguri']">আইফোনে অ্যাড করতে:</p>
            <div className="bg-gray-50 p-2.5 rounded-lg text-[11px] space-y-1.5 text-gray-700">
              <div className="flex items-center gap-2">
                <span className="bg-blue-100 text-blue-700 w-4 h-4 rounded-full flex items-center justify-center font-bold text-[10px]">১</span>
                <span>নিচের <span className="font-bold">Share</span> বাটনে ক্লিক করুন</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-blue-100 text-blue-700 w-4 h-4 rounded-full flex items-center justify-center font-bold text-[10px]">২</span>
                <span><span className="font-bold">'Add to Home Screen'</span> সিলেক্ট করুন</span>
              </div>
            </div>
          </div>
        ) : showFallbackInstructions ? (
          <div className="space-y-2 mb-3 mt-3">
            <p className="text-xs text-gray-600 font-['Hind_Siliguri']">হোম স্ক্রিনে অ্যাড করতে:</p>
            <div className="bg-gray-50 p-2.5 rounded-lg text-[11px] space-y-1.5 text-gray-700">
              <div className="flex items-center gap-2">
                <span className="bg-blue-100 text-blue-700 w-4 h-4 rounded-full flex items-center justify-center font-bold text-[10px]">১</span>
                <span>ব্রাউজারের মেনু (৩ ডট) ওপেন করুন</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-blue-100 text-blue-700 w-4 h-4 rounded-full flex items-center justify-center font-bold text-[10px]">২</span>
                <span><span className="font-bold">'Install App'</span> সিলেক্ট করুন</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-gray-500 mb-3 mt-1 font-['Hind_Siliguri'] leading-relaxed">
            দ্রুত অ্যাক্সেস এবং ভালো অভিজ্ঞতার জন্য অ্যাপটি ইনস্টল করুন।
          </p>
        )}

        <div className="flex gap-2 mt-2">
          {!isIOS && !showFallbackInstructions && (
            <button 
              onClick={handleInstallClick}
              className="flex-1 bg-blue-600 text-white py-1.5 rounded-lg font-medium text-xs hover:bg-blue-700 transition flex items-center justify-center gap-1.5 shadow-sm"
            >
              <DownloadCloud size={14} /> Install
            </button>
          )}
          <button 
            onClick={() => setShowInstallPopup(false)}
            className={`flex-1 py-1.5 font-medium text-xs rounded-lg transition ${isIOS || showFallbackInstructions ? 'bg-gray-900 text-white hover:bg-gray-800' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {isIOS || showFallbackInstructions ? 'Got it' : 'Not Now'}
          </button>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
            <div className="w-12 h-12 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-gray-400 font-bold animate-pulse font-['Hind_Siliguri']">অপেক্ষা করুন... সেশন চেক করা হচ্ছে</p>
        </div>
      </div>
    );
  }

  if (guestBooking) {
      return (
          <ErrorBoundary>
              {renderInstallPopup()}
              <div className="min-h-screen bg-gray-50 flex flex-col">
                  <header className="bg-white shadow-sm p-4 flex justify-between items-center sticky top-0 z-10">
                      <div className="flex items-center gap-2">
                          <ImageIcon className="text-yellow-500" size={24} />
                          <h2 className="text-xl font-bold text-gray-800">Guest Gallery</h2>
                      </div>
                      <button onClick={() => setGuestBooking(null)} className="text-gray-600 hover:text-black flex items-center gap-2 font-medium">
                          <LogOut size={18} /> Exit
                      </button>
                  </header>
                  <main className="p-4 md:p-8 flex-grow max-w-6xl mx-auto w-full">
                      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 mb-8 text-center">
                          <h1 className="text-3xl font-bold text-gray-800 mb-2">{guestBooking.eventTitle || 'Event Gallery'}</h1>
                          <p className="text-gray-500">
                              {guestBooking.brideName && guestBooking.groomName 
                                  ? `${guestBooking.brideName} & ${guestBooking.groomName}'s Wedding`
                                  : 'Event Photos & Videos'}
                          </p>
                          <div className="mt-4 inline-flex items-center gap-2 bg-yellow-50 text-yellow-800 px-4 py-2 rounded-full text-sm font-bold border border-yellow-200">
                              <MapPin size={16} /> {guestBooking.eventLocation || 'Location N/A'}
                          </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                          {/* Photos */}
                          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                              <div className="bg-blue-50 p-4 border-b border-blue-100 flex items-center gap-3">
                                  <ImageIcon className="text-blue-600" size={24} />
                                  <h3 className="text-lg font-bold text-blue-900">Photo Gallery</h3>
                              </div>
                              <div className="p-6 flex-grow flex flex-col items-center justify-center text-center">
                                  {guestBooking.galleryLink ? (
                                      <>
                                          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                                              <ImageIcon size={32} className="text-blue-600" />
                                          </div>
                                          <p className="text-gray-600 mb-6">View and download high-quality photos from the event.</p>
                                          <a href={guestBooking.galleryLink} target="_blank" rel="noopener noreferrer" className="bg-blue-600 text-white px-8 py-3 rounded-full font-bold hover:bg-blue-700 transition shadow-md flex items-center gap-2">
                                              <ExternalLink size={18} /> Open Photos
                                          </a>
                                      </>
                                  ) : (
                                      <div className="text-gray-400 flex flex-col items-center">
                                          <Clock size={48} className="mb-4 opacity-50" />
                                          <p>Photos are being processed and will be available soon.</p>
                                      </div>
                                  )}
                              </div>
                          </div>

                          {/* Videos */}
                          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                              <div className="bg-purple-50 p-4 border-b border-purple-100 flex items-center gap-3">
                                  <Video className="text-purple-600" size={24} />
                                  <h3 className="text-lg font-bold text-purple-900">Video Gallery</h3>
                              </div>
                              <div className="p-6 flex-grow flex flex-col items-center justify-center text-center">
                                  {guestBooking.videoGalleryLink ? (
                                      <>
                                          <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mb-4">
                                              <Video size={32} className="text-purple-600" />
                                          </div>
                                          <p className="text-gray-600 mb-6">Watch the cinematic highlights and full event videos.</p>
                                          <a href={guestBooking.videoGalleryLink} target="_blank" rel="noopener noreferrer" className="bg-purple-600 text-white px-8 py-3 rounded-full font-bold hover:bg-purple-700 transition shadow-md flex items-center gap-2">
                                              <ExternalLink size={18} /> Open Videos
                                          </a>
                                      </>
                                  ) : (
                                      <div className="text-gray-400 flex flex-col items-center">
                                          <Clock size={48} className="mb-4 opacity-50" />
                                          <p>Videos are being edited and will be available soon.</p>
                                      </div>
                                  )}
                              </div>
                          </div>
                      </div>
                  </main>
              </div>
          </ErrorBoundary>
      );
  }

  if (!user) {
      return (
        <>
          {renderInstallPopup()}
          <AuthPage onAutoLogin={handleLogin} />
        </>
      );
  }

  return (
    <ErrorBoundary>
      {renderInstallPopup()}
      <DashboardShell user={user} currentView={currentView} onLogout={handleLogout} onChangeView={setCurrentView}>
         {user.role === UserRole.ADMIN ? (
             <AdminDashboard 
                view={currentView} 
                user={user}
                onUpdateUser={async (u: User) => {
                    await StorageService.updateUser(u);
                    setUser(u);
                    alert("Profile updated");
                }}
             />
         ) : isWorker(user.role) ? (
             <WorkerDashboard 
                user={user} 
                view={currentView} 
                onCloseSettings={() => setCurrentView('assignments')}
                onUpdateUser={async (u: User) => {
                    await StorageService.updateUser(u);
                    setUser(u);
                    alert("Profile updated");
                }}
             />
         ) : (
             <ClientDashboard 
                user={user} 
                currentView={currentView} 
                onChangeView={setCurrentView}
                onUpdateUser={async (u: User) => {
                    await StorageService.updateUser(u);
                    setUser(u);
                    alert("Profile updated");
                }}
             />
         )}
      </DashboardShell>
    </ErrorBoundary>
  );
};

export default BookingApp;