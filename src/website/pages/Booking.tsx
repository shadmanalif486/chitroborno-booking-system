import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Loader2, 
  CheckCircle2, 
  Calendar, 
  MapPin, 
  User, 
  Phone, 
  CreditCard, 
  ChevronRight, 
  ChevronLeft,
  Camera,
  Star,
  Users,
  Video,
  Plane,
  Zap,
  ChevronDown,
  Info,
  Sparkles,
  Building2,
  Cake,
  Gem,
  Heart
} from "lucide-react";
import { StorageService } from "../../../services/storageService";
import { BookingData } from "../../../types";
import { websiteContent } from "../../data/content";

type Step = "package" | "event" | "team" | "contact" | "payment" | "success";

const EVENT_TYPE_OPTIONS = [
  { id: 'wedding', num: '1', label: 'Wedding', bangla: 'বিবাহ (Wedding)', icon: '💍' },
  { id: 'corporate', num: '2', label: 'Corporate Event', bangla: 'কর্পোরেট ইভেন্ট (Corporate)', icon: '🏢' },
  { id: 'portrait', num: '3', label: 'Portrait / Personal Shoot', bangla: 'পোর্ট্রেট শুট (Portrait Shoot)', icon: '📸' },
  { id: 'birthday', num: '4', label: 'Birthday / Rice Ceremony', bangla: 'জন্মদিন ও মুখে ভাত (Birthday & Rice)', icon: '🎂' },
  { id: 'engagement', num: '5', label: 'Engagement', bangla: 'বাগদান (Engagement)', icon: '💍' },
  { id: 'others', num: '6', label: 'Others Event', bangla: 'অন্যান্য ইভেন্ট (Others Event)', icon: '✨' },
];

const TERMS = [
  {
    title: "Booking & Advance",
    content: "A minimum 30% advance payment is required to confirm the booking. The remaining balance must be cleared on the event day."
  },
  {
    title: "Event Duration",
    content: "Standard coverage is for 6-8 hours. Additional hours will be charged at ৳2,000 per hour per person."
  },
  {
    title: "Delivery Timeline",
    content: "Edited photos will be delivered within 15-20 days. Cinematic videos take 30-45 days for post-production."
  },
  {
    title: "Travel & Accommodation",
    content: "For events outside Dhaka, travel and accommodation costs must be provided by the client."
  }
];

export default function Booking() {
  const { packages } = websiteContent;
  const [step, setStep] = useState<Step>("package");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedTerm, setExpandedTerm] = useState<number | null>(null);

  const [formData, setFormData] = useState({
    packageId: "",
    packageName: "",
    basePrice: 0,
    clientName: "",
    clientWhatsapp: "",
    clientAddress: "",
    eventType: "wedding",
    companyName: "",
    coordinatorName: "",
    personName: "",
    shootType: "",
    preferredSlot: "",
    birthdayPerson: "",
    birthdayAge: "",
    groomName: "",
    brideName: "",
    mainEventDate: "",
    holudDate: "",
    weddingDate: "",
    receptionDate: "",
    otherEventDate: "",
    eventLocation: "",
    photographerCount: 1,
    cinematographerCount: 1,
    droneDuration: "None",
    instantPhotoDelivery: false,
    needsAlbum: false,
    needsPendrive: false,
    advancePayment: "",
    senderNumber: "",
    extraDates: [] as { title: string; date: string }[],
  });

  // Calculate Total Price
  const totalPrice = useMemo(() => {
    let total = formData.basePrice;
    if (formData.instantPhotoDelivery) total += 2000;
    return total;
  }, [formData.basePrice, formData.instantPhotoDelivery]);

  // Calculate Due Amount
  const dueAmount = useMemo(() => {
    const advance = parseFloat(formData.advancePayment) || 0;
    return totalPrice - advance;
  }, [totalPrice, formData.advancePayment]);

  const handlePackageSelect = (pkg: any) => {
    // Extract price from string (e.g., "৳15,000" -> 15000)
    const price = parseInt(pkg.price.replace(/[^0-9]/g, ""));
    setFormData({ 
      ...formData, 
      packageId: pkg.id, 
      packageName: pkg.name, 
      basePrice: price 
    });
    setStep("event");
  };

  const handleNext = () => {
    if (step === "event") setStep("team");
    else if (step === "team") setStep("contact");
    else if (step === "contact") setStep("payment");
  };

  const handleBack = () => {
    if (step === "event") setStep("package");
    else if (step === "team") setStep("event");
    else if (step === "contact") setStep("team");
    else if (step === "payment") setStep("contact");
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
    setIsSubmitting(true);
    setError(null);

    try {
      let effectiveGroom = formData.groomName;
      let effectiveBride = formData.brideName;
      let effectiveBookingDate = formData.mainEventDate || formData.weddingDate || new Date().toISOString().split('T')[0];

      if (formData.eventType === 'corporate') {
        effectiveGroom = formData.companyName || formData.clientName;
        effectiveBride = formData.coordinatorName ? `${formData.coordinatorName} (${formData.shootType || 'Corporate'})` : (formData.shootType || 'Corporate Event');
        effectiveBookingDate = formData.weddingDate || formData.mainEventDate;
      } else if (formData.eventType === 'portrait') {
        effectiveGroom = formData.personName || formData.clientName;
        effectiveBride = formData.shootType || 'Portrait / Personal Shoot';
        effectiveBookingDate = formData.weddingDate || formData.mainEventDate;
      } else if (formData.eventType === 'birthday') {
        const isRiceCeremony = formData.shootType === 'Rice Ceremony' || formData.shootType?.toLowerCase().includes('rice');
        effectiveGroom = formData.birthdayPerson || formData.clientName;
        effectiveBride = isRiceCeremony 
          ? (formData.birthdayAge ? `${formData.birthdayAge} (Rice Ceremony)` : 'Rice Ceremony / মুখে ভাত')
          : (formData.birthdayAge ? `${formData.birthdayAge} Birthday` : 'Birthday Party');
        effectiveBookingDate = formData.weddingDate || formData.mainEventDate;
      } else if (formData.eventType === 'engagement') {
        effectiveGroom = formData.groomName;
        effectiveBride = formData.brideName;
        effectiveBookingDate = formData.weddingDate || formData.mainEventDate;
      } else if (formData.eventType === 'others') {
        effectiveGroom = formData.personName || formData.clientName;
        effectiveBride = formData.companyName || 'Others Event';
        effectiveBookingDate = formData.weddingDate || formData.mainEventDate;
      }

      const bookingData: BookingData = {
        id: crypto.randomUUID(), // Or let Supabase generate it if backend supports it, but StorageService expects an object
        clientId: 'anonymous', // Guest booking
        clientName: formData.clientName,
        clientPhone: formData.clientWhatsapp,
        address: formData.clientAddress,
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
        instantPhotoDelivery: formData.instantPhotoDelivery,
        needsAlbum: formData.needsAlbum,
        needsPendrive: formData.needsPendrive,
        packageName: formData.packageName,
        totalPrice,
        advancePayment: parseFloat(formData.advancePayment) || 0,
        paidAmount: 0,
        dueAmount,
        paymentMethodNumber: formData.senderNumber,
        status: "pending",
        submissionDate: new Date().toISOString(),
        isPublic: true, // Default to true for public gallery
        eventType: formData.eventType,
        companyName: formData.companyName,
        personName: formData.personName || formData.birthdayPerson,
        birthdayAge: formData.birthdayAge,
        shootType: formData.shootType,
        extraDates: formData.extraDates
      };

      await StorageService.saveBooking(bookingData);
      setStep("success");
    } catch (err: any) {
      console.error("Booking submission error:", err);
      setError(err?.message || "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const steps = [
    { id: "package", label: "প্যাকেজ (Package)" },
    { id: "event", label: "ইভেন্ট (Event)" },
    { id: "team", label: "টিম (Team)" },
    { id: "contact", label: "গ্রাহক (Client)" },
    { id: "payment", label: "পেমেন্ট (Payment)" },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === step);

  return (
    <div className="bg-black text-white min-h-screen pt-28 pb-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {step !== "success" && (
          <div className="text-center mb-12">
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl md:text-5xl font-black tracking-tighter mb-4"
            >
              Book Your <span className="text-orange-500">Session</span>
            </motion.h1>
            
            {/* Progress Bar */}
            <div className="flex items-center justify-center gap-2 mt-8 overflow-x-auto pb-4 no-scrollbar">
              {steps.map((s, i) => (
                <React.Fragment key={s.id}>
                  <div className="flex flex-col items-center shrink-0">
                    <div 
                      className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all duration-500 ${
                        i <= currentStepIndex 
                          ? "bg-orange-500 border-orange-500 text-white" 
                          : "border-zinc-800 text-zinc-600"
                      }`}
                    >
                      {i < currentStepIndex ? <CheckCircle2 className="w-6 h-6" /> : <span className="text-lg font-bold">{i + 1}</span>}
                    </div>
                    <span className={`text-xs uppercase tracking-widest mt-3 font-bold ${
                      i <= currentStepIndex ? "text-orange-500" : "text-zinc-600"
                    }`}>
                      {s.label}
                    </span>
                  </div>
                  {i < steps.length - 1 && (
                    <div className={`w-8 md:w-16 h-[2px] -mt-8 transition-all duration-500 ${
                      i < currentStepIndex ? "bg-orange-500" : "bg-zinc-800"
                    }`} />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        <div className="bg-zinc-950 border border-white/10 rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden">
          <AnimatePresence mode="wait">
            {step === "package" && (
              <motion.div
                key="package"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold mb-6">প্যাকেজ নির্বাচন করুন (Select a Package)</h2>
                <div className="grid grid-cols-1 gap-4">
                  {packages.map((pkg) => (
                    <button
                      key={pkg.id}
                      onClick={() => handlePackageSelect(pkg)}
                      className={`group relative flex items-center justify-between p-6 rounded-2xl border transition-all duration-300 ${
                        formData.packageId === pkg.id
                          ? "border-orange-500 bg-orange-500/5"
                          : "border-white/10 bg-zinc-900/50 hover:border-white/30"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className={`p-3 rounded-xl ${
                          formData.packageId === pkg.id ? "bg-orange-500 text-white" : "bg-zinc-800 text-orange-500"
                        }`}>
                          <Camera className="w-6 h-6" />
                        </div>
                        <div className="text-left">
                          <h3 className="font-bold text-lg">{pkg.name}</h3>
                          <p className="text-orange-500 font-black">{pkg.price}</p>
                        </div>
                      </div>
                      {pkg.isPopular && (
                        <div className="hidden sm:flex items-center gap-1 bg-orange-500/20 text-orange-500 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest">
                          <Star className="w-3 h-3 fill-current" />
                          Popular
                        </div>
                      )}
                      <ChevronRight className={`w-6 h-6 transition-transform duration-300 ${
                        formData.packageId === pkg.id ? "translate-x-1 text-orange-500" : "text-zinc-600 group-hover:translate-x-1"
                      }`} />
                    </button>
                  ))}
                </div>
              </motion.div>
            )}

            {step === "event" && (
              <motion.div
                key="event"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold mb-6">ইভেন্টের বিবরণ (Event Details)</h2>
                {/* ইভেন্টের ধরণ নির্বাচন (Event Type Selection) */}
                <div className="bg-zinc-900/80 border border-white/10 p-5 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-orange-500" />
                      <span>ইভেন্টের ধরন নির্বাচন করুন (Select Event Type) *</span>
                    </label>
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
                      ৬টি অপশন
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {EVENT_TYPE_OPTIONS.map((evt) => {
                      const isSelected = formData.eventType === evt.id;
                      return (
                        <button
                          type="button"
                          key={evt.id}
                          onClick={() => setFormData({ ...formData, eventType: evt.id })}
                          className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between relative ${
                            isSelected
                              ? 'bg-gradient-to-b from-orange-500 to-orange-600 text-white border-orange-400 shadow-lg shadow-orange-500/20 ring-2 ring-orange-400'
                              : 'bg-zinc-950/60 text-zinc-300 border-white/10 hover:border-orange-500/50 hover:bg-zinc-900'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-2">
                            <span className="text-2xl">{evt.icon}</span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isSelected ? 'bg-black/30 text-white' : 'bg-white/10 text-zinc-400'}`}>
                              #{evt.num}
                            </span>
                          </div>
                          <div>
                            <div className="font-bold text-xs leading-snug">{evt.label.replace(/^\d+\.\s*/, '')}</div>
                            <div className={`text-[11px] font-medium leading-tight mt-0.5 ${isSelected ? 'text-orange-100' : 'text-zinc-500'}`}>{evt.bangla}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 1. Wedding Fields */}
                {formData.eventType === 'wedding' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-500 font-bold mb-2">বরের নাম (Groom Name)</label>
                        <div className="relative">
                          <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                          <input
                            type="text"
                            placeholder="Groom's Name"
                            value={formData.groomName}
                            onChange={(e) => setFormData({ ...formData, groomName: e.target.value })}
                            className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-500 font-bold mb-2">কনের নাম (Bride Name)</label>
                        <div className="relative">
                          <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                          <input
                            type="text"
                            placeholder="Bride's Name"
                            value={formData.brideName}
                            onChange={(e) => setFormData({ ...formData, brideName: e.target.value })}
                            className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-zinc-900/50 p-4 rounded-xl border border-white/5">
                      <div>
                        <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-2">গায়ে হলুদ (Holud Date)</label>
                        <input
                          type="date"
                          value={formData.holudDate}
                          onChange={(e) => setFormData({ ...formData, holudDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-2">বিয়ের তারিখ (Wedding Date)</label>
                        <input
                          type="date"
                          value={formData.weddingDate}
                          onChange={(e) => setFormData({ ...formData, weddingDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-2">রিসেপশন (Reception Date)</label>
                        <input
                          type="date"
                          value={formData.receptionDate}
                          onChange={(e) => setFormData({ ...formData, receptionDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-2">অন্যান্য তারিখ (Other Date)</label>
                        <input
                          type="date"
                          value={formData.otherEventDate}
                          onChange={(e) => setFormData({ ...formData, otherEventDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-lg py-2 px-3 text-sm focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. Corporate Event Fields */}
                {formData.eventType === 'corporate' && (
                  <div className="space-y-4 bg-zinc-900/50 p-5 rounded-xl border border-white/10">
                    <div className="flex items-center gap-2 text-orange-400 font-bold border-b border-white/10 pb-2">
                      <Building2 className="w-5 h-5 text-orange-500" />
                      <span>কর্পোরেট ইভেন্ট বিবরণ (Corporate Event Details)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">কোম্পানি / প্রতিষ্ঠানের নাম (Company Name) *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Acme Corporation"
                          value={formData.companyName}
                          onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">প্রতিনিধি / কোঅর্ডিনেটরের নাম (Coordinator Name) *</label>
                        <input
                          type="text"
                          required
                          placeholder="Contact person name & designation"
                          value={formData.coordinatorName}
                          onChange={(e) => setFormData({ ...formData, coordinatorName: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">অনুষ্ঠানের ধরণ / বিষয় (Event Type / Topic)</label>
                        <input
                          type="text"
                          placeholder="e.g. Annual Conference / AGM / Product Launch"
                          value={formData.shootType}
                          onChange={(e) => setFormData({ ...formData, shootType: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">ইভেন্টের মূল তারিখ (Main Event Date) *</label>
                        <input
                          type="date"
                          required
                          value={formData.weddingDate}
                          onChange={(e) => setFormData({ ...formData, weddingDate: e.target.value, mainEventDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. Portrait / Personal Shoot Fields */}
                {formData.eventType === 'portrait' && (
                  <div className="space-y-4 bg-zinc-900/50 p-5 rounded-xl border border-white/10">
                    <div className="flex items-center gap-2 text-orange-400 font-bold border-b border-white/10 pb-2">
                      <Camera className="w-5 h-5 text-orange-500" />
                      <span>পোর্ট্রেট / পার্সোনাল শুট বিবরণ (Portrait Shoot Details)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">ব্যক্তির নাম / মডেলের নাম (Person / Model Name) *</label>
                        <input
                          type="text"
                          required
                          placeholder="Client / Model Name"
                          value={formData.personName}
                          onChange={(e) => setFormData({ ...formData, personName: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">শুটের ধরণ (Shoot Category / Type) *</label>
                        <select
                          value={formData.shootType}
                          onChange={(e) => setFormData({ ...formData, shootType: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        >
                          <option value="">নির্বাচন করুন (Select Option)</option>
                          <option value="Solo Portrait">একক পোর্ট্রেট (Solo Portrait)</option>
                          <option value="Couple Portrait">কাপল পোর্ট্রেট (Couple Portrait)</option>
                          <option value="Maternity Shoot">মাতৃত্বকালীন শুট (Maternity)</option>
                          <option value="Graduation / Convocation">সমাবর্তন / গ্র্যাজুয়েশন (Graduation)</option>
                          <option value="Fashion / Modeling">ফ্যাশন ও মডেলিং শুট (Fashion & Modeling)</option>
                          <option value="Family Portrait">ফ্যামিলি পোর্ট্রেট শুট (Family Portrait)</option>
                          <option value="Creative Outdoor">আউটডোর ক্রিয়েটিভ শুট (Creative Outdoor)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">শুটের তারিখ (Shoot Date) *</label>
                        <input
                          type="date"
                          required
                          value={formData.weddingDate}
                          onChange={(e) => setFormData({ ...formData, weddingDate: e.target.value, mainEventDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">পছন্দের সময় স্লট (Preferred Time Slot)</label>
                        <select
                          value={formData.preferredSlot}
                          onChange={(e) => setFormData({ ...formData, preferredSlot: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        >
                          <option value="">স্লট বেছে নিন (Select Slot)</option>
                          <option value="Morning (8:00 AM - 11:00 AM)">সকাল (Morning: 8:00 AM - 11:00 AM)</option>
                          <option value="Golden Hour (3:00 PM - 6:00 PM)">গোল্ডেন আওয়ার (Golden Hour: 3:00 PM - 6:00 PM)</option>
                          <option value="Evening (6:00 PM - 9:00 PM)">সন্ধ্যা (Evening: 6:00 PM - 9:00 PM)</option>
                          <option value="Full Day Flexible">পুরো দিন (Full Day Flexible)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. Birthday / Rice Ceremony Fields */}
                {formData.eventType === 'birthday' && (
                  <div className="space-y-4 bg-zinc-900/50 p-5 rounded-xl border border-white/10">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div className="flex items-center gap-2 text-pink-400 font-bold">
                        <Cake className="w-5 h-5 text-pink-500" />
                        <span>
                          {formData.shootType === 'Rice Ceremony' ? 'মুখে ভাত / অন্নপ্রাশন বিবরণ (Rice Ceremony Details)' : 'জন্মদিনের বিবরণ (Birthday Party Details)'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-lg border border-white/10">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, shootType: 'Birthday' })}
                          className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                            formData.shootType !== 'Rice Ceremony'
                              ? 'bg-pink-600 text-white shadow-sm'
                              : 'text-gray-400 hover:text-white'
                          }`}
                        >
                          🎂 জন্মদিন (Birthday)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, shootType: 'Rice Ceremony' })}
                          className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                            formData.shootType === 'Rice Ceremony'
                              ? 'bg-pink-600 text-white shadow-sm'
                              : 'text-gray-400 hover:text-white'
                          }`}
                        >
                          🍚 মুখে ভাত (Rice Ceremony)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">
                          {formData.shootType === 'Rice Ceremony' ? "শিশুর নাম (Baby's Name) *" : "যার জন্মদিন তার নাম (Birthday Person Name) *"}
                        </label>
                        <input
                          type="text"
                          required
                          placeholder={formData.shootType === 'Rice Ceremony' ? "Baby's Name" : "Birthday person name"}
                          value={formData.birthdayPerson}
                          onChange={(e) => setFormData({ ...formData, birthdayPerson: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">
                          {formData.shootType === 'Rice Ceremony' ? "শিশুর বয়স / মাস (Baby's Age / Months)" : "বয়স / মাইলস্টোন (Age / Milestone)"}
                        </label>
                        <input
                          type="text"
                          placeholder={formData.shootType === 'Rice Ceremony' ? "যেমন: ৬ মাস / 6 Months" : "e.g. 1st Birthday, 18th, 50th"}
                          value={formData.birthdayAge}
                          onChange={(e) => setFormData({ ...formData, birthdayAge: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">
                          {formData.shootType === 'Rice Ceremony' ? "মুখে ভাত অনুষ্ঠানের তারিখ (Rice Ceremony Date) *" : "জন্মদিন অনুষ্ঠানের তারিখ (Birthday Date) *"}
                        </label>
                        <input
                          type="date"
                          required
                          value={formData.weddingDate}
                          onChange={(e) => setFormData({ ...formData, weddingDate: e.target.value, mainEventDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 5. Engagement Fields */}
                {formData.eventType === 'engagement' && (
                  <div className="space-y-4 bg-zinc-900/50 p-5 rounded-xl border border-white/10">
                    <div className="flex items-center gap-2 text-indigo-400 font-bold border-b border-white/10 pb-2">
                      <Heart className="w-5 h-5 text-indigo-500" />
                      <span>বাগদান / এনগেজমেন্ট বিবরণ (Engagement Details)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">পাত্র / বরের নাম (Groom / Partner 1 Name) *</label>
                        <input
                          type="text"
                          required
                          placeholder="Groom / Partner 1 Name"
                          value={formData.groomName}
                          onChange={(e) => setFormData({ ...formData, groomName: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">পাত্রী / কনের নাম (Bride / Partner 2 Name) *</label>
                        <input
                          type="text"
                          required
                          placeholder="Bride / Partner 2 Name"
                          value={formData.brideName}
                          onChange={(e) => setFormData({ ...formData, brideName: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">বাগদান অনুষ্ঠানের তারিখ (Engagement Date) *</label>
                        <input
                          type="date"
                          required
                          value={formData.weddingDate}
                          onChange={(e) => setFormData({ ...formData, weddingDate: e.target.value, mainEventDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 6. Others Event Fields */}
                {formData.eventType === 'others' && (
                  <div className="space-y-4 bg-zinc-900/50 p-5 rounded-xl border border-white/10">
                    <div className="flex items-center gap-2 text-purple-400 font-bold border-b border-white/10 pb-2">
                      <Sparkles className="w-5 h-5 text-purple-500" />
                      <span>অন্যান্য অনুষ্ঠানের বিবরণ (Others Event Details)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">ইভেন্টের ধরন / নাম (Event Name / Type) *</label>
                        <input
                          type="text"
                          required
                          placeholder="যেমন: কনভোকেশন, মিউজিক ফেস্ট, সেমিনার"
                          value={formData.companyName}
                          onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">আয়োজক / প্রধান ক্লায়েন্টের নাম (Host / Client Name) *</label>
                        <input
                          type="text"
                          required
                          placeholder="Host / Organizer Name"
                          value={formData.personName}
                          onChange={(e) => setFormData({ ...formData, personName: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">অনুষ্ঠানের মূল তারিখ (Event Date) *</label>
                        <input
                          type="date"
                          required
                          value={formData.weddingDate}
                          onChange={(e) => setFormData({ ...formData, weddingDate: e.target.value, mainEventDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">অনুষ্ঠানের সময় ও বিবরণ (Event Time & Details)</label>
                        <input
                          type="text"
                          placeholder="যেমন: বিকাল ৩টা থেকে রাত ৯টা, বিশেষ নির্দেশনা"
                          value={formData.otherEventDate}
                          onChange={(e) => setFormData({ ...formData, otherEventDate: e.target.value })}
                          className="w-full bg-zinc-900 border border-white/10 rounded-xl py-3 px-4 focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Extra Dates UI */}
                  <div className="md:col-span-2 space-y-4 bg-zinc-900/50 p-5 rounded-xl border border-white/10">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs uppercase tracking-widest text-gray-500 font-bold">অতিরিক্ত তারিখ সমূহ (Extra Dates)</label>
                      <button
                        type="button"
                        onClick={addExtraDate}
                        className="text-xs bg-orange-500/10 text-orange-500 px-3 py-1.5 rounded-full font-bold hover:bg-orange-500/20 transition-colors flex items-center gap-1"
                      >
                        + Add Extra Date
                      </button>
                    </div>
                    
                    {formData.extraDates.map((extraDate, index) => (
                      <div key={index} className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 rounded-lg border border-white/5 bg-black/20 relative">
                        <button 
                          type="button" 
                          onClick={() => removeExtraDate(index)}
                          className="absolute top-2 right-2 text-red-400 hover:text-red-300 p-1"
                          title="Remove this date"
                        >
                          ✕
                        </button>
                        <div>
                          <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-1">অনুষ্ঠানের নাম (Event Title) *</label>
                          <input 
                            required 
                            type="text" 
                            value={extraDate.title} 
                            onChange={(e) => handleExtraDateChange(index, 'title', e.target.value)} 
                            placeholder="যেমন: Mehendi, Post-wedding Shoot" 
                            className="w-full bg-zinc-900 border border-white/10 rounded-lg py-2 px-3 focus:outline-none focus:border-orange-500 text-sm" 
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase tracking-widest text-gray-500 font-bold mb-1">তারিখ (Date) *</label>
                          <input 
                            required 
                            type="date" 
                            value={extraDate.date} 
                            onChange={(e) => handleExtraDateChange(index, 'date', e.target.value)} 
                            className="w-full bg-zinc-900 border border-white/10 rounded-lg py-2 px-3 focus:outline-none focus:border-orange-500 text-sm" 
                          />
                        </div>
                      </div>
                    ))}
                    {formData.extraDates.length === 0 && (
                      <p className="text-xs text-gray-500 italic">কোনো অতিরিক্ত তারিখ যোগ করতে চাইলে উপরের "+ Add Extra Date" বাটনে ক্লিক করুন।</p>
                    )}
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs uppercase tracking-widest text-gray-500 font-bold mb-2">বুকিংয়ের মূল তারিখ (Main Booking Date) *</label>
                    <div className="relative">
                      <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <input
                        type="date"
                        required
                        value={formData.mainEventDate || formData.weddingDate}
                        onChange={(e) => setFormData({ ...formData, mainEventDate: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs uppercase tracking-widest text-gray-500 font-bold mb-2">অনুষ্ঠানের স্থান (Event Location) *</label>
                    <div className="relative">
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <input
                        type="text"
                        placeholder="যেমন: ধানমন্ডি কমিউনিটি সেন্টার, ঢাকা"
                        required
                        value={formData.eventLocation}
                        onChange={(e) => setFormData({ ...formData, eventLocation: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex gap-4 pt-6">
                  <button onClick={handleBack} className="flex-1 py-4 rounded-xl font-bold uppercase tracking-widest bg-zinc-900 hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2">
                    <ChevronLeft className="w-5 h-5" /> Back
                  </button>
                  <button 
                    onClick={handleNext} 
                    disabled={!formData.mainEventDate || !formData.eventLocation}
                    className="flex-1 py-4 rounded-xl font-bold uppercase tracking-widest bg-orange-500 hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {step === "team" && (
              <motion.div
                key="team"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold mb-6">টিম ও সেবা নির্বাচন (Team & Services)</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">ফটোগ্রাফার সংখ্যা (Photographers)</label>
                    <div className="relative">
                      <Users className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <select
                        value={formData.photographerCount}
                        onChange={(e) => setFormData({ ...formData, photographerCount: parseInt(e.target.value) })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors appearance-none"
                      >
                        {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n} জন ফটোগ্রাফার ({n} Photographer{n > 1 ? 's' : ''})</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">সিনেমাটোগ্রাফার সংখ্যা (Cinematographers)</label>
                    <div className="relative">
                      <Video className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <select
                        value={formData.cinematographerCount}
                        onChange={(e) => setFormData({ ...formData, cinematographerCount: parseInt(e.target.value) })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors appearance-none"
                      >
                        {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n} জন সিনেমাটোগ্রাফার ({n} Cinematographer{n > 1 ? 's' : ''})</option>)}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">ড্রোন কভারেজ (Drone Coverage)</label>
                    <div className="relative">
                      <Plane className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <select
                        value={formData.droneDuration}
                        onChange={(e) => setFormData({ ...formData, droneDuration: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors appearance-none"
                      >
                        <option value="None">কোনো ড্রোন নেই (No Drone)</option>
                        <option value="1 Event">১টি ইভেন্ট (1 Event Coverage)</option>
                        <option value="Full Event">সম্পূর্ণ ইভেন্ট (Full Event Coverage)</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-col gap-3">
                    <button
                      onClick={() => setFormData({ ...formData, instantPhotoDelivery: !formData.instantPhotoDelivery })}
                      className={`w-full flex items-center justify-between p-4 rounded-xl border transition-all ${
                        formData.instantPhotoDelivery 
                          ? "border-orange-500 bg-orange-500/10" 
                          : "border-white/10 bg-zinc-900"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Zap className={`w-5 h-5 ${formData.instantPhotoDelivery ? "text-orange-500" : "text-gray-500"}`} />
                        <span className="text-sm font-bold">তাৎক্ষণিক ছবি ডেলিভারি (Instant Photo Delivery)</span>
                      </div>
                      <span className="text-xs font-black text-orange-500">+৳2,000</span>
                    </button>
                    
                    <div className="grid grid-cols-2 gap-3">
                        <button
                          onClick={() => setFormData({ ...formData, needsAlbum: !formData.needsAlbum })}
                          className={`w-full flex items-center gap-3 p-4 rounded-xl border transition-all ${
                            formData.needsAlbum 
                              ? "border-orange-500 bg-orange-500/10" 
                              : "border-white/10 bg-zinc-900"
                          }`}
                        >
                          <div className={`w-5 h-5 rounded border flex items-center justify-center ${formData.needsAlbum ? "bg-orange-500 border-orange-500" : "border-gray-500"}`}>
                            {formData.needsAlbum && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="w-3 h-3 text-white"><path d="M20 6L9 17l-5-5"/></svg>}
                          </div>
                          <span className="text-sm font-bold">ফটো অ্যালবাম (Include Album)</span>
                        </button>

                        <button
                          onClick={() => setFormData({ ...formData, needsPendrive: !formData.needsPendrive })}
                          className={`w-full flex items-center gap-3 p-4 rounded-xl border transition-all ${
                            formData.needsPendrive 
                              ? "border-orange-500 bg-orange-500/10" 
                              : "border-white/10 bg-zinc-900"
                          }`}
                        >
                          <div className={`w-5 h-5 rounded border flex items-center justify-center ${formData.needsPendrive ? "bg-orange-500 border-orange-500" : "border-gray-500"}`}>
                            {formData.needsPendrive && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className="w-3 h-3 text-white"><path d="M20 6L9 17l-5-5"/></svg>}
                          </div>
                          <span className="text-sm font-bold">পেন ড্রাইভ (Include Pen Drive)</span>
                        </button>
                    </div>
                  </div>
                </div>
                <div className="flex gap-4 pt-6">
                  <button onClick={handleBack} className="flex-1 py-4 rounded-xl font-bold uppercase tracking-widest bg-zinc-900 hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2">
                    <ChevronLeft className="w-5 h-5" /> পেছনে (Back)
                  </button>
                  <button 
                    onClick={handleNext} 
                    className="flex-1 py-4 rounded-xl font-bold uppercase tracking-widest bg-orange-500 hover:bg-orange-600 transition-colors flex items-center justify-center gap-2"
                  >
                    পরবর্তী (Next) <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {step === "contact" && (
              <motion.div
                key="contact"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold mb-6">গ্রাহকের তথ্য (Client Information)</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">পুরো নাম (Full Name) *</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <input
                        type="text"
                        placeholder="আপনার নাম লিখুন (Your Full Name)"
                        required
                        value={formData.clientName}
                        onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">হোয়াটসঅ্যাপ নম্বর (WhatsApp Number) *</label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <input
                        type="tel"
                        placeholder="01XXXXXXXXX"
                        required
                        value={formData.clientWhatsapp}
                        onChange={(e) => setFormData({ ...formData, clientWhatsapp: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">সম্পূর্ণ ঠিকানা (Full Address)</label>
                    <div className="relative">
                      <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <textarea
                        placeholder="আপনার বর্তমান ঠিকানা (Your Address)"
                        value={formData.clientAddress}
                        onChange={(e) => setFormData({ ...formData, clientAddress: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors min-h-[100px]"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex gap-4 pt-6">
                  <button onClick={handleBack} className="flex-1 py-4 rounded-xl font-bold uppercase tracking-widest bg-zinc-900 hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2">
                    <ChevronLeft className="w-5 h-5" /> পেছনে (Back)
                  </button>
                  <button 
                    onClick={handleNext} 
                    disabled={!formData.clientName || !formData.clientWhatsapp}
                    className="flex-1 py-4 rounded-xl font-bold uppercase tracking-widest bg-orange-500 hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    পরবর্তী (Next) <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {step === "payment" && (
              <motion.div
                key="payment"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <h2 className="text-2xl font-bold mb-6">নিশ্চিতকরণ ও পেমেন্ট (Confirm & Pay)</h2>
                
                {/* Summary Card */}
                <div className="bg-zinc-900 rounded-2xl p-6 border border-white/5 space-y-4">
                  <div className="flex justify-between items-center pb-4 border-bottom border-white/5">
                    <span className="text-gray-400">প্যাকেজ (Package)</span>
                    <span className="font-bold">{formData.packageName}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-400">মূল প্যাকেজ মূল্য (Base Price)</span>
                    <span>৳{formData.basePrice.toLocaleString()}</span>
                  </div>
                  {formData.instantPhotoDelivery && (
                    <div className="flex justify-between items-center text-orange-500 text-sm">
                      <span>তাৎক্ষণিক ছবি ডেলিভারি (Instant Photo Delivery)</span>
                      <span>+৳2,000</span>
                    </div>
                  )}
                  {formData.needsAlbum && (
                    <div className="flex justify-between items-center text-blue-400 text-sm">
                      <span>ফটো অ্যালবাম (Photo Album)</span>
                      <span>যুক্ত আছে (Included)</span>
                    </div>
                  )}
                  {formData.needsPendrive && (
                    <div className="flex justify-between items-center text-blue-400 text-sm">
                      <span>পেন ড্রাইভ ডেলিভারি (Pen Drive Delivery)</span>
                      <span>যুক্ত আছে (Included)</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-4 border-t border-white/10">
                    <span className="text-lg font-bold">মোট সর্বমোট মূল্য (Total Amount)</span>
                    <span className="text-2xl font-black text-orange-500">৳{totalPrice.toLocaleString()}</span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">অগ্রিম পেমেন্ট (Advance Payment - ৳)</label>
                    <div className="relative">
                      <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <input
                        type="number"
                        placeholder="যেমন: 5000"
                        value={formData.advancePayment}
                        onChange={(e) => setFormData({ ...formData, advancePayment: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                    </div>
                  </div>
                  <div className="flex justify-between items-center text-sm px-2">
                    <span className="text-gray-400">বকেয়া পরিমাণ (Due Amount)</span>
                    <span className="font-bold text-red-500">৳{dueAmount.toLocaleString()}</span>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-gray-400 font-bold mb-2">প্রেরক নম্বর (Sender Number - bKash/Nagad)</label>
                    <div className="relative">
                      <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-orange-500" />
                      <input
                        type="tel"
                        placeholder="যে নম্বর থেকে টাকা পাঠিয়েছেন (The number you paid from)"
                        value={formData.senderNumber}
                        onChange={(e) => setFormData({ ...formData, senderNumber: e.target.value })}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:border-orange-500 transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {/* Terms Accordion */}
                <div className="space-y-2 pt-4">
                  <h3 className="text-sm font-bold uppercase tracking-widest text-gray-400 mb-3 flex items-center gap-2">
                    <Info className="w-4 h-4" /> শর্তাবলী (Terms & Conditions)
                  </h3>
                  {TERMS.map((term, i) => (
                    <div key={i} className="border border-white/5 rounded-xl overflow-hidden">
                      <button 
                        onClick={() => setExpandedTerm(expandedTerm === i ? null : i)}
                        className="w-full flex items-center justify-between p-4 bg-zinc-900/50 hover:bg-zinc-900 transition-colors"
                      >
                        <span className="text-sm font-bold">{term.title}</span>
                        <ChevronDown className={`w-4 h-4 transition-transform ${expandedTerm === i ? "rotate-180" : ""}`} />
                      </button>
                      <AnimatePresence>
                        {expandedTerm === i && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="bg-zinc-950 px-4 py-3 text-xs text-gray-400 leading-relaxed"
                          >
                            {term.content}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>

                {error && <p className="text-red-500 text-sm">{error}</p>}

                <div className="flex gap-4 pt-6">
                  <button onClick={handleBack} className="flex-1 py-4 rounded-xl font-bold uppercase tracking-widest bg-zinc-900 hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2">
                    <ChevronLeft className="w-5 h-5" /> Back
                  </button>
                  <button 
                    onClick={handleSubmit}
                    disabled={isSubmitting}
                    className="flex-1 py-4 rounded-xl font-bold uppercase tracking-widest bg-orange-500 hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-[0_0_30px_rgba(249,115,22,0.3)]"
                  >
                    {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Confirm Booking"}
                  </button>
                </div>
              </motion.div>
            )}

            {step === "success" && (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-10 space-y-6"
              >
                <div className="w-20 h-20 bg-orange-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-[0_0_30px_rgba(249,115,22,0.4)]">
                  <CheckCircle2 className="w-12 h-12 text-white" />
                </div>
                <h2 className="text-3xl font-black tracking-tighter">Booking Received!</h2>
                <p className="text-gray-400 max-w-md mx-auto">
                  Thank you, <span className="text-white font-bold">{formData.clientName}</span>! Your booking for <span className="text-orange-500 font-bold">{formData.packageName}</span> on <span className="text-white font-bold">{formData.mainEventDate}</span> has been received.
                </p>
                <div className="bg-zinc-900 rounded-2xl p-6 border border-white/5 max-w-sm mx-auto text-left space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Total Amount</span>
                    <span className="font-bold">৳{totalPrice.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-500">Advance Paid</span>
                    <span className="font-bold text-orange-500">৳{(parseFloat(formData.advancePayment) || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-xs pt-2 border-t border-white/5">
                    <span className="text-gray-500">Due Amount</span>
                    <span className="font-bold text-red-500">৳{dueAmount.toLocaleString()}</span>
                  </div>
                </div>
                <p className="text-gray-500 text-sm">
                  Our team will contact you on <span className="text-white font-bold">{formData.clientWhatsapp}</span> shortly.
                </p>
                <button 
                  onClick={() => window.location.href = "/"}
                  className="px-8 py-4 rounded-xl font-bold uppercase tracking-widest bg-orange-500 hover:bg-orange-600 transition-all mt-8"
                >
                  Back to Home
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
