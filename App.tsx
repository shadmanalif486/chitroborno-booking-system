import React, { useState, useEffect, useRef, ErrorInfo, ReactNode, useMemo, useCallback } from 'react';
import { User, UserRole, BookingData, WorkerAssignment, isWorker } from './types';
import { StorageService } from './services/storageService';
import { supabase } from './lib/supabase';
import BookingForm from './components/BookingForm';
import PackagesView from './components/PackagesView';
import { PackagesManager } from './components/PackagesManager';
import ProfileSettings from './components/ProfileSettings';
import { DriveGallery } from './components/DriveGallery';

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
  Terminal,
  Search,
  ArrowRight,
  Heart,
  Package,
  Bell,
  Smartphone,
  DownloadCloud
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
    const cleanPassword = password.trim();

    try {
      if (isLogin || isAdminLogin) {
        // --- Login Logic ---
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword
        });
        
        if (signInError) {
           if (cleanEmail === 'shadmanalif486@gmail.com') {
               const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
                   email: cleanEmail,
                   password: cleanPassword,
               });
               
               if (signUpError && !signUpError.message.includes("User already registered")) {
                   throw signUpError;
               }

               if (signUpData.user) {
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

        if (data.user) {
             let profile = null;
             try {
                profile = await StorageService.getUser(data.user.id);
             } catch (e) { console.warn("Fetch profile failed in auth", e); }

             if (!profile) {
                 profile = {
                     id: data.user.id,
                     name: 'User',
                     email: data.user.email || '',
                     phone: '',
                     role: UserRole.CLIENT,
                     joinedDate: new Date().toISOString()
                 };
                 StorageService.saveUser(profile).catch(console.error);
             }

             if (data.user.email === 'shadmanalif486@gmail.com') {
                 profile.role = UserRole.ADMIN;
             }
             
             onAutoLogin(profile);
             return;
        }

      } else {
        // --- Signup Logic ---
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
        });
        
        if (signUpError) {
             if (signUpError.message === 'User already registered') {
                 setError("This account already exists. Please log in.");
                 setIsLogin(true);
                 setLoading(false);
                 return;
             }
             throw signUpError;
        }
        
        if (data.user) {
          const newUser: User = {
            id: data.user.id,
            name,
            email: cleanEmail,
            phone,
            role, 
            joinedDate: new Date().toISOString()
          };
          
          await StorageService.saveUser(newUser);
          onAutoLogin(newUser); 
          return;
        }
      }
    } catch (err: any) {
      console.error(err);
      if (err.message && err.message.includes("Invalid login credentials")) {
          setError("Invalid email or password.");
      } else {
          setError(err.message || 'Authentication failed');
      }
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-4 relative">
      
      <div className="bg-white rounded-xl shadow-2xl p-8 max-w-md w-full relative z-10">
        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold font-['Hind_Siliguri'] text-gray-900">চিত্রবর্ণ - Chitroborno</h1>
          <p className="text-gray-500 uppercase tracking-widest text-xs mt-1">Begin Your Creative Journey</p>
        </div>

        {isAdminLogin && (
           <div className="mb-6 bg-red-50 border border-red-200 p-3 rounded text-center text-xs text-red-800 font-bold">
             <Lock size={16} className="inline mr-1"/> Admin Restricted Area
           </div>
        )}

        {error && <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded mb-4 text-sm">{error}</div>}

        <form onSubmit={handleAuth} className="space-y-4">
          {!isLogin && !isAdminLogin && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700">Full Name</label>
                <input required type="text" value={name} onChange={e => setName(e.target.value)} className="w-full border border-gray-300 rounded p-2 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">WhatsApp Number</label>
                <input required type="tel" value={phone} onChange={e => setPhone(e.target.value)} className="w-full border border-gray-300 rounded p-2 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Account Type</label>
                <select value={role} onChange={e => setRole(e.target.value as UserRole)} className="w-full border border-gray-300 rounded p-2 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none">
                  <option value={UserRole.CLIENT}>Client (Customer)</option>
                  <option value={UserRole.PHOTOGRAPHER}>Photographer</option>
                  <option value={UserRole.CINEMATOGRAPHER}>Cinematographer</option>
                  <option value={UserRole.ASSISTANT}>Assistant</option>
                  <option value={UserRole.EDITOR}>I am Editor</option>
                </select>
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input required type="text" value={email} onChange={e => setEmail(e.target.value)} className="w-full border border-gray-300 rounded p-2 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Password</label>
            <input required type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full border border-gray-300 rounded p-2 mt-1 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />
          </div>

          <button disabled={loading} type="submit" className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded transition disabled:opacity-50">
            {loading ? 'Processing...' : (isAdminLogin ? 'Admin Login' : (isLogin ? 'Login' : 'Sign Up'))}
          </button>
        </form>

        {!isAdminLogin && (
          <div className="mt-4 text-center text-sm">
            <button onClick={() => setIsLogin(!isLogin)} className="text-yellow-600 font-semibold hover:underline">
              {isLogin ? "Don't have an account? Sign Up" : "Already have an account? Login"}
            </button>
          </div>
        )}
        
        {/* Admin Access button hidden as per request */}
      </div>
    </div>
  );
};

const DBFixModal = ({ onClose }: { onClose: () => void }) => {
    const stateRef = React.useRef({ onClose });
    useEffect(() => {
        stateRef.current = { onClose };
    }, [onClose]);

    useEffect(() => {
        const onPopState = () => {
            stateRef.current.onClose();
        };
        window.history.pushState({ modal: 'dbFix' }, '');
        window.addEventListener('popstate', onPopState);
        return () => {
            window.removeEventListener('popstate', onPopState);
            if (window.history.state && window.history.state.modal === 'dbFix') {
                window.history.back();
            }
        };
    }, []);

    const sqlCode = `
-- 1. Disable RLS on assignments table (Critical for Edit/Delete)
ALTER TABLE assignments DISABLE ROW LEVEL SECURITY;

-- 2. Drop any existing restrictive policies
DROP POLICY IF EXISTS "Enable read access for all users" ON assignments;
DROP POLICY IF EXISTS "Enable insert for all users" ON assignments;
DROP POLICY IF EXISTS "Enable update for all users" ON assignments;
DROP POLICY IF EXISTS "Enable delete for all users" ON assignments;

-- 3. Add Missing Columns (Safe to run multiple times)
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS bride_name TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS groom_name TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_time TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS file_delivery_date TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS delivery_time TEXT;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS event_schedule JSONB;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS file_status TEXT DEFAULT 'pending';

-- 4. Grant Permissions
GRANT ALL ON TABLE assignments TO anon, authenticated, service_role;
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
    <div className="flex min-h-screen bg-gray-50 relative">
      {isSidebarOpen && window.innerWidth < 768 && <div className="fixed inset-0 bg-black bg-opacity-50 z-30" onClick={() => setSidebarOpen(false)}/>}
      <div className={`${isSidebarOpen ? 'w-64 translate-x-0' : 'w-0 -translate-x-full md:w-20 md:translate-x-0'} bg-gray-900 text-white transition-all duration-300 flex flex-col fixed h-full z-40 overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]`}>
        <div className="p-4 border-b border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className={`font-bold text-yellow-400 ${isSidebarOpen ? 'text-lg' : 'text-xl mx-auto'}`}>{isSidebarOpen ? 'চিত্রবর্ণ - Chitroborno' : 'চ'}</span>
          </div>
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
                   <div onClick={() => handleNavClick('assignments')}><NavItem icon={<Briefcase />} label="My Assignments" open={isSidebarOpen} active={currentView === 'assignments'} /></div>
                   <div onClick={() => handleNavClick('accounts')}><NavItem icon={<Calculator />} label="Accounts" open={isSidebarOpen} active={currentView === 'accounts'} /></div>
               </>
          )}
           {user.role === UserRole.ADMIN && (
             <>
               <div onClick={() => handleNavClick('bookings')}><NavItem icon={<Calendar />} label="Bookings" open={isSidebarOpen} active={currentView === 'bookings'} /></div>
               <div onClick={() => handleNavClick('calendar')}><NavItem icon={<CalendarDays />} label="Calendar" open={isSidebarOpen} active={currentView === 'calendar'} /></div>
               <div onClick={() => handleNavClick('clients')}><NavItem icon={<Users />} label="Clients" open={isSidebarOpen} active={currentView === 'clients'} /></div>
               <div onClick={() => handleNavClick('workers')}><NavItem icon={<Briefcase />} label="Workers" open={isSidebarOpen} active={currentView === 'workers'} /></div>
               <div onClick={() => handleNavClick('accounts')}><NavItem icon={<Calculator />} label="Accounts" open={isSidebarOpen} active={currentView === 'accounts'} /></div>
               <div onClick={() => handleNavClick('packages')}><NavItem icon={<Package />} label="Packages" open={isSidebarOpen} active={currentView === 'packages'} /></div>
             </>
          )}
          <div className="mt-auto pt-4 border-t border-gray-800">
              <div onClick={() => handleNavClick('settings')}><NavItem icon={<Settings />} label="Profile" open={isSidebarOpen} active={currentView === 'settings'} /></div>
              <button onClick={onLogout} className="w-full flex items-center gap-3 text-red-400 hover:text-red-300 hover:bg-gray-800 p-2 rounded mt-2">
                  <LogOut size={20} />{isSidebarOpen && <span>Logout</span>}
              </button>
          </div>
        </div>
      </div>
      <div className={`flex-1 ${isSidebarOpen ? 'md:ml-64' : 'md:ml-20'} transition-all duration-300 flex flex-col min-w-0`}>
        <header className="bg-white shadow-sm p-4 pt-[calc(1rem+env(safe-area-inset-top))] flex justify-between items-center sticky top-0 z-10">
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

const BookingDetailsModal = ({ booking, onClose, onUpdateStatus, onUpdateGallery, onDelete }: any) => {
  console.log("BookingDetailsModal mounted with booking:", booking);
  const [status, setStatus] = useState(booking.status);
  const [galleryLink, setGalleryLink] = useState(booking.galleryLink || '');
  const [videoGalleryLink, setVideoGalleryLink] = useState(booking.videoGalleryLink || '');
  const [clientDeliveryDate, setClientDeliveryDate] = useState(booking.clientDeliveryDate || '');
  const [videoDeliveryDate, setVideoDeliveryDate] = useState(booking.videoDeliveryDate || '');
  const [eventPin, setEventPin] = useState(booking.eventPin || '');
  const [brideName, setBrideName] = useState(booking.brideName || '');
  const [groomName, setGroomName] = useState(booking.groomName || '');
  
  // Payment State
  const [totalPrice, setTotalPrice] = useState(booking.totalPrice);
  const [advancePayment, setAdvancePayment] = useState(booking.advancePayment);
  const dueAmount = totalPrice - advancePayment;

  const [loading, setLoading] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const modalId = React.useMemo(() => Math.random().toString(36).substr(2, 9), []);
  const stateRef = React.useRef({ showDeleteConfirm, onClose });
  useEffect(() => {
    stateRef.current = { showDeleteConfirm, onClose };
  }, [showDeleteConfirm, onClose]);

  useEffect(() => {
    console.log("BookingDetailsModal: useEffect running for modalId:", modalId);
    const onPopState = (e: PopStateEvent) => {
      const { showDeleteConfirm, onClose } = stateRef.current;
      console.log("BookingDetailsModal: popstate event fired:", e.state);
      if (e.state && e.state.id === modalId) return; // Ignore our own push
      
      if (showDeleteConfirm) {
        console.log("BookingDetailsModal: Closing delete confirm via popstate");
        setShowDeleteConfirm(false);
        window.history.pushState({ modal: 'bookingDetails', id: modalId }, '');
      } else {
        console.log("BookingDetailsModal: Closing modal via popstate");
        onClose();
      }
    };
    
    window.history.pushState({ modal: 'bookingDetails', id: modalId }, '');
    window.addEventListener('popstate', onPopState);
    
    return () => {
      console.log("BookingDetailsModal: useEffect cleanup for modalId:", modalId);
      window.removeEventListener('popstate', onPopState);
      if (window.history.state && window.history.state.id === modalId) {
        console.log("BookingDetailsModal: Going back in history on unmount");
        window.history.back();
      }
    };
  }, [modalId]);

  const handleStatusUpdate = async () => {
      setLoading(true);
      try {
          // Pass full updated booking object including payment details
          await onUpdateStatus({ 
              ...booking, 
              status, 
              totalPrice, 
              advancePayment, 
              dueAmount,
              eventPin,
              brideName,
              groomName
          });
          alert("Details & Payment Updated");
      } catch (e) { alert("Error updating details"); }
      setLoading(false);
  };

  const handleGalleryUpdate = async () => {
      setLoading(true);
      try {
          await onUpdateGallery({
              ...booking,
              galleryLink,
              videoGalleryLink,
              clientDeliveryDate,
              videoDeliveryDate,
              eventPin
          });
          alert("Gallery Info Updated");
      } catch (e) { alert("Error updating gallery info"); }
      setLoading(false);
  };

  const handleDelete = async () => {
      setLoading(true);
      try {
          await onDelete(booking.id);
          onClose();
      } catch (e: any) {
          console.error("Delete error in modal:", e);
          // The parent onDelete already alerts, but just in case:
          if (!e.message?.includes("Failed to delete")) {
              alert("Error deleting booking: " + (e.message || "Unknown error"));
          }
      }
      setLoading(false);
  };

  return (
      <div className="fixed inset-0 bg-black bg-opacity-75 z-[9999] flex items-center justify-center p-4 animate-[fadeIn_0.2s] border-4 border-red-500">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b flex justify-between items-center sticky top-0 bg-white z-10">
                  <div className="flex items-center gap-4">
                      <h2 className="text-2xl font-bold">Booking Details</h2>
                      
                      {!showDeleteConfirm ? (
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
                      )}
                  </div>
                  <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition"><X size={24}/></button>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                      <div className="bg-gray-50 p-4 rounded">
                          <h3 className="font-bold text-gray-700 border-b pb-2 mb-2">Client Info</h3>
                          <p><strong>Name:</strong> {booking.clientName}</p>
                          <p><strong>WhatsApp:</strong> {booking.clientPhone}</p>
                          <p><strong>Address:</strong> {booking.address}</p>

                          <div className="mt-4 pt-2 border-t border-gray-200 space-y-2">
                              <div className="flex items-center gap-2">
                                  <strong className="w-16 text-sm">Groom:</strong>
                                  <input 
                                      type="text" 
                                      value={groomName} 
                                      onChange={e => setGroomName(e.target.value)}
                                      className="border border-gray-300 p-1 rounded w-full text-sm focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                                      placeholder="Groom Name"
                                  />
                              </div>
                              <div className="flex items-center gap-2">
                                  <strong className="w-16 text-sm">Bride:</strong>
                                  <input 
                                      type="text" 
                                      value={brideName} 
                                      onChange={e => setBrideName(e.target.value)}
                                      className="border border-gray-300 p-1 rounded w-full text-sm focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                                      placeholder="Bride Name"
                                  />
                              </div>
                          </div>
                      </div>
                       <div className="bg-gray-50 p-4 rounded">
                          <h3 className="font-bold text-gray-700 border-b pb-2 mb-2">Event Info</h3>
                          <p><strong>Main Date:</strong> {booking.bookingDate}</p>
                          {booking.holudDate && <p><strong>Holud:</strong> {booking.holudDate}</p>}
                          {booking.weddingDate && <p><strong>Wedding:</strong> {booking.weddingDate}</p>}
                          {booking.receptionDate && <p><strong>Reception:</strong> {booking.receptionDate}</p>}
                          {booking.otherEventDate && <p><strong>Other:</strong> {booking.otherEventDate}</p>}

                          <p className="mt-2"><strong>Location:</strong> {booking.eventLocation}</p>
                          {booking.packageName && <p className="mt-1 text-blue-700 font-semibold"><strong>Package:</strong> {booking.packageName}</p>}
                          <p><strong>Team:</strong> {booking.photographerCount} Photo, {booking.cinematographerCount} Cinema</p>
                          {booking.droneDuration && <p><strong>Drone:</strong> {booking.droneDuration}</p>}
                          
                          {booking.instantPhotoDelivery && (
                              <div className="mt-2 bg-purple-100 text-purple-800 p-2 rounded text-xs font-bold border border-purple-200 flex items-center gap-2">
                                  <span>⚡ Instant Photo Delivery Requested</span>
                              </div>
                          )}
                      </div>
                  </div>
                  <div className="space-y-4">
                      <div className="bg-yellow-50 p-4 rounded border border-yellow-200">
                          <h3 className="font-bold text-yellow-800 border-b border-yellow-200 pb-2 mb-2">Payment (Editable)</h3>
                          
                          <div className="space-y-2">
                              <div className="flex justify-between items-center">
                                  <span className="text-sm font-bold">Total:</span>
                                  <input 
                                      type="number" 
                                      value={totalPrice} 
                                      onChange={e => setTotalPrice(Number(e.target.value))}
                                      className="border border-gray-300 p-1 rounded w-32 text-right font-bold focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                                  />
                              </div>
                              <div className="flex justify-between items-center">
                                  <span className="text-sm font-bold text-green-600">Advance:</span>
                                  <input 
                                      type="number" 
                                      value={advancePayment} 
                                      onChange={e => setAdvancePayment(Number(e.target.value))}
                                      className="border border-gray-300 p-1 rounded w-32 text-right font-bold text-green-600 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                                  />
                              </div>
                              <div className="flex justify-between items-center border-t border-yellow-200 pt-2 mt-2">
                                  <span className="text-sm font-bold text-red-600">Due:</span>
                                  <span className="font-bold text-red-600">৳{dueAmount}</span>
                              </div>
                          </div>
                          
                          <p className="text-xs text-gray-500 mt-2">Method/Number: {booking.paymentMethodNumber}</p>
                      </div>
                      
                      <div className="border border-gray-200 p-4 rounded">
                          <h3 className="font-bold mb-2">Update Details & Payment</h3>
                          <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full border border-gray-300 p-2 rounded mb-2 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none">
                              <option value="pending">Pending</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="completed">Completed</option>
                              <option value="cancelled">Cancelled</option>
                          </select>
                          <button onClick={handleStatusUpdate} disabled={loading} className="w-full bg-black text-white py-2 rounded font-bold">Update Details & Payment</button>
                      </div>
                  </div>
                  
                  <div className="col-span-1 md:col-span-2 bg-blue-50 p-4 rounded border border-blue-100">
                      <h3 className="font-bold text-blue-800 mb-4">Deliverables & Gallery</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                              <label className="block text-xs font-bold mb-1">Photo Gallery Link</label>
                              <input className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={galleryLink} onChange={e => setGalleryLink(e.target.value)} placeholder="Google Drive Link" />
                          </div>
                          <div>
                              <label className="block text-xs font-bold mb-1">Photo Delivery Date</label>
                              <input type="date" className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={clientDeliveryDate} onChange={e => setClientDeliveryDate(e.target.value)} />
                          </div>
                           <div>
                              <label className="block text-xs font-bold mb-1">Video Gallery Link</label>
                              <input className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={videoGalleryLink} onChange={e => setVideoGalleryLink(e.target.value)} placeholder="Google Drive Link" />
                          </div>
                          <div>
                              <label className="block text-xs font-bold mb-1">Video Delivery Date</label>
                              <input type="date" className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={videoDeliveryDate} onChange={e => setVideoDeliveryDate(e.target.value)} />
                          </div>
                          <div className="col-span-1 md:col-span-2">
                              <label className="block text-xs font-bold mb-1 text-purple-800">Event PIN (For Guest Access)</label>
                              <input type="text" className="w-full border border-gray-300 p-2 rounded uppercase focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" value={eventPin} onChange={e => setEventPin(e.target.value)} placeholder="e.g. KARIM2026" />
                              <p className="text-xs text-gray-500 mt-1">Guests can use this PIN to view photos/videos without signing up.</p>
                          </div>
                      </div>
                      <button onClick={handleGalleryUpdate} disabled={loading} className="mt-4 bg-blue-600 text-white px-6 py-2 rounded font-bold">Save Deliverables Info</button>
                  </div>
              </div>
          </div>
      </div>
  );
};

const AssignmentDetailsModal = ({ assignment, onClose }: { assignment: WorkerAssignment, onClose: () => void }) => {
    const modalId = React.useMemo(() => Math.random().toString(36).substr(2, 9), []);
    const stateRef = React.useRef({ onClose });
    useEffect(() => {
        stateRef.current = { onClose };
    }, [onClose]);

    useEffect(() => {
        const onPopState = (e: PopStateEvent) => {
            if (e.state && e.state.id === modalId) return;
            stateRef.current.onClose();
        };
        
        window.history.pushState({ modal: 'assignmentDetails', id: modalId }, '');
        window.addEventListener('popstate', onPopState);
        
        return () => {
            window.removeEventListener('popstate', onPopState);
            if (window.history.state && window.history.state.id === modalId) {
                window.history.back();
            }
        };
    }, [modalId]);

    return (
        <div className="fixed inset-0 bg-black bg-opacity-75 z-50 flex items-center justify-center p-4 animate-[fadeIn_0.2s]">
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-6 border-b flex justify-between items-center sticky top-0 bg-white z-10">
                    <h2 className="text-2xl font-bold flex items-center gap-2"><Briefcase size={24}/> Assignment Details</h2>
                    <button onClick={onClose} className="hover:bg-gray-100 p-2 rounded-full"><X size={24}/></button>
                </div>
                
                <div className="p-6 space-y-6">
                    {/* Header Info */}
                    <div className="bg-gray-50 p-4 rounded border border-gray-200">
                        <h3 className="text-xl font-bold text-gray-800">{assignment.eventTitle}</h3>
                        <p className="text-gray-500 flex items-center gap-2 mt-1"><MapPin size={16}/> {assignment.eventLocation}</p>
                        <div className="flex gap-2 mt-3">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${assignment.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'}`}>
                                Status: {assignment.status}
                            </span>
                        </div>
                    </div>

                    {/* Couple Info */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-pink-50 p-4 rounded border border-pink-100">
                            <p className="text-xs font-bold text-pink-600 uppercase mb-1">Bride Name</p>
                            <p className="font-bold text-gray-800">{assignment.brideName || 'N/A'}</p>
                        </div>
                        <div className="bg-blue-50 p-4 rounded border border-blue-100">
                            <p className="text-xs font-bold text-blue-600 uppercase mb-1">Groom Name</p>
                            <p className="font-bold text-gray-800">{assignment.groomName || 'N/A'}</p>
                        </div>
                    </div>

                    {/* Schedule */}
                    <div className="border border-gray-200 rounded overflow-hidden">
                        <div className="bg-gray-100 p-3 font-bold text-sm text-gray-700 border-b">Event Schedule</div>
                        <div className="p-4 bg-white">
                            {assignment.eventSchedule && assignment.eventSchedule.some(s => s.date) ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {assignment.eventSchedule.filter(s => s.date).map((s, i) => (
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
                                        <p className="font-bold">{assignment.eventDate}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-gray-500">Time</p>
                                        <p className="font-bold">{assignment.eventTime || 'N/A'}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Financials */}
                    <div className="grid grid-cols-3 gap-4 text-center">
                        <div className="bg-gray-100 p-4 rounded">
                            <p className="text-xs font-bold text-gray-500 uppercase">Contract</p>
                            <p className="text-xl font-bold text-gray-800">৳{assignment.paymentAmount.toLocaleString()}</p>
                        </div>
                        <div className="bg-green-100 p-4 rounded">
                            <p className="text-xs font-bold text-green-600 uppercase">Paid</p>
                            <p className="text-xl font-bold text-green-700">৳{(assignment.paidAmount || 0).toLocaleString()}</p>
                        </div>
                        <div className="bg-red-100 p-4 rounded">
                            <p className="text-xs font-bold text-red-600 uppercase">Due</p>
                            <p className="text-xl font-bold text-red-700">৳{(assignment.paymentAmount - (assignment.paidAmount || 0)).toLocaleString()}</p>
                        </div>
                    </div>

                    {/* Delivery Info */}
                    <div className="bg-purple-50 p-4 rounded border border-purple-100 flex justify-between items-center">
                        <div>
                            <p className="text-xs font-bold text-purple-600 uppercase mb-1">File Delivery Deadline</p>
                            <p className="font-bold text-gray-800 flex items-center gap-2">
                                <Calendar size={16}/> {assignment.fileDeliveryDate || 'Not Set'}
                            </p>
                            {assignment.deliveryTime && <p className="text-xs text-blue-600 font-bold mt-1">Time: {assignment.deliveryTime}</p>}
                        </div>
                        <div className="text-right">
                            <p className="text-xs font-bold text-purple-600 uppercase mb-1">Status</p>
                            <span className={`px-3 py-1 rounded text-xs font-bold uppercase ${assignment.fileStatus === 'completed' ? 'bg-green-500 text-white' : 'bg-yellow-400 text-black'}`}>
                                {assignment.fileStatus || 'Pending'}
                            </span>
                        </div>
                    </div>
                </div>
                
                <div className="p-4 border-t bg-gray-50 text-right">
                    <button onClick={onClose} className="bg-black text-white px-6 py-2 rounded font-bold hover:bg-gray-800">Close</button>
                </div>
            </div>
        </div>
    );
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
    const [availableMonths, setAvailableMonths] = useState<string[]>([]);

    useEffect(() => {
        const load = async () => {
            const bookings = await StorageService.fetchBookings();
            const assignments = await StorageService.fetchAssignments();
            const users = await StorageService.fetchUsers();
            
            setAllBookings(bookings);
            setAllAssignments(assignments);
            setAllUsers(users);

            const months = new Set<string>();
            bookings.forEach(b => {
                const eventDates = [b.holudDate, b.weddingDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                const dates = eventDates.length > 0 ? eventDates : [b.bookingDate].filter(Boolean);
                dates.forEach(d => {
                    if (d) {
                        const match = d.match(/^\d{4}-\d{2}/);
                        if (match) months.add(match[0]);
                    }
                });
            });
            assignments.forEach(a => {
                const dates = a.eventSchedule && a.eventSchedule.some(s => s.date)
                    ? a.eventSchedule.map(s => s.date).filter(Boolean)
                    : [a.eventDate].filter(Boolean);
                dates.forEach(d => {
                    if (d) {
                        const match = d.match(/^\d{4}-\d{2}/);
                        if (match) months.add(match[0]);
                    }
                });
            });
            setAvailableMonths(Array.from(months).sort().reverse());
            
            setLoading(false);
        };
        load();
    }, []);

    const filteredBookings = useMemo(() => {
        return selectedMonth === 'all' 
            ? allBookings 
            : allBookings.filter(b => {
                const eventDates = [b.holudDate, b.weddingDate, b.receptionDate, b.otherEventDate].filter(Boolean);
                const dates = eventDates.length > 0 ? eventDates : [b.bookingDate].filter(Boolean);
                return dates.some(d => d && d.startsWith(selectedMonth));
            });
    }, [allBookings, selectedMonth]);

    const filteredAssignments = useMemo(() => {
        return selectedMonth === 'all'
            ? allAssignments
            : allAssignments.filter(a => {
                const dates = a.eventSchedule && a.eventSchedule.some(s => s.date)
                    ? a.eventSchedule.map(s => s.date).filter(Boolean)
                    : [a.eventDate].filter(Boolean);
                return dates.some(d => d && d.startsWith(selectedMonth));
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
            if (!cStats[b.clientId]) {
                const client = allUsers.find(u => u.id === b.clientId);
                cStats[b.clientId] = {
                    id: b.clientId,
                    name: client ? client.name : 'Unknown Client',
                    phone: client ? client.phone : '',
                    totalContract: 0,
                    paid: 0,
                    due: 0,
                    bookingsCount: 0
                };
            }
            cStats[b.clientId].totalContract += b.totalPrice;
            cStats[b.clientId].paid += (b.totalPrice - b.dueAmount);
            cStats[b.clientId].due += b.dueAmount;
            cStats[b.clientId].bookingsCount += 1;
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
                    totalContract: 0,
                    paid: 0,
                    due: 0,
                    assignmentsCount: 0
                };
            }
            wStats[a.workerId].totalContract += a.paymentAmount;
            wStats[a.workerId].paid += (a.paidAmount || 0);
            wStats[a.workerId].due += (a.paymentAmount - (a.paidAmount || 0));
            wStats[a.workerId].assignmentsCount += 1;
        });
        setWorkerStats(Object.values(wStats).sort((a: any, b: any) => b.due - a.due));

    }, [filteredBookings, filteredAssignments, allUsers, loading]);

    if (loading) return <div>Loading Accounts...</div>;

    // --- Detail Views ---

    if (selectedClient) {
        const clientBookings = filteredBookings.filter(b => b.clientId === selectedClient.id);
        return (
            <div className="space-y-6 animate-[fadeIn_0.3s]">
                <button onClick={() => setSelectedClient(null)} className="flex items-center gap-2 text-gray-600 hover:text-black font-bold mb-4">
                    <ChevronLeft size={20}/> Back to Accounts
                </button>
                
                <div className="bg-white p-6 rounded-lg shadow border-l-4 border-blue-500">
                    <h2 className="text-2xl font-bold flex items-center gap-2"><UserIcon size={24}/> {selectedClient.name}</h2>
                    <p className="text-gray-500">{selectedClient.phone}</p>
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
                                    <td className="p-4 text-sm">{b.bookingDate}</td>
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
                    <p className="text-gray-500 uppercase text-xs font-bold bg-gray-100 inline-block px-2 py-1 rounded mt-1">{selectedWorker.role}</p>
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
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold">Accounts Overview</h2>
                <div className="flex items-center gap-2">
                    <label className="text-sm font-bold text-gray-600">Filter by Month:</label>
                    <select 
                        value={selectedMonth} 
                        onChange={(e) => setSelectedMonth(e.target.value)}
                        className="border border-gray-300 rounded-md p-2 text-sm font-bold focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none"
                    >
                        <option value="all">All Time</option>
                        {availableMonths.map(m => (
                            <option key={m} value={m}>{new Date(m + '-01').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</option>
                        ))}
                    </select>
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
                                <th className="p-4 text-center">Bookings</th>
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
                                        <p className="text-xs text-gray-500">{c.phone}</p>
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
                                        <p className="text-xs text-gray-500 uppercase bg-gray-100 px-2 py-0.5 rounded inline-block border border-gray-200">{w.role}</p>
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

const ClientDashboard = ({ user, currentView, onChangeView, onUpdateUser }: any) => {
    const [bookings, setBookings] = useState<BookingData[]>([]);
    const [otherEvents, setOtherEvents] = useState<BookingData[]>([]);
    const [openGalleryUrl, setOpenGalleryUrl] = useState<string | null>(null);
    const [galleryTitle, setGalleryTitle] = useState<string>('');
    const [eventPins, setEventPins] = useState<Record<string, string>>({});
    const [unlockedEvents, setUnlockedEvents] = useState<Record<string, boolean>>({});
    const [pinErrors, setPinErrors] = useState<Record<string, string>>({});
    const [galleryTab, setGalleryTab] = useState<'my-events' | 'other-events'>('my-events');
    
    useEffect(() => {
        console.log("ClientDashboard rendered. currentView:", currentView, "openGalleryUrl:", openGalleryUrl);
    });

    useEffect(() => {
        if (currentView === 'my-bookings' || currentView === 'gallery' || currentView === 'invoice') {
            StorageService.fetchBookings().then(all => {
                setBookings(all.filter(b => b.clientId === user.id));
                const publicEvents = all.filter(b => 
                    b.clientId !== user.id && 
                    (b.galleryLink || b.videoGalleryLink)
                );
                setOtherEvents(publicEvents);
            });
        }
    }, [currentView, user.id]);

    useEffect(() => {
        // Request notification permission
        if ('Notification' in window && Notification.permission !== 'granted' && Notification.permission !== 'denied') {
            Notification.requestPermission();
        }

        // Setup real-time listener for this user's bookings
        const channel = supabase
            .channel('public:bookings')
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'bookings',
                    filter: `client_id=eq.${user.id}`
                },
                (payload) => {
                    const newBooking = payload.new;
                    const oldBooking = payload.old;
                    
                    // Check if status changed
                    if (newBooking.status !== oldBooking.status) {
                        if ('Notification' in window && Notification.permission === 'granted') {
                            new Notification('Booking Update', {
                                body: `Your booking status is now: ${newBooking.status}`,
                            });
                        }
                    }
                    
                    // Check if gallery link was added
                    if (newBooking.gallery_link !== oldBooking.gallery_link && newBooking.gallery_link) {
                        if ('Notification' in window && Notification.permission === 'granted') {
                            new Notification('Photos Ready!', {
                                body: `Your event photos are now available in the gallery.`,
                            });
                        }
                    }

                    // Refresh bookings list
                    StorageService.fetchBookings().then(all => {
                        setBookings(all.filter(b => b.clientId === user.id));
                    });
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user.id]);

    const [selectedPackage, setSelectedPackage] = useState<string | undefined>();

    if (currentView === 'packages') {
        return <PackagesView onBookPackage={(pkgName) => {
            setSelectedPackage(pkgName);
            onChangeView('book');
        }} />;
    }

    if (currentView === 'book') {
        return <BookingForm user={user} onSuccess={() => onChangeView('my-bookings')} selectedPackage={selectedPackage} />;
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
                    bookings.map(b => (
                        <div key={b.id} className="bg-white p-6 rounded shadow border-l-4 border-yellow-400">
                             <div className="flex justify-between items-start">
                                 <div>
                                     <h3 className="font-bold text-xl">{b.eventLocation}</h3>
                                     <p className="text-gray-500 text-sm">{b.bookingDate}</p>
                                     {b.packageName && <p className="text-blue-600 text-sm font-semibold mt-1">{b.packageName}</p>}
                                 </div>
                                 <span className="bg-yellow-100 text-yellow-800 px-3 py-1 rounded-full text-xs font-bold uppercase">{b.status}</span>
                             </div>
                             <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                                 <div>
                                     <p className="text-gray-500">Total Price</p>
                                     <p className="font-bold">৳{b.totalPrice}</p>
                                 </div>
                                 <div>
                                     <p className="text-gray-500">Due Amount</p>
                                     <p className="font-bold text-red-600">৳{b.dueAmount}</p>
                                 </div>
                             </div>
                        </div>
                    ))
                )}
            </div>
        );
    }

    if (currentView === 'invoice') {
        return (
            <div className="space-y-8 animate-[fadeIn_0.3s]">
                <h2 className="text-2xl font-bold mb-4 flex items-center gap-2"><FileText /> My Invoices</h2>
                {bookings.length === 0 ? (
                    <div className="text-center py-10 bg-white rounded shadow">
                        <p className="text-gray-500 mb-4">No invoices found.</p>
                    </div>
                ) : (
                    bookings.map(b => (
                        <div key={b.id} className="bg-white p-8 rounded-lg shadow-lg border border-gray-200 print:shadow-none print:border-none mb-8">
                            {/* Invoice Header */}
                            <div className="flex justify-between items-start border-b pb-6 mb-6">
                                <div>
                                    <h1 className="text-3xl font-bold font-['Hind_Siliguri'] text-gray-900">চিত্রবর্ণ - Chitroborno</h1>
                                    <p className="text-gray-500 text-sm mt-1">Capture Your Moments</p>
                                    <div className="mt-4 text-sm text-gray-600">
                                        <p><strong>Invoice #:</strong> INV-{b.id.slice(0, 8).toUpperCase()}</p>
                                        <p><strong>Date:</strong> {new Date(b.submissionDate).toLocaleDateString()}</p>
                                        <p><strong>Status:</strong> <span className="uppercase font-bold">{b.status}</span></p>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <h3 className="text-xl font-bold text-gray-800">Invoice To:</h3>
                                    <p className="text-gray-600 font-bold text-lg">{b.clientName}</p>
                                    <p className="text-gray-500">{b.clientPhone}</p>
                                    <p className="text-gray-500 max-w-xs ml-auto">{b.address}</p>
                                </div>
                            </div>

                            {/* Event Details Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                                <div>
                                    <h4 className="font-bold text-gray-700 border-b pb-2 mb-3 uppercase text-xs tracking-wider">Event Schedule</h4>
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between"><span>Main Event:</span> <span className="font-medium">{b.bookingDate}</span></div>
                                        {b.holudDate && <div className="flex justify-between"><span>Holud:</span> <span className="font-medium">{b.holudDate}</span></div>}
                                        {b.weddingDate && <div className="flex justify-between"><span>Wedding:</span> <span className="font-medium">{b.weddingDate}</span></div>}
                                        {b.receptionDate && <div className="flex justify-between"><span>Reception:</span> <span className="font-medium">{b.receptionDate}</span></div>}
                                        {b.otherEventDate && <div className="flex justify-between"><span>Other:</span> <span className="font-medium">{b.otherEventDate}</span></div>}
                                    </div>
                                </div>
                                <div>
                                    <h4 className="font-bold text-gray-700 border-b pb-2 mb-3 uppercase text-xs tracking-wider">Event Details</h4>
                                    <div className="space-y-2 text-sm">
                                        <div className="flex justify-between"><span>Location:</span> <span className="font-medium text-right">{b.eventLocation}</span></div>
                                        {b.packageName && <div className="flex justify-between"><span>Package:</span> <span className="font-medium text-blue-700">{b.packageName}</span></div>}
                                        <div className="flex justify-between"><span>Groom:</span> <span className="font-medium">{b.groomName || '-'}</span></div>
                                        <div className="flex justify-between"><span>Bride:</span> <span className="font-medium">{b.brideName || '-'}</span></div>
                                    </div>
                                </div>
                            </div>

                            {/* Services Table */}
                            <div className="mb-8">
                                <h4 className="font-bold text-gray-700 border-b pb-2 mb-3 uppercase text-xs tracking-wider">Services Booked</h4>
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-50 text-gray-600 font-bold uppercase text-xs">
                                        <tr>
                                            <th className="p-3">Service</th>
                                            <th className="p-3 text-right">Quantity / Duration</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {b.photographerCount && (
                                            <tr>
                                                <td className="p-3">Senior Photographers</td>
                                                <td className="p-3 text-right">{b.photographerCount}</td>
                                            </tr>
                                        )}
                                        {b.cinematographerCount && (
                                            <tr>
                                                <td className="p-3">Cinematographers</td>
                                                <td className="p-3 text-right">{b.cinematographerCount}</td>
                                            </tr>
                                        )}
                                        {b.droneDuration && (
                                            <tr>
                                                <td className="p-3">Drone Coverage</td>
                                                <td className="p-3 text-right">{b.droneDuration}</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Payment Summary */}
                            <div className="bg-gray-50 p-6 rounded-lg border border-gray-100">
                                <h4 className="font-bold text-gray-800 mb-4 text-lg">Payment Summary</h4>
                                <div className="space-y-3">
                                    <div className="flex justify-between text-gray-600">
                                        <span>Total Amount</span>
                                        <span className="font-bold text-gray-900">৳{b.totalPrice}</span>
                                    </div>
                                    <div className="flex justify-between text-green-600">
                                        <span>Advance Paid</span>
                                        <span className="font-bold">- ৳{b.advancePayment}</span>
                                    </div>
                                    <div className="border-t border-gray-300 pt-3 flex justify-between text-xl font-bold">
                                        <span>Due Amount</span>
                                        <span className="text-red-600">৳{b.dueAmount}</span>
                                    </div>
                                </div>
                                <div className="mt-4 text-xs text-gray-500 text-right">
                                    <p>Payment Method: {b.paymentMethodNumber}</p>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="mt-8 text-center text-gray-500 text-xs border-t pt-4">
                                <p>Thank you for choosing Chitroborno. We look forward to capturing your special moments.</p>
                                <p className="mt-1">Contact: 01779491166 | Facebook: fb.com/chitroborno</p>
                            </div>
                            
                            <div className="mt-6 text-center print:hidden">
                                <button onClick={() => window.print()} className="bg-gray-800 text-white px-6 py-2 rounded shadow hover:bg-gray-700 transition flex items-center gap-2 mx-auto">
                                    <FileText size={16}/> Print Invoice
                                </button>
                            </div>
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
                                    return (
                                        <div key={b.id} className="bg-white p-6 rounded-xl shadow-md border border-gray-100 hover:shadow-lg transition-shadow">
                                            <div className="flex items-center justify-center w-12 h-12 bg-yellow-100 text-yellow-600 rounded-full mb-4">
                                                <Heart size={24} />
                                            </div>
                                            <h3 className="font-bold text-xl text-gray-800 mb-1">
                                                {b.groomName && b.brideName ? `${b.groomName} & ${b.brideName}` : b.eventLocation || 'Wedding Event'}
                                            </h3>
                                            <p className="text-sm text-gray-500 mb-4 flex items-center gap-1"><Calendar size={14}/> {b.bookingDate}</p>
                                            
                                            {!isUnlocked ? (
                                                <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col gap-2">
                                                    <p className="text-xs text-gray-500 mb-1">Enter PIN to unlock gallery</p>
                                                    <div className="flex gap-2">
                                                        <input 
                                                            type="text" 
                                                            placeholder="Event PIN"
                                                            className="flex-1 border border-gray-300 p-2 rounded text-sm uppercase outline-none focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500"
                                                            value={eventPins[b.id] || ''}
                                                            onChange={e => setEventPins({...eventPins, [b.id]: e.target.value})}
                                                        />
                                                        <button 
                                                            className="bg-black text-white px-3 py-2 rounded text-sm font-bold hover:bg-gray-800 transition"
                                                            onClick={() => {
                                                                const enteredPin = eventPins[b.id]?.trim().toUpperCase();
                                                                if (enteredPin === b.eventPin?.toUpperCase()) {
                                                                    setUnlockedEvents({...unlockedEvents, [b.id]: true});
                                                                    setPinErrors({...pinErrors, [b.id]: ''});
                                                                } else {
                                                                    setPinErrors({...pinErrors, [b.id]: 'Invalid PIN'});
                                                                }
                                                            }}
                                                        >
                                                            Unlock
                                                        </button>
                                                    </div>
                                                    {pinErrors[b.id] && <p className="text-red-500 text-xs">{pinErrors[b.id]}</p>}
                                                </div>
                                            ) : (
                                                <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-gray-100">
                                                    {b.galleryLink && (
                                                        <button 
                                                            onClick={() => {
                                                                setGalleryTitle(`${b.groomName} & ${b.brideName} - Photos`);
                                                                setOpenGalleryUrl(b.galleryLink || '');
                                                            }} 
                                                            className="w-full flex items-center justify-center gap-2 bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-gray-800 transition"
                                                        >
                                                            <ImageIcon size={16}/> View Photos
                                                        </button>
                                                    )}
                                                    {b.videoGalleryLink && (
                                                        <button 
                                                            onClick={() => {
                                                                setGalleryTitle(`${b.groomName} & ${b.brideName} - Videos`);
                                                                setOpenGalleryUrl(b.videoGalleryLink || '');
                                                            }} 
                                                            className="w-full flex items-center justify-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-red-700 transition"
                                                        >
                                                            <Video size={16}/> Watch Video
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
                 
                 {openGalleryUrl && (
                     <DriveGallery 
                         folderUrl={openGalleryUrl} 
                         title={galleryTitle}
                         onClose={() => setOpenGalleryUrl(null)} 
                     />
                 )}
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
        const all = await StorageService.fetchAssignments();
        setAssignments(all.filter(a => a.workerId === worker.id));
        setLoading(false);
    };

    useEffect(() => { loadAssignments(); }, [worker.id]);

    const stateRef = React.useRef({ showForm, onBack });
    useEffect(() => {
        stateRef.current = { showForm, onBack };
    }, [showForm, onBack]);

    useEffect(() => {
        const onPopState = () => {
            const { showForm, onBack } = stateRef.current;
            if (showForm) {
                setShowForm(false);
                window.history.pushState({ view: 'workerAssignments' }, '');
            } else {
                onBack();
            }
        };
        window.history.pushState({ view: 'workerAssignments' }, '');
        window.addEventListener('popstate', onPopState);
        return () => {
            window.removeEventListener('popstate', onPopState);
            if (window.history.state && window.history.state.view === 'workerAssignments') {
                window.history.back();
            }
        };
    }, []);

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
        if (!confirm(`Clear due amount (৳${assignment.paymentAmount - assignment.paidAmount}) for ${assignment.eventTitle}?`)) return;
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
        if(!confirm("Delete this assignment?")) return;
        setProcessingId(id);
        try {
            await StorageService.deleteAssignment(id);
            await loadAssignments();
        } catch (e: any) {
            console.error(e);
            alert(`Failed to delete. Error: ${e.message || 'Unknown error'}. Please run the Database Fix.`);
        } finally {
            setProcessingId(null);
        }
    };

    return (
        <div className="bg-white rounded-lg shadow-lg p-6 min-h-[50vh] animate-[fadeIn_0.3s]">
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

            {showForm && (
                <div className="bg-gray-50 p-5 rounded-lg mb-8 border border-gray-200 shadow-inner">
                    <h3 className="font-bold mb-4 text-gray-800 flex items-center gap-2"><Plus size={18}/> Create New Task / Assignment</h3>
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
                    <button onClick={handleSave} className="mt-4 bg-green-600 text-white px-6 py-3 rounded font-bold w-full hover:bg-green-700 transition shadow">{newAssign.id ? 'Update Task' : 'Save & Assign Task'}</button>
                </div>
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
                                <tr key={a.id} className="hover:bg-gray-50 transition">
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
                                        <div className="flex flex-col gap-2">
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
    const [assignments, setAssignments] = useState<WorkerAssignment[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewAssignment, setViewAssignment] = useState<WorkerAssignment | null>(null);

    useEffect(() => {
        const load = async () => {
            const all = await StorageService.fetchAssignments();
            setAssignments(all.filter(a => a.workerId === user.id));
            setLoading(false);
        };
        load();
    }, [user.id]);

    const totalContract = assignments.reduce((sum, a) => sum + (a.paymentAmount || 0), 0);
    const totalPaid = assignments.reduce((sum, a) => sum + (a.paidAmount || 0), 0);
    const totalDue = Math.max(0, totalContract - totalPaid);

    if (loading) return <div className="p-10 text-center">Loading accounts...</div>;

    return (
        <div className="space-y-6 animate-[fadeIn_0.3s]">
            {viewAssignment && <AssignmentDetailsModal assignment={viewAssignment} onClose={() => setViewAssignment(null)} />}
            
            <div className="bg-gray-900 text-white p-6 rounded-lg shadow-lg">
                <h2 className="text-2xl font-bold flex items-center gap-2"><Calculator size={24}/> Accounts & Payments</h2>
                <p className="text-gray-400 text-sm mt-1">Financial summary and delivery status</p>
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
                    <span className="text-xs text-gray-400 italic">Click on a row to view full details</span>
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
                            {assignments.map(a => (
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
                            {assignments.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-gray-500">No assignment history found.</td></tr>}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const WorkerDashboard = ({ user, view, onCloseSettings, onUpdateUser }: any) => {
    const [assignments, setAssignments] = useState<WorkerAssignment[]>([]);
    
    useEffect(() => {
        const load = async () => {
            const all = await StorageService.fetchAssignments();
            setAssignments(all.filter(a => a.workerId === user.id));
        };
        if (view === 'assignments' || view === 'accounts') load();
    }, [view, user.id]);

    if (view === 'accounts') {
        return <WorkerAccounts user={user} />;
    }

    if (view === 'settings') {
        return <ProfileSettings user={user} onUpdateUser={onUpdateUser} onClose={onCloseSettings} />;
    }

    return (
        <div className="space-y-6">
            <div className="bg-gray-900 text-white p-6 rounded-lg shadow-lg">
                <h1 className="text-2xl font-bold mb-1">Hello, {user.name}</h1>
                <p className="text-gray-400 uppercase text-sm font-bold">{user.role}</p>
            </div>

            <h3 className="font-bold text-lg text-gray-800 border-b pb-2">Your Assignments</h3>
            
            {assignments.length === 0 ? <p className="text-gray-500 py-4">No assignments currently.</p> : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {assignments.map(a => (
                         <div key={a.id} className="bg-white p-5 rounded-lg shadow border border-gray-100 flex flex-col h-full hover:shadow-md transition">
                             <div className="flex justify-between items-start mb-3 border-b pb-2">
                                 <h4 className="font-bold text-lg text-gray-800">{a.eventTitle}</h4>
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
  const [selectedBooking, setSelectedBooking] = useState<BookingData|null>(null);
  const [selectedWorker, setSelectedWorker] = useState<User|null>(null);
  const [showBookingForm, setShowBookingForm] = useState(false);

  const bookingFormModalId = useMemo(() => Math.random().toString(36).substr(2, 9), []);
  useEffect(() => {
    if (!showBookingForm) return;
    const onPopState = (e: PopStateEvent) => {
      if (e.state && e.state.id === bookingFormModalId) return;
      setShowBookingForm(false);
    };
    window.history.pushState({ modal: 'adminBookingForm', id: bookingFormModalId }, '');
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (window.history.state && window.history.state.id === bookingFormModalId) {
        window.history.back();
      }
    };
  }, [showBookingForm, bookingFormModalId]);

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
     } catch(e) { console.error("Refresh failed", e); }
  };
  useEffect(() => { refresh(); }, [view]);

  if (view === 'accounts') return <AccountsDashboard />;
  if (view === 'packages') return <PackagesManager />;
  if (view === 'workers' && selectedWorker) return <WorkerAssignmentsManager worker={selectedWorker} onBack={handleCloseWorkerDetails} />;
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
                console.log("AdminDashboard: Updating booking status:", updatedBooking);
                await StorageService.updateBooking(updatedBooking); 
                await refresh(); 
                setSelectedBooking(null); 
            } catch (error: any) {
                console.error("AdminDashboard: Update status failed:", error);
                throw error;
            }
        }} 
        onUpdateGallery={async (updatedBooking: BookingData) => { 
            try {
                console.log("AdminDashboard: Updating booking gallery:", updatedBooking);
                await StorageService.updateBooking(updatedBooking); 
                await refresh();
                setSelectedBooking(updatedBooking);
            } catch (error: any) {
                console.error("AdminDashboard: Update gallery failed:", error);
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
          
          {showBookingForm && (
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
              </div>
          )}

          {view === 'calendar' && (
              <CalendarView bookings={bookings} onSelectBooking={(b) => {
                  console.log("AdminDashboard: Calendar booking selected:", b);
                  setSelectedBooking(b);
              }} />
          )}
          
          {view === 'bookings' && (
              <div className="grid gap-3">
                  {bookings.map(b => (
                      <div key={b.id} onClick={() => {
                          console.log("AdminDashboard: Booking list item clicked:", b);
                          setSelectedBooking(b);
                      }} className="bg-white p-4 rounded shadow cursor-pointer hover:bg-gray-50 transition border-l-4 border-transparent hover:border-yellow-400">
                          <div className="flex justify-between">
                              <div className="flex flex-col">
                                  <span className="font-bold text-lg">{b.clientName}</span>
                                  {(b.brideName || b.groomName) && (
                                      <span className="text-sm text-pink-600 font-semibold flex items-center gap-1 mt-1">
                                          <Heart size={12} /> {b.brideName} & {b.groomName}
                                      </span>
                                  )}
                              </div>
                              <span className={`text-xs px-2 py-1 rounded font-bold uppercase h-fit ${b.status === 'confirmed' ? 'bg-green-100 text-green-700' : b.status === 'cancelled' ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'}`}>{b.status}</span>
                          </div>
                          <p className="text-sm text-gray-500 mt-2">{b.bookingDate} • {b.eventLocation}</p>
                          {b.packageName && <p className="text-xs text-blue-600 font-semibold mt-1">{b.packageName}</p>}
                      </div>
                  ))}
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
                                      <p className="flex items-center gap-1"><Phone size={12}/> {w.phone || 'No WhatsApp'}</p>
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
                                      <p className="flex items-center gap-1"><Phone size={12}/> {c.phone || 'No WhatsApp'}</p>
                                  </div>
                              </div>
                          </div>
                      </div>
                  ))}
              </div>
          )}

          {renderBookingDetailsModal()}
      </div>
  );
};

const App = () => {
  const [user, setUser] = useState<User | null>(null);
  const [currentView, setCurrentView] = useState('book'); // Default view
  const [loading, setLoading] = useState(true);
  const [guestBooking, setGuestBooking] = useState<BookingData | null>(null);

  // PWA Install Prompt Logic
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallPopup, setShowInstallPopup] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Detect iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Show popup when the event fires
      setShowInstallPopup(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // For iOS, show the popup after a delay since there's no event
    if (isIOSDevice) {
      const storedCount = parseInt(localStorage.getItem('pwa_prompt_count') || '0');
      const lastPromptTime = parseInt(localStorage.getItem('pwa_last_prompt_time') || '0');
      const now = Date.now();
      
      if (storedCount < 3 && (now - lastPromptTime > 60000)) {
        const timer = setTimeout(() => {
          setShowInstallPopup(true);
          localStorage.setItem('pwa_prompt_count', (storedCount + 1).toString());
          localStorage.setItem('pwa_last_prompt_time', now.toString());
        }, 8000); // Show after 8 seconds for iOS
        return () => clearTimeout(timer);
      }
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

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
      alert("To add to Home Screen:\n1. Open Browser Menu (3 dots or Share)\n2. Select 'Add to Home Screen' / 'Install App'");
      setShowInstallPopup(false);
    }
  };

  useEffect(() => {
    // Check local storage or supabase session on mount
    const checkSession = async () => {
        // Safety timeout to prevent infinite loading if Supabase hangs
        const timeout = setTimeout(() => {
            setLoading(false);
        }, 5000);

        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                 const profile = await StorageService.getUser(session.user.id);
                 if (profile) {
                     setUser(profile);
                     // Set default view based on role
                     if (profile.role === UserRole.ADMIN) setCurrentView('bookings');
                     else if (isWorker(profile.role)) setCurrentView('assignments');
                     else setCurrentView('my-bookings');
                 }
            }
        } catch (e) {
            console.error("Session check failed", e);
        } finally {
            clearTimeout(timeout);
            setLoading(false);
        }
    };
    checkSession();
  }, []);

  const handleLogin = (loggedInUser: User) => {
      setUser(loggedInUser);
      if (loggedInUser.role === UserRole.ADMIN) setCurrentView('bookings');
      else if (isWorker(loggedInUser.role)) setCurrentView('assignments');
      else setCurrentView('my-bookings');
  };

  const handleLogout = async () => {
      await supabase.auth.signOut();
      setUser(null);
      setGuestBooking(null);
      setCurrentView('login');
  };

  const renderInstallPopup = () => {
    if (!showInstallPopup) return null;
    return (
      <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 bg-white rounded-xl shadow-2xl border-2 border-yellow-500 p-5 z-[100] animate-[bounceIn_0.5s]">
        <div className="flex justify-between items-start mb-3">
          <div className="bg-yellow-100 p-2 rounded-lg">
            <Smartphone className="text-yellow-600" size={24} />
          </div>
          <button onClick={() => setShowInstallPopup(false)} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>
        <h3 className="font-bold text-gray-900 text-lg mb-2">Install App</h3>
        
        {isIOS ? (
          <div className="space-y-3 mb-4">
            <p className="text-sm text-gray-600 font-['Hind_Siliguri']">আইফোনে হোম স্ক্রিনে অ্যাড করতে:</p>
            <div className="bg-gray-50 p-3 rounded-lg text-xs space-y-2 text-gray-700">
              <div className="flex items-center gap-2">
                <span className="bg-yellow-500 text-white w-5 h-5 rounded-full flex items-center justify-center font-bold">১</span>
                <span>নিচের <span className="font-bold">Share</span> বাটনে ক্লিক করুন</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="bg-yellow-500 text-white w-5 h-5 rounded-full flex items-center justify-center font-bold">২</span>
                <span>নিচে স্ক্রল করে <span className="font-bold">'Add to Home Screen'</span> সিলেক্ট করুন</span>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-gray-600 mb-4 font-['Hind_Siliguri']">সহজেই অ্যাপটি ব্যবহার করতে আপনার হোম স্ক্রিনে অ্যাড করে নিন।</p>
        )}

        <div className="flex gap-2">
          {!isIOS && (
            <button 
              onClick={handleInstallClick}
              className="flex-1 bg-black text-white py-2 rounded-lg font-bold text-sm hover:bg-gray-800 transition flex items-center justify-center gap-2"
            >
              <DownloadCloud size={16} /> Install App
            </button>
          )}
          <button 
            onClick={() => setShowInstallPopup(false)}
            className={`flex-1 py-2 font-bold text-sm rounded-lg transition ${isIOS ? 'bg-black text-white hover:bg-gray-800' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            {isIOS ? 'Got it' : 'Later'}
          </button>
        </div>
      </div>
    );
  };

  if (loading) return <div className="flex h-screen items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-black"></div></div>;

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

export default App;