import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { DriveGallery } from "../../../components/DriveGallery";
import { StorageService } from "../../../services/storageService";
import { BookingData } from "../../../types";
import { FolderOpen, Heart, Calendar, ImageIcon, Lock, Unlock, X } from "lucide-react";
import { collection, getDocs, query, orderBy } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { websiteContent } from "../../data/content";

export default function FindMyPhotos() {
  const [otherEvents, setOtherEvents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openGalleryUrl, setOpenGalleryUrl] = useState<string | null>(null);
  const [galleryTitle, setGalleryTitle] = useState<string>('');
  const [eventPins, setEventPins] = useState<Record<string, string>>({});
  const [unlockedEvents, setUnlockedEvents] = useState<Record<string, boolean>>({});
  const [pinErrors, setPinErrors] = useState<Record<string, string>>({});
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 100;

  useEffect(() => {
    const loadEvents = async () => {
      try {
        // 1. Fetch from Supabase (Bookings)
        const allBookings = await StorageService.fetchBookings();
        const supabaseEvents = allBookings
          .filter(b => 
            b.isPublic !== false && 
            (b.galleryLink || b.videoGalleryLink)
          )
          .map(b => ({
            id: b.id,
            title: b.groomName && b.brideName ? `${b.groomName} & ${b.brideName}` : b.eventLocation || 'Wedding Event',
            date: b.bookingDate,
            type: b.packageName || 'Wedding',
            pin: b.eventPin || '',
            galleryLink: b.galleryLink || b.videoGalleryLink || (b as any).googleDriveLink || (b as any).driveLink || (b as any).link || '',
            source: 'supabase'
          }));

        // 2. Fetch from Firestore (Events)
        const firestoreEventsSnapshot = await getDocs(query(collection(db, "events"), orderBy("createdAt", "desc")));
        const firestoreEvents = firestoreEventsSnapshot.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            // Normalize field names
            galleryLink: data.galleryLink || data.link || data.googleDriveLink || data.driveLink || '',
            source: 'firestore'
          };
        }) as any[];

        // 3. Static Events (Backup)
        const staticEvents = (websiteContent.findMyPhotos || []).map(e => ({
          id: `static-${e.id}`,
          title: e.title,
          date: e.date,
          type: e.type,
          pin: '',
          galleryLink: '',
          source: 'static'
        }));

        // 4. Merge and Sort
        const mergedEvents = [...firestoreEvents, ...supabaseEvents, ...staticEvents];
        
        // Remove duplicates by ID and ensure we don't filter out things that should be visible
        const uniqueEvents = mergedEvents.reduce((acc, curr) => {
          const exists = acc.find((item: any) => item.id === curr.id);
          if (!exists) acc.push(curr);
          return acc;
        }, [] as any[]);

        // Sort by Date (newest first)
        uniqueEvents.sort((a, b) => {
          const dateA = new Date(a.date || 0).getTime();
          const dateB = new Date(b.date || 0).getTime();
          return dateB - dateA;
        });
        
        setOtherEvents(uniqueEvents);
      } catch (error) {
        console.error("Failed to fetch events:", error);
      } finally {
        setLoading(false);
      }
    };
    loadEvents();
  }, []);

  useEffect(() => {
    if (openGalleryUrl) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => {
      document.body.style.overflow = 'auto';
    };
  }, [openGalleryUrl]);

  return (
    <div className="bg-black text-white min-h-screen pt-32 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <motion.h1
            initial={{ opacity: 0, y: 30, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            className="text-5xl md:text-7xl font-black tracking-tighter mb-6"
          >
            Find My <span className="text-orange-500">Photos</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="text-gray-400 max-w-3xl mx-auto text-lg md:text-xl leading-relaxed font-['Hind_Siliguri']"
          >
            Browse photos and videos from our public events. Use our AI Face Recognition to instantly find all your photos.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.95, filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          transition={{ delay: 0.4, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="bg-zinc-950 border border-white/10 rounded-3xl p-6 md:p-12 shadow-[0_0_50px_rgba(0,0,0,0.5)]"
        >
          <h2 className="text-2xl md:text-3xl font-bold mb-8 flex items-center gap-3">
            <FolderOpen className="text-orange-500" /> Others Events Photos
          </h2>
          
          {loading ? (
            <div className="text-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-500 mx-auto"></div>
              <p className="text-gray-400 mt-4">Loading events...</p>
            </div>
          ) : otherEvents.length === 0 ? (
            <div className="text-center py-20 bg-zinc-900/50 rounded-2xl border border-white/5">
              <p className="text-gray-500">No public events available right now.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {otherEvents.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((b, index) => {
                  const isUnlocked = !b.pin || unlockedEvents[b.id];
                  return (
                    <motion.div 
                      initial={{ opacity: 0, y: 30, scale: 0.95, filter: "blur(10px)" }}
                      animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
                      transition={{ delay: 0.1 + (index % itemsPerPage) * 0.1, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                      key={b.id} 
                      className="bg-zinc-900 p-6 rounded-2xl border border-white/10 hover:border-orange-500/50 transition-colors group flex flex-col"
                    >
                      <div className="flex items-center justify-center w-12 h-12 bg-orange-500/10 text-orange-500 rounded-full mb-6 group-hover:scale-110 transition-transform">
                        <Heart size={24} />
                      </div>
                      <h3 className="font-bold text-xl text-white mb-2">
                        {b.title}
                      </h3>
                      <p className="text-sm text-gray-400 mb-6 flex items-center gap-2">
                        <Calendar size={14} className="text-orange-500" /> {b.date}
                      </p>
                      
                      {!isUnlocked ? (
                        <div className="mt-auto pt-6 border-t border-white/10 flex flex-col gap-3">
                          <p className="text-xs text-gray-400 flex items-center gap-1">
                            <Lock size={12} /> Enter PIN to unlock gallery
                          </p>
                          <div className="flex gap-2">
                            <input 
                              type="text" 
                              placeholder="Event PIN"
                              className="flex-1 bg-black border border-white/20 p-2.5 rounded-lg text-sm uppercase outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all"
                              value={eventPins[b.id] || ''}
                              onChange={e => setEventPins({...eventPins, [b.id]: e.target.value})}
                            />
                            <button 
                              className="bg-orange-500 text-white px-4 py-2.5 rounded-lg text-sm font-bold hover:bg-orange-600 transition-colors flex items-center gap-1"
                              onClick={() => {
                                const enteredPin = eventPins[b.id]?.trim().toUpperCase();
                                if (enteredPin === b.pin?.toUpperCase()) {
                                  setUnlockedEvents({...unlockedEvents, [b.id]: true});
                                  setPinErrors({...pinErrors, [b.id]: ''});
                                } else {
                                  setPinErrors({...pinErrors, [b.id]: 'Invalid PIN'});
                                }
                              }}
                            >
                              <Unlock size={16} />
                            </button>
                          </div>
                          {pinErrors[b.id] && <p className="text-red-500 text-xs">{pinErrors[b.id]}</p>}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3 mt-auto pt-6 border-t border-white/10">
                          {b.galleryLink ? (
                            <button 
                              onClick={() => {
                                setGalleryTitle(`${b.title} - Photos`);
                                setOpenGalleryUrl(b.galleryLink);
                              }} 
                              className="w-full flex items-center justify-center gap-2 bg-white text-black px-4 py-3 rounded-lg text-sm font-bold hover:bg-gray-200 transition-colors shadow-lg"
                            >
                              <ImageIcon size={16}/> View Photos
                            </button>
                          ) : (
                            <div className="text-center py-3 bg-zinc-800/50 rounded-lg border border-white/5">
                              <p className="text-orange-500/80 text-sm font-bold animate-pulse">Gallery Coming Soon</p>
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
              
              {/* Pagination Controls */}
              {Math.ceil(otherEvents.length / itemsPerPage) > 1 && (
                <div className="flex justify-center mt-12 gap-2">
                  <button 
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="px-4 py-2 rounded-lg bg-zinc-900 border border-white/10 text-white disabled:opacity-50 hover:bg-zinc-800 transition-colors"
                  >
                    Prev
                  </button>
                  {Array.from({ length: Math.ceil(otherEvents.length / itemsPerPage) }, (_, i) => i + 1).map(page => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`w-10 h-10 rounded-lg border transition-colors ${currentPage === page ? 'bg-orange-500 border-orange-500 text-white' : 'bg-zinc-900 border-white/10 text-gray-400 hover:text-white hover:bg-zinc-800'}`}
                    >
                      {page}
                    </button>
                  ))}
                  <button 
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(otherEvents.length / itemsPerPage)))}
                    disabled={currentPage === Math.ceil(otherEvents.length / itemsPerPage)}
                    className="px-4 py-2 rounded-lg bg-zinc-900 border border-white/10 text-white disabled:opacity-50 hover:bg-zinc-800 transition-colors"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </motion.div>
      </div>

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
