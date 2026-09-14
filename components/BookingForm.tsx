import React, { useState } from 'react';
import { BookingData, User } from '../types';
import { StorageService } from '../services/storageService';
import { ChevronDown, ChevronUp, AlertCircle, Sparkles, Building2, User as UserIcon, Cake, Gem, Heart, Camera } from 'lucide-react';

interface Props {
  user: User;
  onSuccess: () => void;
  selectedPackage?: string;
}

const EVENT_TYPE_OPTIONS = [
  { id: 'wedding', label: 'Wedding', icon: '💍', desc: 'Ceremony, Reception & Haldi' },
  { id: 'corporate', label: 'Corporate Event', icon: '🏢', desc: 'Seminars, AGMs & Business Events' },
  { id: 'portrait', label: 'Portrait Shoot', icon: '📸', desc: 'Solo, Couple & Fashion Modeling' },
  { id: 'birthday', label: 'Birthday & Rice', icon: '🎂', desc: 'Birthdays & Rice Ceremonies' },
  { id: 'engagement', label: 'Engagement', icon: '🤝', desc: 'Ring Ceremonies & Family Gatherings' },
  { id: 'others', label: 'Others Event', icon: '✨', desc: 'Any other special occasion' },
];

const BookingForm: React.FC<Props> = ({ user, onSuccess, selectedPackage }) => {
  const today = new Date().toISOString().split('T')[0];

  const initialFormState = {
    clientName: user.role === 'admin' ? '' : (user.name || ''),
    clientPhone: user.role === 'admin' ? '' : (user.phone || ''),
    address: '',
    eventType: 'wedding' as 'wedding' | 'corporate' | 'portrait' | 'birthday' | 'engagement' | 'others',
    companyName: '',
    coordinatorName: '',
    personName: '',
    shootType: '',
    preferredSlot: '',
    birthdayPerson: '',
    birthdayAge: '',
    bookingDate: today,
    groomName: '',
    brideName: '',
    holudDate: '',
    weddingDate: '',
    receptionDate: '',
    otherEventDate: '',
    eventLocation: '',
    photographerCount: '',
    cinematographerCount: '',
    droneDuration: '',
    totalPrice: '' as number | string,
    advancePayment: '' as number | string,
    paymentMethodNumber: '',
    dueAmount: 0,
    instantPhotoDelivery: false,
    needsAlbum: false,
    needsPendrive: false,
    status: 'pending' as 'pending' | 'confirmed' | 'completed' | 'cancelled',
    packageName: selectedPackage || '',
    coverPhotoUrl: '',
    extraDates: [] as { title: string, date: string }[],
  };

  const [formData, setFormData] = useState(initialFormState);
  const [isTermsOpen, setIsTermsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Safe number converter
  const parseNumber = (value: string | number) => {
      const num = Number(value);
      return isNaN(num) ? 0 : num;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    
    setFormData(prev => {
      const newData = { ...prev, [name]: value };
      
      // Auto calculate due immediately
      if (name === 'totalPrice' || name === 'advancePayment') {
         const total = name === 'totalPrice' ? parseNumber(value) : parseNumber(prev.totalPrice);
         const adv = name === 'advancePayment' ? parseNumber(value) : parseNumber(prev.advancePayment);
         newData.dueAmount = Math.max(0, total - adv);
      }
      
      return newData;
    });
  };

  const handleInstantDeliveryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const isChecked = e.target.checked;
      setFormData(prev => {
          let currentTotal = parseNumber(prev.totalPrice);
          // If checking, add 2000. If unchecking, subtract 2000.
          let newTotal = isChecked ? currentTotal + 2000 : Math.max(0, currentTotal - 2000);
          
          return {
              ...prev,
              instantPhotoDelivery: isChecked,
              totalPrice: newTotal,
              dueAmount: Math.max(0, newTotal - parseNumber(prev.advancePayment))
          };
      });
  };

  const addExtraDate = () => {
    setFormData(prev => ({
      ...prev,
      extraDates: [...prev.extraDates, { title: '', date: '' }]
    }));
  };

  const removeExtraDate = (index: number) => {
    setFormData(prev => ({
      ...prev,
      extraDates: prev.extraDates.filter((_, i) => i !== index)
    }));
  };

  const handleExtraDateChange = (index: number, field: 'title' | 'date', value: string) => {
    setFormData(prev => {
      const newDates = [...prev.extraDates];
      newDates[index] = { ...newDates[index], [field]: value };
      return { ...prev, extraDates: newDates };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage(null);
    
    // 1. Validation
    const total = parseNumber(formData.totalPrice);
    if (total <= 0) {
        setErrorMessage("Please enter a valid Total Price (Example: 5000)");
        setLoading(false);
        window.scrollTo(0, 0);
        return;
    }

    if (!formData.paymentMethodNumber && user.role !== 'admin') {
        setErrorMessage("Please enter the Sender Number.");
        setLoading(false);
        window.scrollTo(0, 0);
        return;
    }

    if (!user || !user.id) {
        setErrorMessage("User session invalid. Please logout and login again.");
        setLoading(false);
        window.scrollTo(0, 0);
        return;
    }
    
    try {
        console.log("Starting booking submission process...");

        // 2. Profile Sync (ONLY for Clients, NOT for Admin)
        if (user.role !== 'admin') {
            const updatedUser = { 
                ...user, 
                name: formData.clientName || user.name, 
                phone: formData.clientPhone || user.phone 
            };
            
            try {
                await StorageService.saveUser(updatedUser);
                console.log("User profile synced successfully.");
            } catch (profileError: any) {
                console.warn("Profile sync warning:", profileError);
            }
        }

        // 3. Prepare Booking Payload based on Event Type
        let effectiveGroom = formData.groomName;
        let effectiveBride = formData.brideName;
        let effectiveBookingDate = formData.bookingDate;

        if (formData.eventType === 'corporate') {
          effectiveGroom = formData.companyName || formData.clientName;
          effectiveBride = formData.coordinatorName ? `${formData.coordinatorName} (${formData.shootType || 'Corporate'})` : (formData.shootType || 'Corporate Event');
          effectiveBookingDate = formData.weddingDate || formData.bookingDate;
        } else if (formData.eventType === 'portrait') {
          effectiveGroom = formData.personName || formData.clientName;
          effectiveBride = formData.shootType || 'Portrait / Personal Shoot';
          effectiveBookingDate = formData.weddingDate || formData.bookingDate;
        } else if (formData.eventType === 'birthday') {
          const isRiceCeremony = formData.shootType === 'Rice Ceremony' || formData.shootType?.toLowerCase().includes('rice');
          effectiveGroom = formData.birthdayPerson || formData.clientName;
          effectiveBride = isRiceCeremony 
            ? (formData.birthdayAge ? `${formData.birthdayAge} (Rice Ceremony)` : 'Rice Ceremony / মুখে ভাত')
            : (formData.birthdayAge ? `${formData.birthdayAge} Birthday` : 'Birthday Party');
          effectiveBookingDate = formData.weddingDate || formData.bookingDate;
        } else if (formData.eventType === 'engagement') {
          effectiveGroom = formData.groomName;
          effectiveBride = formData.brideName;
          effectiveBookingDate = formData.weddingDate || formData.bookingDate;
        } else if (formData.eventType === 'others') {
          effectiveGroom = formData.personName || formData.clientName;
          effectiveBride = formData.companyName || 'Others Event';
          effectiveBookingDate = formData.weddingDate || formData.bookingDate;
        } else {
          // wedding
          effectiveGroom = formData.groomName;
          effectiveBride = formData.brideName;
          effectiveBookingDate = formData.weddingDate || formData.holudDate || formData.bookingDate;
        }

        const newBooking: BookingData = {
          id: '', // Generated by DB
          clientId: user.id,
          clientName: formData.clientName,
          clientEmail: user.email, // Use email from user session
          clientPhone: formData.clientPhone,
          address: formData.address,
          bookingDate: effectiveBookingDate,
          groomName: effectiveGroom,
          brideName: effectiveBride,
          holudDate: formData.holudDate,
          weddingDate: formData.weddingDate,
          receptionDate: formData.receptionDate,
          otherEventDate: formData.otherEventDate,
          eventLocation: formData.eventLocation,
          photographerCount: formData.photographerCount,
          cinematographerCount: formData.cinematographerCount,
          droneDuration: formData.droneDuration,
          totalPrice: total,
          advancePayment: parseNumber(formData.advancePayment),
          dueAmount: parseNumber(formData.dueAmount),
          paymentMethodNumber: formData.paymentMethodNumber || (user.role === 'admin' ? 'ADMIN' : ''),
          status: formData.status || 'pending',
          submissionDate: new Date().toISOString(),
          galleryLink: undefined,
          clientDeliveryDate: undefined,
          videoGalleryLink: undefined,
          videoDeliveryDate: undefined,
          instantPhotoDelivery: formData.instantPhotoDelivery,
          needsAlbum: formData.needsAlbum,
          needsPendrive: formData.needsPendrive,
          packageName: formData.packageName,
          isPublic: false,
          coverPhotoUrl: formData.coverPhotoUrl,
          eventType: formData.eventType,
          companyName: formData.companyName,
          personName: formData.personName || formData.birthdayPerson,
          birthdayAge: formData.birthdayAge,
          shootType: formData.shootType,
          extraDates: formData.extraDates
        };

        // 4. Submit to Supabase
        await StorageService.saveBooking(newBooking);
        
        console.log("Booking saved successfully.");
        alert('✅ Booking submitted successfully! We will contact you shortly.');
        setFormData(initialFormState); // Reset form
        onSuccess();

    } catch (error: any) {
        console.error("Booking Submission FAILED:", error);
        
        let errorMsg = error.message || JSON.stringify(error);
        
        if (errorMsg.includes('foreign key constraint') || errorMsg.includes('client_id')) {
            errorMsg = "System Error: User profile check failed. Please Contact Admin or try Logging Out and Back In.";
        } else if (errorMsg.includes('policy')) {
            errorMsg = "Permission Denied: Database policy prevented submission. Contact Admin.";
        }

        setErrorMessage(errorMsg);
        window.scrollTo(0, 0);
    } finally {
        setLoading(false);
    }
  };

  const inputClass = "w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 focus:bg-white focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition-all";
  const labelClass = "block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-2";
  const cardClass = "bg-white p-6 rounded-2xl border border-gray-100 shadow-[0_2px_10px_-4px_rgba(0,0,0,0.05)] mb-6";
  const sectionTitleClass = "flex items-center gap-2 text-lg font-bold text-gray-800 mb-6 pb-4 border-b border-gray-100";

  return (
    <div className="max-w-4xl mx-auto bg-gray-50 p-4 md:p-8 rounded-3xl animate-[fadeIn_0.3s]">
      <div className="mb-8 text-center">
        <h2 className="text-3xl font-black text-gray-900 mb-2">New Booking Form</h2>
        <p className="text-gray-500 font-medium">Please fill out the details carefully to submit a new booking.</p>
      </div>
      
      {errorMessage && (
        <div className="mb-6 bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl flex items-start gap-3 shadow-sm">
            <AlertCircle className="shrink-0 mt-0.5" size={20}/>
            <div>
                <p className="font-bold">Submission Failed</p>
                <p className="text-sm">{errorMessage}</p>
            </div>
        </div>
      )}

      <div className="mb-8 bg-amber-50 p-5 rounded-2xl border border-amber-200 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <AlertCircle className="w-5 h-5 text-amber-600" />
          <p className="font-bold text-amber-900 text-lg">পেমেন্ট করার নিয়ম (Payment Rules)</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
            <div className="bg-pink-100/50 border border-pink-200 p-3 rounded-xl flex items-center gap-3">
              <span className="text-2xl">💸</span>
              <div>
                <p className="text-xs font-bold text-pink-600 uppercase">বিকাশ (Bkash)</p>
                <p className="text-pink-900 font-mono font-bold text-lg">01779491166</p>
              </div>
            </div>
            <div className="bg-orange-100/50 border border-orange-200 p-3 rounded-xl flex items-center gap-3">
              <span className="text-2xl">🏦</span>
              <div>
                <p className="text-xs font-bold text-orange-600 uppercase">নগদ (Nagad)</p>
                <p className="text-orange-900 font-mono font-bold text-lg">01876915244</p>
              </div>
            </div>
        </div>
        <p className="text-amber-800 text-sm font-medium bg-amber-100/50 p-2 rounded-lg text-center">
          ⚠ যেই নাম্বার দিয়ে টাকা পাঠিয়েছেন, ফর্মের নিচে <strong>"Sender Number"</strong> বক্সে সেই নাম্বারটি অবশ্যই লিখবেন।
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {formData.packageName && (
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 rounded-2xl shadow-lg border border-slate-700 mb-6 flex items-center justify-between">
            <div>
              <p className="text-slate-400 text-xs font-bold tracking-widest uppercase mb-1">Selected Package</p>
              <p className="text-2xl font-black text-white">{formData.packageName}</p>
            </div>
            <div className="w-12 h-12 bg-white/10 rounded-full flex items-center justify-center text-2xl">
              📦
            </div>
          </div>
        )}

        {/* Section 1: Client Info */}
        <div className={cardClass}>
          <div className={sectionTitleClass}>
            <UserIcon className="w-6 h-6 text-amber-500" />
            <span>গ্রাহকের তথ্য (Client Information)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
            <div>
              <label className={labelClass}>ক্লায়েন্টের নাম (Client Name) *</label>
              <input required type="text" name="clientName" value={formData.clientName} onChange={handleChange} className={inputClass} placeholder="Enter full name" />
            </div>
            <div>
              <label className={labelClass}>WhatsApp নম্বর (WhatsApp Number) *</label>
              <input required type="tel" name="clientPhone" value={formData.clientPhone} onChange={handleChange} className={inputClass} placeholder="e.g. 017XXXXXXXX" />
            </div>
          </div>
          <div>
            <label className={labelClass}>ঠিকানা (Address) *</label>
            <textarea required name="address" value={formData.address} onChange={handleChange} className={inputClass} rows={2} placeholder="Full current address"></textarea>
          </div>
        </div>

        {/* Section 2: Event Type Selection */}
        <div className={cardClass}>
          <div className={sectionTitleClass}>
            <Sparkles className="w-6 h-6 text-amber-500" />
            <span>ইভেন্টের ধরন (Event Type) *</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {EVENT_TYPE_OPTIONS.map((evt) => {
              const isSelected = formData.eventType === evt.id;
              return (
                <button
                  type="button"
                  key={evt.id}
                  onClick={() => setFormData(prev => ({ ...prev, eventType: evt.id as any }))}
                  className={`group relative p-5 rounded-2xl border-2 text-left transition-all duration-200 flex items-start gap-4 ${
                    isSelected
                      ? 'bg-amber-50 border-amber-500 shadow-[0_4px_20px_-4px_rgba(245,158,11,0.3)] ring-4 ring-amber-500/10'
                      : 'bg-white border-gray-100 hover:border-amber-200 hover:bg-gray-50'
                  }`}
                >
                  <div className={`w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-2xl transition-colors ${
                    isSelected ? 'bg-amber-500 text-white shadow-md' : 'bg-gray-100 text-gray-500 group-hover:bg-amber-100 group-hover:text-amber-600'
                  }`}>
                    {evt.icon}
                  </div>
                  <div>
                    <h3 className={`font-bold text-base mb-1 transition-colors ${isSelected ? 'text-amber-900' : 'text-gray-800'}`}>
                      {evt.label}
                    </h3>
                    <p className={`text-[11px] font-medium leading-relaxed transition-colors ${isSelected ? 'text-amber-700/80' : 'text-gray-500'}`}>
                      {evt.desc}
                    </p>
                  </div>
                  {isSelected && (
                    <div className="absolute top-4 right-4 w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center animate-[scaleIn_0.2s]">
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: Event Specific Fields */}
        <div className={cardClass}>
          <div className={sectionTitleClass}>
            <Building2 className="w-6 h-6 text-amber-500" />
            <span>অনুষ্ঠানের বিস্তারিত (Event Details)</span>
          </div>
          
          {/* 1. Wedding Fields */}
          {formData.eventType === 'wedding' && (
            <div className="space-y-5 animate-[fadeIn_0.3s]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}>বরের নাম (Groom Name)</label>
                  <input 
                    type="text" 
                    name="groomName" 
                    value={formData.groomName} 
                    onChange={handleChange} 
                    placeholder="Enter groom's name" 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>কনের নাম (Bride Name)</label>
                  <input 
                    type="text" 
                    name="brideName" 
                    value={formData.brideName} 
                    onChange={handleChange} 
                    placeholder="Enter bride's name" 
                    className={inputClass} 
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                <div>
                  <label className={labelClass}>গায়ে হলুদের তারিখ (Holud Date)</label>
                  <input type="date" name="holudDate" value={formData.holudDate} onChange={handleChange} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>বিয়ের তারিখ (Wedding Date)</label>
                  <input type="date" name="weddingDate" value={formData.weddingDate} onChange={handleChange} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>রিসেপশনের তারিখ (Reception Date)</label>
                  <input type="date" name="receptionDate" value={formData.receptionDate} onChange={handleChange} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>অন্যান্য তারিখ (Other Date)</label>
                  <input type="date" name="otherEventDate" value={formData.otherEventDate} onChange={handleChange} className={inputClass} />
                </div>
              </div>
            </div>
          )}

          {/* 2. Corporate Event Fields */}
          {formData.eventType === 'corporate' && (
            <div className="space-y-5 animate-[fadeIn_0.3s]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}>কোম্পানি / প্রতিষ্ঠানের নাম (Company Name) *</label>
                  <input 
                    required 
                    type="text" 
                    name="companyName" 
                    value={formData.companyName} 
                    onChange={handleChange} 
                    placeholder="e.g. Acme Corp" 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>প্রতিনিধি (Coordinator) *</label>
                  <input 
                    required 
                    type="text" 
                    name="coordinatorName" 
                    value={formData.coordinatorName} 
                    onChange={handleChange} 
                    placeholder="Name & Designation" 
                    className={inputClass} 
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                <div>
                  <label className={labelClass}>ইভেন্টের ধরন (Event Type/Topic)</label>
                  <input 
                    type="text" 
                    name="shootType" 
                    value={formData.shootType} 
                    onChange={handleChange} 
                    placeholder="e.g. Annual Gala" 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>মূল তারিখ (Main Date) *</label>
                  <input 
                    required 
                    type="date" 
                    name="weddingDate" 
                    value={formData.weddingDate} 
                    onChange={handleChange} 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>অতিরিক্ত দিন (Additional Date)</label>
                  <input 
                    type="date" 
                    name="otherEventDate" 
                    value={formData.otherEventDate} 
                    onChange={handleChange} 
                    className={inputClass} 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3. Portrait / Personal Shoot Fields */}
          {formData.eventType === 'portrait' && (
            <div className="space-y-5 animate-[fadeIn_0.3s]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}>ব্যক্তির / মডেলের নাম (Model Name) *</label>
                  <input 
                    required 
                    type="text" 
                    name="personName" 
                    value={formData.personName} 
                    onChange={handleChange} 
                    placeholder="Enter name" 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>শুটের ক্যাটাগরি (Shoot Category) *</label>
                  <select 
                    name="shootType" 
                    value={formData.shootType} 
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="">নির্বাচন করুন (Select Option)</option>
                    <option value="Solo Portrait">একক পোর্ট্রেট (Solo Portrait)</option>
                    <option value="Couple Portrait">কাপল পোর্ট্রেট (Couple Portrait)</option>
                    <option value="Maternity Shoot">মাতৃত্বকালীন শুট (Maternity)</option>
                    <option value="Graduation / Convocation">সমাবর্তন (Graduation)</option>
                    <option value="Fashion / Modeling">মডেলিং শুট (Fashion & Modeling)</option>
                    <option value="Family Portrait">ফ্যামিলি শুট (Family Portrait)</option>
                    <option value="Creative Outdoor">আউটডোর ক্রিয়েটিভ (Creative Outdoor)</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                <div>
                  <label className={labelClass}>শুটের তারিখ (Shoot Date) *</label>
                  <input 
                    required 
                    type="date" 
                    name="weddingDate" 
                    value={formData.weddingDate} 
                    onChange={handleChange} 
                    className={inputClass} 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 4. Birthday / Rice Ceremony Fields */}
          {formData.eventType === 'birthday' && (
            <div className="space-y-5 animate-[fadeIn_0.3s]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/80 p-2 rounded-xl border border-gray-200">
                <div className="flex items-center gap-2 pl-2">
                  <Cake className="w-5 h-5 text-gray-500" />
                  <span className="text-sm font-bold text-gray-700">
                    {formData.shootType === 'Rice Ceremony' ? 'মুখে ভাত (Rice Ceremony)' : 'জন্মদিন (Birthday Party)'}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, shootType: 'Birthday' }))}
                    className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                      formData.shootType !== 'Rice Ceremony'
                        ? 'bg-white text-gray-900 shadow-sm border border-gray-200'
                        : 'text-gray-500 hover:bg-white/50'
                    }`}
                  >
                    🎂 জন্মদিন
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData(prev => ({ ...prev, shootType: 'Rice Ceremony' }))}
                    className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                      formData.shootType === 'Rice Ceremony'
                        ? 'bg-white text-gray-900 shadow-sm border border-gray-200'
                        : 'text-gray-500 hover:bg-white/50'
                    }`}
                  >
                    🍚 মুখে ভাত
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label className={labelClass}>
                    {formData.shootType === 'Rice Ceremony' ? 'শিশুর নাম (Baby\'s Name) *' : 'যার জন্মদিন তার নাম (Birthday Person) *'}
                  </label>
                  <input 
                    required 
                    type="text" 
                    name="birthdayPerson" 
                    value={formData.birthdayPerson} 
                    onChange={handleChange} 
                    placeholder="Enter name" 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>
                    {formData.shootType === 'Rice Ceremony' ? 'বয়স / মাস (Age / Months)' : 'বয়স (Age / Milestone)'}
                  </label>
                  <input 
                    type="text" 
                    name="birthdayAge" 
                    value={formData.birthdayAge} 
                    onChange={handleChange} 
                    placeholder="e.g. 6 Months / 1st Birthday" 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>
                    {formData.shootType === 'Rice Ceremony' ? 'পিতা-মাতার নাম (Parents\' Name)' : 'অভিভাবক (Guardian Name)'}
                  </label>
                  <input 
                    type="text" 
                    name="coordinatorName" 
                    value={formData.coordinatorName} 
                    onChange={handleChange} 
                    placeholder="Enter parents' name" 
                    className={inputClass} 
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                <div>
                  <label className={labelClass}>অনুষ্ঠানের তারিখ (Event Date) *</label>
                  <input 
                    required 
                    type="date" 
                    name="weddingDate" 
                    value={formData.weddingDate} 
                    onChange={handleChange} 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>অনুষ্ঠানের সময় (Time / Details)</label>
                  <input 
                    type="text" 
                    name="otherEventDate" 
                    value={formData.otherEventDate} 
                    onChange={handleChange} 
                    placeholder="e.g. 7:00 PM, Cartoon Theme" 
                    className={inputClass} 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 5. Engagement Fields */}
          {formData.eventType === 'engagement' && (
            <div className="space-y-5 animate-[fadeIn_0.3s]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}>পাত্রের নাম (Groom/Partner 1) *</label>
                  <input 
                    required 
                    type="text" 
                    name="groomName" 
                    value={formData.groomName} 
                    onChange={handleChange} 
                    placeholder="Enter name" 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>পাত্রীর নাম (Bride/Partner 2) *</label>
                  <input 
                    required 
                    type="text" 
                    name="brideName" 
                    value={formData.brideName} 
                    onChange={handleChange} 
                    placeholder="Enter name" 
                    className={inputClass} 
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                <div>
                  <label className={labelClass}>বাগদান তারিখ (Engagement Date) *</label>
                  <input 
                    required 
                    type="date" 
                    name="weddingDate" 
                    value={formData.weddingDate} 
                    onChange={handleChange} 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>অন্যান্য তারিখ (Additional Date)</label>
                  <input 
                    type="date" 
                    name="otherEventDate" 
                    value={formData.otherEventDate} 
                    onChange={handleChange} 
                    className={inputClass} 
                  />
                </div>
              </div>
            </div>
          )}

          {/* 6. Others Event Fields */}
          {formData.eventType === 'others' && (
            <div className="space-y-5 animate-[fadeIn_0.3s]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}>ইভেন্টের নাম (Event Name/Type) *</label>
                  <input 
                    required 
                    type="text" 
                    name="companyName" 
                    value={formData.companyName} 
                    onChange={handleChange} 
                    placeholder="e.g. Convocation, Seminar" 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>আয়োজকের নাম (Host/Organizer) *</label>
                  <input 
                    required 
                    type="text" 
                    name="personName" 
                    value={formData.personName} 
                    onChange={handleChange} 
                    placeholder="Enter name" 
                    className={inputClass} 
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 p-4 rounded-xl border border-gray-100 bg-gray-50/50">
                <div>
                  <label className={labelClass}>অনুষ্ঠানের তারিখ (Event Date) *</label>
                  <input 
                    required 
                    type="date" 
                    name="weddingDate" 
                    value={formData.weddingDate} 
                    onChange={handleChange} 
                    className={inputClass} 
                  />
                </div>
                <div>
                  <label className={labelClass}>সময় ও বিবরণ (Time & Details)</label>
                  <input 
                    type="text" 
                    name="otherEventDate" 
                    value={formData.otherEventDate} 
                    onChange={handleChange} 
                    placeholder="e.g. 3 PM - 9 PM" 
                    className={inputClass} 
                  />
                </div>
              </div>
            </div>
          )}
          {/* Extra Dates UI */}
          <div className="mt-6 border-t border-gray-100 pt-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <label className={labelClass + " !mb-0"}>অতিরিক্ত তারিখ সমূহ (Extra Dates)</label>
              <button
                type="button"
                onClick={addExtraDate}
                className="text-xs bg-amber-100 text-amber-800 px-4 py-2 rounded-lg font-bold hover:bg-amber-200 transition-colors flex items-center justify-center gap-1 shadow-sm"
              >
                + Add Extra Date
              </button>
            </div>
            
            <div className="space-y-3">
              {formData.extraDates.map((extraDate, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-xl border border-amber-200 bg-amber-50/50 shadow-sm relative animate-[fadeIn_0.2s]">
                  <button 
                    type="button" 
                    onClick={() => removeExtraDate(index)}
                    className="absolute -top-2 -right-2 bg-red-100 text-red-600 hover:bg-red-200 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shadow-sm transition-colors"
                    title="Remove this date"
                  >
                    ✕
                  </button>
                  <div>
                    <label className={labelClass}>অনুষ্ঠানের নাম (Event Title) *</label>
                    <input 
                      required 
                      type="text" 
                      value={extraDate.title} 
                      onChange={(e) => handleExtraDateChange(index, 'title', e.target.value)} 
                      placeholder="e.g. Mehendi, Post-wedding" 
                      className={inputClass} 
                    />
                  </div>
                  <div>
                    <label className={labelClass}>তারিখ (Date) *</label>
                    <input 
                      required 
                      type="date" 
                      value={extraDate.date} 
                      onChange={(e) => handleExtraDateChange(index, 'date', e.target.value)} 
                      className={inputClass} 
                    />
                  </div>
                </div>
              ))}
              {formData.extraDates.length === 0 && (
                <div className="bg-gray-50 border border-gray-200 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center">
                  <p className="text-gray-400 text-sm font-medium mb-1">No extra dates added.</p>
                  <p className="text-gray-400 text-xs">Click "+ Add Extra Date" if you have multiple event days.</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6">
            <label className={labelClass}>অনুষ্ঠানের স্থান (Event Location) *</label>
            <input required type="text" name="eventLocation" value={formData.eventLocation} onChange={handleChange} placeholder="e.g. Dhanmondi Community Center, Dhaka" className={inputClass} />
          </div>
        </div>

        {/* Section 4: Team & Deliverables */}
        <div className={cardClass}>
          <div className={sectionTitleClass}>
            <Camera className="w-6 h-6 text-amber-500" />
            <span>টিম ও কভারেজ (Team & Deliverables)</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
            <div>
              <label className={labelClass}>ফটোগ্রাফার সংখ্যা (Photographers)</label>
              <input type="text" name="photographerCount" value={formData.photographerCount} onChange={handleChange} placeholder="e.g. 2" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>সিনেমাটোগ্রাফার (Cinematographers)</label>
              <input type="text" name="cinematographerCount" value={formData.cinematographerCount} onChange={handleChange} placeholder="e.g. 1" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>ড্রোন কভারেজ (Drone Coverage)</label>
              <input type="text" name="droneDuration" value={formData.droneDuration} onChange={handleChange} placeholder="e.g. 2 Days" className={inputClass} />
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-3 p-4 border border-purple-200 bg-purple-50 rounded-xl cursor-pointer hover:bg-purple-100/50 transition-colors">
              <input 
                  type="checkbox" 
                  id="instantPhotoDelivery" 
                  checked={formData.instantPhotoDelivery} 
                  onChange={handleInstantDeliveryChange}
                  className="w-5 h-5 text-purple-600 rounded focus:ring-purple-500"
              />
              <div className="flex flex-col">
                <span className="font-bold text-purple-900 text-sm">ইন্সট্যান্ট ফটো ডেলিভারি (Instant Photo Delivery)</span>
                <span className="text-xs text-purple-700 mt-0.5">অতিরিক্ত ৳২০০০ (Additional ৳2000 added to total price)</span>
              </div>
            </label>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center gap-3 p-4 border border-blue-100 bg-blue-50/50 rounded-xl cursor-pointer hover:bg-blue-50 transition-colors">
                  <input 
                      type="checkbox" 
                      checked={formData.needsAlbum} 
                      onChange={e => setFormData(prev => ({ ...prev, needsAlbum: e.target.checked }))}
                      className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                  />
                  <span className="font-bold text-blue-900 text-sm">ফটো অ্যালবাম অন্তর্ভুক্ত (Photo Album)</span>
              </label>

              <label className="flex items-center gap-3 p-4 border border-blue-100 bg-blue-50/50 rounded-xl cursor-pointer hover:bg-blue-50 transition-colors">
                  <input 
                      type="checkbox" 
                      checked={formData.needsPendrive} 
                      onChange={e => setFormData(prev => ({ ...prev, needsPendrive: e.target.checked }))}
                      className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500"
                  />
                  <span className="font-bold text-blue-900 text-sm">পেনড্রাইভ ডেলিভারি (Pen Drive)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Section 5: Payment & Admin */}
        <div className={cardClass}>
          <div className={sectionTitleClass}>
            <Gem className="w-6 h-6 text-amber-500" />
            <span>পেমেন্ট বিবরণ (Payment Details) *</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-5 p-5 bg-green-50 rounded-xl border border-green-100">
            <div>
              <label className="block text-[11px] font-bold text-green-700 uppercase tracking-wider mb-2">মোট মূল্য (Total Price) *</label>
              <input required type="number" name="totalPrice" value={formData.totalPrice} onChange={handleChange} placeholder="0" className="w-full bg-white border border-green-200 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-green-500 outline-none text-lg font-bold text-green-900" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-green-700 uppercase tracking-wider mb-2">অগ্রিম প্রদান (Advance) *</label>
              <input required type="number" name="advancePayment" value={formData.advancePayment} onChange={handleChange} placeholder="0" className="w-full bg-white border border-green-200 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-green-500 outline-none text-lg font-bold text-green-900" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-green-800/60 uppercase tracking-wider mb-2">বাকি টাকা (Due Amount)</label>
              <input type="number" name="dueAmount" value={formData.dueAmount} readOnly className="w-full bg-green-100 border border-green-200/50 rounded-lg px-3 py-2.5 text-lg font-bold text-green-800 cursor-not-allowed outline-none" />
            </div>
          </div>

          <div>
              <label className={labelClass}>প্রেরক নম্বর (Sender Number - bKash/Nagad) *</label>
              <input required type="text" name="paymentMethodNumber" value={formData.paymentMethodNumber} onChange={handleChange} placeholder="e.g. 017XXXXXXXX" className={inputClass} />
              <p className="text-xs text-gray-400 mt-1.5 ml-1">যেই নাম্বার থেকে টাকা পাঠিয়েছেন তা লিখুন।</p>
          </div>

          {user.role === 'admin' && (
              <div className="mt-6 space-y-5 bg-indigo-50/50 p-5 rounded-xl border border-indigo-100">
                  <div className="flex items-center gap-2 text-indigo-900 font-bold mb-2">
                    <UserIcon className="w-5 h-5" />
                    Admin Section
                  </div>
                  <div>
                    <label className={labelClass}>Booking Status</label>
                    <select 
                        name="status" 
                        value={formData.status || 'pending'} 
                        onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value as any }))}
                        className={inputClass}
                    >
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  <label className="flex items-center gap-3 cursor-pointer bg-white p-3 rounded-lg border border-indigo-200 shadow-sm">
                      <input 
                          type="checkbox" 
                          checked={formData.isPublic || false} 
                          onChange={e => setFormData(prev => ({ ...prev, isPublic: e.target.checked }))}
                          className="w-5 h-5 accent-indigo-600 rounded"
                      />
                      <div className="flex flex-col">
                          <span className="font-bold text-indigo-900 text-sm">Show in Public Gallery</span>
                          <span className="text-[11px] text-indigo-600">Appear in "Other Events" for everyone.</span>
                      </div>
                  </label>

                  <div>
                      <label className={labelClass}>Cover Photo URL</label>
                      <input 
                          type="text" 
                          name="coverPhotoUrl" 
                          value={formData.coverPhotoUrl} 
                          onChange={handleChange} 
                          placeholder="https://example.com/photo.jpg"
                          className={inputClass} 
                      />
                  </div>
              </div>
          )}
        </div>

        <div className="border border-amber-200 rounded-xl bg-amber-50/30 mt-6 overflow-hidden transition-all duration-300">
            <button 
                type="button"
                onClick={() => setIsTermsOpen(!isTermsOpen)}
                className="w-full flex justify-between items-center p-5 bg-amber-50 hover:bg-amber-100 transition text-left focus:outline-none"
            >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                    <span className="font-bold text-sm">!</span>
                  </div>
                  <h3 className="font-bold text-lg text-amber-900">শর্তাবলী (Terms & Conditions)</h3>
                </div>
                {isTermsOpen ? <ChevronUp size={20} className="text-amber-600" /> : <ChevronDown size={20} className="text-amber-600" />}
            </button>
            
            {isTermsOpen && (
                <div className="p-6 bg-white border-t border-amber-100 text-sm text-gray-700 space-y-5 animate-[fadeIn_0.2s]">
                    <p className="font-bold text-red-600 bg-red-50 px-4 py-3 rounded-lg text-center border border-red-100">বুকিং দেওয়ার আগে শর্তাবলী অবশ্যই পড়ুন</p>
                    <div className="space-y-4">
                      <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                          <p className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs">1</span>
                            ডেলিভারি সময়
                          </p>
                          <ul className="list-disc pl-10 space-y-1.5 text-gray-600">
                              <li><span className="font-semibold text-gray-800">ছবি (এডিটসহ):</span> সর্বোচ্চ ১০ কার্যদিবসের মধ্যে ডেলিভারি দেওয়া হবে।</li>
                              <li><span className="font-semibold text-gray-800">ভিডিও এডিট ও ডেলিভারি:</span> সর্বোচ্চ ৪৫ কার্যদিবসের মধ্যে সম্পন্ন হবে।</li>
                          </ul>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                         <p className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                           <span className="w-6 h-6 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-xs">2</span>
                           বুকিং নিয়মাবলী
                         </p>
                         <ul className="list-disc pl-10 space-y-1.5 text-gray-600">
                             <li>বুকিং কনফার্ম করতে <span className="font-bold text-gray-800">৫০% অগ্রিম পেমেন্ট</span> করতে হবে।</li>
                             <li>অনুষ্ঠানের ৭ দিন আগে বাকি পেমেন্ট ক্লিয়ার করতে হবে।</li>
                         </ul>
                      </div>
                    </div>
                </div>
            )}
        </div>

        <button disabled={loading} type="submit" className="w-full bg-black text-white py-4 px-6 rounded-xl hover:bg-gray-800 transition-all font-bold text-lg mt-8 disabled:opacity-50 shadow-[0_8px_30px_rgb(0,0,0,0.12)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.2)] flex justify-center items-center gap-2 transform active:scale-[0.98]">
          {loading ? (
             <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                Processing...
             </>
          ) : 'বুকিং সাবমিট করুন (Submit Booking)'}
        </button>
      </form>
    </div>
  );
};

export default BookingForm;