import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Play, X } from "lucide-react";
import { websiteContent } from "../../data/content";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../../lib/firebase";

export default function Films() {
  const [films, setFilms] = useState<any[]>([]);
  const [activeVideo, setActiveVideo] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, "films"), orderBy("createdAt", "desc")),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setFilms(docs.length > 0 ? docs : websiteContent.films);
      },
      (err) => handleFirestoreError(err, OperationType.GET, "films")
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (activeVideo) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [activeVideo]);

  const featuredFilm = films.find(f => f.isFeatured) || films[0];
  const regularFilms = films.filter(f => !f.isFeatured);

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
            <span className="text-orange-500">Films</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="text-gray-400 max-w-3xl mx-auto text-lg md:text-xl leading-relaxed font-['Hind_Siliguri']"
          >
            Every love story has a rhythm—a melody of fleeting glances, joyous tears, and unspoken promises. Our cinematic films don't just record events; they weave the raw, unscripted magic of your special day into a timeless visual symphony. Relive the laughter, the vows, and the breathtaking moments exactly as you felt them.
          </motion.p>
        </div>

        {/* Featured Film */}
        {featuredFilm && (
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="mb-16 relative group cursor-pointer overflow-hidden rounded-2xl shadow-2xl"
            onClick={() => setActiveVideo(featuredFilm.youtubeId)}
          >
            <div className="aspect-video w-full relative">
              <img 
                src={featuredFilm.thumbnail} 
                alt={featuredFilm.title}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-black/30 group-hover:bg-black/40 transition-colors duration-300" />
              
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-6 text-center">
                <div className="relative">
                  <motion.div 
                    animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className="absolute inset-0 bg-white/30 rounded-full blur-md"
                  />
                  <div className="bg-white/90 text-black p-5 rounded-full relative z-10 shadow-lg transform transition-transform group-hover:scale-110">
                    <Play size={32} className="ml-1" />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Regular Films Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {regularFilms.map((film, index) => (
            <motion.div
              key={film.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.6 + (index * 0.1) }}
              className="relative group cursor-pointer overflow-hidden rounded-xl shadow-lg"
              onClick={() => setActiveVideo(film.youtubeId)}
            >
              <div className="aspect-video w-full relative">
                <img 
                  src={film.thumbnail} 
                  alt={film.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/40 group-hover:bg-black/50 transition-colors duration-300" />
                
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4 text-center">
                  <div className="relative">
                    <motion.div 
                      animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                      transition={{ repeat: Infinity, duration: 2 }}
                      className="absolute inset-0 bg-white/20 rounded-full blur-sm"
                    />
                    <div className="bg-white/80 text-black p-3 rounded-full relative z-10 shadow-md transform transition-transform group-hover:scale-110">
                      <Play size={20} className="ml-1" />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Video Modal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {activeVideo && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[999999] bg-black/95 backdrop-blur-sm flex items-center justify-center p-4 md:p-12"
              style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
              onClick={() => setActiveVideo(null)}
            >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                className="relative w-full max-w-5xl aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-white/10"
                onClick={(e) => e.stopPropagation()}
              >
                <button 
                  onClick={(e) => { e.stopPropagation(); setActiveVideo(null); }}
                  className="absolute top-3 right-3 md:top-6 md:right-6 text-white hover:text-white bg-black/40 hover:bg-red-600 p-2 md:p-3 rounded-full transition-all duration-300 z-[100000] shadow-xl hover:scale-110 backdrop-blur-md border border-white/20"
                >
                  <X size={24} strokeWidth={2.5} />
                </button>
                <iframe 
                  width="100%" 
                  height="100%" 
                  src={`https://www.youtube.com/embed/${activeVideo}?autoplay=1`} 
                  title="YouTube video player" 
                  frameBorder="0" 
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                  allowFullScreen
                  className="w-full h-full"
                ></iframe>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
