import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { Download, ScanFace, Play, Calendar, X, ChevronLeft, ChevronRight } from "lucide-react";
import { websiteContent } from "../../data/content";
import { TeamMember } from "../../types";
import { collection, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../../lib/firebase";

const getInitialSlides = (): string[] => {
  try {
    const cached = localStorage.getItem('chitroborno_hero_slides');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (e) {
    // Ignore cache errors
  }
  // High quality elegant dark/wedding default fallback
  return [
    'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=1920',
    'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=1920'
  ];
};

export default function Home() {
  const { hero, testimonials, about } = websiteContent;
  const [currentSlide, setCurrentSlide] = useState(0);
  const [photos, setPhotos] = useState<any[]>([]);
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const sliderRef = useRef<HTMLDivElement>(null);

  const scrollSlider = (direction: 'left' | 'right') => {
    if (sliderRef.current) {
      const scrollAmount = window.innerWidth > 768 ? 500 : 300;
      sliderRef.current.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
    }
  };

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
  const [films, setFilms] = useState<any[]>([]);
  const [slides, setSlides] = useState<string[]>(getInitialSlides());
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => slides.length > 0 ? (prev + 1) % slides.length : 0);
    }, 5000);
    return () => clearInterval(timer);
  }, [slides.length]);

  useEffect(() => {
    // Fetch from Firestore
    const unsubSlides = onSnapshot(
      query(collection(db, "hero_slides"), orderBy("createdAt", "desc")),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => (doc.data() as any).url);
        if (docs.length > 0) {
          setSlides(docs);
          localStorage.setItem('chitroborno_hero_slides', JSON.stringify(docs));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, "hero_slides")
    );
    const unsubPhotos = onSnapshot(
      query(collection(db, "photos"), orderBy("createdAt", "desc"), limit(100)),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        if (docs.length > 0) {
          const featuredPhotos = docs.filter((d: any) => d.isFeatured);
          
          let selected: any[] = [...featuredPhotos];
          
          if (selected.length < 5) {
            const weddingPhotos = docs.filter((d: any) => d.category === 'Wedding' && !d.isFeatured);
            const holudPhotos = docs.filter((d: any) => d.category === 'Holud' && !d.isFeatured);
            const receptionPhotos = docs.filter((d: any) => d.category === 'Reception' && !d.isFeatured);
            const portraitPhotos = docs.filter((d: any) => d.category === 'Portraits' && !d.isFeatured);
            
            // Priority: 2 Wedding, 1 Holud, 1 Reception, 1 Portrait
            if (weddingPhotos.length > 0) selected.push(weddingPhotos[0]);
            if (weddingPhotos.length > 1) selected.push(weddingPhotos[1]);
            if (holudPhotos.length > 0) selected.push(holudPhotos[0]);
            if (receptionPhotos.length > 0) selected.push(receptionPhotos[0]);
            if (portraitPhotos.length > 0) selected.push(portraitPhotos[0]);
            
            // Fill remaining slots from most recent photos, EXCLUDING Corporate
            const remaining = docs.filter((d: any) => 
              !selected.find(s => s.id === d.id) && 
              d.category !== 'Corporate'
            );
            
            while (selected.length < 5 && remaining.length > 0) {
              selected.push(remaining.shift());
            }
          }
          
          setPhotos(selected.slice(0, 5));
        } else {
          // Fallback to specific photos if database is empty
          const fallbackPhotos = [
            { id: 'f1', url: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=800', category: 'Wedding' },
            { id: 'f2', url: 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&q=80&w=800', category: 'Holud' },
            { id: 'f3', url: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=800', category: 'Reception' },
            { id: 'f4', url: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&q=80&w=800', category: 'Portraits' },
            { id: 'f5', url: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&q=80&w=800', category: 'Wedding' }
          ];
          setPhotos(fallbackPhotos);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, "photos")
    );

    const unsubEvents = onSnapshot(
      query(collection(db, "events"), orderBy("createdAt", "desc"), limit(6)),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setEvents(docs.length > 0 ? docs : websiteContent.findMyPhotos);
      },
      (err) => handleFirestoreError(err, OperationType.GET, "events")
    );

    const unsubFilms = onSnapshot(
      query(collection(db, "films"), orderBy("createdAt", "desc"), limit(3)),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setFilms(docs.length > 0 ? docs : websiteContent.films);
      },
      (err) => handleFirestoreError(err, OperationType.GET, "films")
    );

    const unsubTeam = onSnapshot(
      query(collection(db, "team"), orderBy("order", "asc"), limit(3)),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TeamMember));
        if (docs.length > 0) {
          setTeamMembers(docs);
        } else {
          const demoTeam = websiteContent.about.team.map(m => ({
            ...m, 
            id: `demo-${m.id}`, 
            isDemo: true,
            facebook: m.social?.facebook,
            instagram: m.social?.instagram
          }));
          setTeamMembers(demoTeam.slice(0, 3));
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, "team")
    );

    return () => {
      unsubEvents();
      unsubFilms();
      unsubSlides();
      unsubTeam();
      unsubPhotos();
    };
  }, []);

  return (
    <div className="bg-black text-white font-sans">
      {/* Hero Section */}
      <section className="relative h-screen flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 z-0 bg-black">
          <AnimatePresence mode="wait">
            {slides.length > 0 && (
              <motion.img
                key={currentSlide}
                initial={{ opacity: 0, scale: 1.05 }}
                animate={{ opacity: 0.8, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.5, ease: "easeInOut" }}
                src={slides[currentSlide]}
                alt="Hero Background"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
          </AnimatePresence>
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/30 to-black z-10" />
        </div>

        <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center mt-16">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.3, delayChildren: 0.4 },
              },
            }}
          >
            <motion.div
              initial="hidden"
              animate="visible"
              variants={{
                hidden: { opacity: 0 },
                visible: {
                  opacity: 1,
                  transition: { staggerChildren: 0.1, delayChildren: 0.3 },
                },
              }}
              className="flex flex-col items-center justify-center"
            >
              {/* Bengali Title with Glow and Float Animation */}
              <motion.div
                variants={{
                  hidden: { opacity: 0, y: 20, filter: "blur(10px)" },
                  visible: {
                    opacity: 1, y: 0, filter: "blur(0px)",
                    transition: { duration: 1.2, ease: [0.22, 1, 0.36, 1] },
                  },
                }}
                animate={{
                  y: [0, -5, 0],
                }}
                transition={{
                  duration: 4,
                  repeat: Infinity,
                  ease: "easeInOut"
                }}
                className="relative mb-2"
              >
                <span 
                  className="text-5xl md:text-7xl lg:text-8xl font-bold text-orange-500 drop-shadow-[0_0_15px_rgba(249,115,22,0.4)]" 
                  style={{ fontFamily: "'Hind Siliguri', sans-serif" }}
                >
                  {hero.title.split(" - ")[0]}
                </span>
              </motion.div>

              {/* English Title with Letter Animation */}
              <motion.h1
                className="flex flex-wrap justify-center gap-[0.1em] mb-6"
                style={{ fontFamily: "'Cinzel', serif" }}
              >
                {hero.title.split(" - ")[1].split("").map((char, index) => (
                  <motion.span
                    key={index}
                    variants={{
                      hidden: { opacity: 0, y: 20, rotateX: -90 },
                      visible: { 
                        opacity: 1, y: 0, rotateX: 0,
                        transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
                      }
                    }}
                    className="text-3xl md:text-5xl lg:text-6xl font-black tracking-[0.15em] text-transparent bg-clip-text bg-gradient-to-b from-white via-gray-200 to-gray-500 uppercase inline-block"
                  >
                    {char === " " ? "\u00A0" : char}
                  </motion.span>
                ))}
              </motion.h1>

              <motion.div 
                variants={{
                  hidden: { opacity: 0, scaleX: 0 },
                  visible: { opacity: 0.4, scaleX: 1, transition: { duration: 2, ease: "circOut", delay: 1 } }
                }}
                className="w-48 h-[1px] bg-gradient-to-r from-transparent via-orange-500 to-transparent mb-6" 
              />

              <motion.p
                variants={{
                  hidden: { opacity: 0, y: 10, filter: "blur(5px)" },
                  visible: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 1.2, ease: "easeOut", delay: 1.2 } },
                }}
                className="text-base md:text-lg text-gray-400 font-light tracking-[0.2em] uppercase mb-12 max-w-2xl mx-auto"
              >
                {hero.subtitle}
              </motion.p>
            </motion.div>

            <motion.div
              variants={{
                hidden: { opacity: 0, scale: 0.9, filter: "blur(10px)" },
                visible: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { duration: 1, ease: [0.22, 1, 0.36, 1] } },
              }}
              className="flex flex-col sm:flex-row items-center justify-center gap-6"
            >
              <a
                href={hero.appDownloadLink}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative inline-flex items-center justify-center gap-3 px-8 py-4 bg-white text-black rounded-full font-bold uppercase tracking-widest hover:bg-gray-100 transition-colors"
              >
                <Download className="w-5 h-5 relative z-10" />
                <span className="relative z-10">
                  Download App
                </span>
              </a>

              <Link
                to="/find-my-photos"
                className="group inline-flex items-center justify-center gap-3 px-8 py-4 bg-zinc-900 border border-zinc-800 text-white rounded-full font-bold uppercase tracking-widest hover:bg-zinc-800 hover:border-orange-500/50 transition-all"
              >
                <ScanFace className="w-5 h-5 text-orange-500" />
                <span>Find My Photos</span>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Quote Section */}
      <section className="py-20 px-4 bg-black text-center border-b border-white/10">
        <div className="max-w-5xl mx-auto">
          <h3 className="text-xl md:text-3xl font-light leading-relaxed text-gray-300 italic font-['Hind_Siliguri']">
            " Chitroborno cares about preserving your every special moment and emotion so that when you look back in the distant future, you can still experience the joy you felt in that moment "
          </h3>
        </div>
      </section>

      {/* Featured Photos Section (Split Layout) */}
      <section className="py-20 px-4 bg-black">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-center gap-6 mb-16">
            <div className="h-px bg-white/20 flex-1 max-w-[150px]" />
            <h2 className="text-3xl md:text-4xl font-bold text-white tracking-wide">
              Featured Photos
            </h2>
            <div className="h-px bg-white/20 flex-1 max-w-[150px]" />
          </div>

          <div className="flex flex-col lg:flex-row gap-16 items-center">
            {/* Left side text */}
            <div className="lg:w-1/3 text-left">
              <h3 className="text-3xl md:text-5xl font-bold mb-8 leading-tight">
                One Of The Best Wedding Photographers
              </h3>
              <p className="text-gray-400 text-base md:text-lg leading-relaxed mb-6 font-['Hind_Siliguri']">
                Chitroborno is known as one of the best wedding photographers in Bangladesh. We know the value of cheerful moments and emotions in a wedding that flow throughout the journey.
              </p>
              <p className="text-gray-400 text-base md:text-lg leading-relaxed mb-10 font-['Hind_Siliguri']">
                We care about preserving your every special moment and emotion so that when you look back in the distant future, you can still experience the joy you felt in that moment.
              </p>
              <Link
                to="/photos"
                className="inline-flex items-center text-base font-bold uppercase tracking-widest hover:text-orange-500 transition-colors group"
              >
                <span className="w-8 h-px bg-white group-hover:bg-orange-500 mr-4 transition-colors" />
                SEE MORE
              </Link>
            </div>

            {/* Right side masonry grid */}
            <div className="lg:w-2/3 w-full">
              <div className="columns-2 md:columns-3 gap-2 md:gap-4 w-full">
                {photos.length > 0 && (
                  <>
                    {/* Main Feature */}
                    {photos[0] && (
                      <div className="break-inside-avoid overflow-hidden rounded-xl md:rounded-2xl group relative shadow-xl mb-2 md:mb-4">
                        <img src={photos[0].url} alt={photos[0].category} loading="lazy" decoding="async" className="w-full h-auto object-contain transition-transform duration-1000 group-hover:scale-110" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      </div>
                    )}
                    
                    {/* Image 1 */}
                    {photos[1] && (
                      <div className="break-inside-avoid overflow-hidden rounded-xl md:rounded-2xl group relative shadow-xl mb-2 md:mb-4">
                        <img src={photos[1].url} alt={photos[1].category} loading="lazy" decoding="async" className="w-full h-auto object-contain transition-transform duration-1000 group-hover:scale-110" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      </div>
                    )}

                    {/* Image 2 */}
                    {photos[2] && (
                      <div className="break-inside-avoid overflow-hidden rounded-xl md:rounded-2xl group relative shadow-xl mb-2 md:mb-4">
                        <img src={photos[2].url} alt={photos[2].category} loading="lazy" decoding="async" className="w-full h-auto object-contain transition-transform duration-1000 group-hover:scale-110" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      </div>
                    )}

                    {/* Image 3 */}
                    {photos[3] && (
                      <div className="break-inside-avoid overflow-hidden rounded-xl md:rounded-2xl group relative shadow-xl hidden md:block mb-2 md:mb-4">
                        <img src={photos[3].url} alt={photos[3].category} loading="lazy" decoding="async" className="w-full h-auto object-contain transition-transform duration-1000 group-hover:scale-110" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      </div>
                    )}

                    {/* Image 4 */}
                    {photos[4] && (
                      <div className="break-inside-avoid overflow-hidden rounded-xl md:rounded-2xl group relative shadow-xl hidden md:block mb-2 md:mb-4">
                        <img src={photos[4].url} alt={photos[4].category} loading="lazy" decoding="async" className="w-full h-auto object-contain transition-transform duration-1000 group-hover:scale-110" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Films Section */}
      <section className="py-20 bg-black">
        <div className="max-w-6xl mx-auto px-4 relative">
          <div className="flex items-center justify-center gap-6 mb-16">
            <div className="h-px bg-white/20 flex-1 max-w-[150px]" />
            <h2 className="text-3xl md:text-4xl font-bold text-white tracking-wide">
              Featured Films
            </h2>
            <div className="h-px bg-white/20 flex-1 max-w-[150px]" />
          </div>

          <div className="relative group/slider">
            <button 
              onClick={() => scrollSlider('left')}
              className="absolute left-2 top-1/2 -translate-y-1/2 z-10 bg-black/60 hover:bg-black/90 text-white p-2 md:p-3 rounded-full backdrop-blur-sm border border-white/20 opacity-0 group-hover/slider:opacity-100 transition-opacity duration-300"
            >
              <ChevronLeft className="w-6 h-6 md:w-8 md:h-8" />
            </button>
            <button 
              onClick={() => scrollSlider('right')}
              className="absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-black/60 hover:bg-black/90 text-white p-2 md:p-3 rounded-full backdrop-blur-sm border border-white/20 opacity-0 group-hover/slider:opacity-100 transition-opacity duration-300"
            >
              <ChevronRight className="w-6 h-6 md:w-8 md:h-8" />
            </button>

            <div 
              ref={sliderRef}
              className="flex overflow-x-auto snap-x snap-mandatory gap-4 md:gap-6 pb-8 hide-scrollbar scroll-smooth"
            >
              {films.map((film, index) => (
                <motion.div
                  key={film.id || index}
                  initial={{ opacity: 0, scale: 0.95 }}
                  whileInView={{ opacity: 1, scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.2 }}
                  className="group relative cursor-pointer w-[85vw] md:w-[60vw] lg:w-[40vw] max-w-[500px] snap-start shrink-0"
                  onClick={() => setActiveVideo(film.youtubeId)}
                >
                  <div className="aspect-video overflow-hidden rounded-xl md:rounded-2xl shadow-xl">
                  <img
                    src={film.thumbnail}
                    alt={film.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-16 h-16 bg-orange-500 rounded-full flex items-center justify-center">
                      <Play className="w-8 h-8 text-white fill-current" />
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
          </div>
          
          <div className="mt-8 text-center">
            <Link
              to="/films"
              className="inline-block border-2 border-white px-8 py-2 text-sm font-bold hover:bg-white hover:text-black transition-colors duration-300"
            >
              Watch More
            </Link>
          </div>
        </div>
      </section>

      {/* Find My Photos Section (Replacing Featured Albums) */}
      <section className="py-20 bg-black overflow-hidden">
        <div className="max-w-6xl mx-auto px-4 mb-12">
          <div className="flex items-center justify-center gap-6">
            <div className="h-px bg-white/20 flex-1 max-w-[150px]" />
            <h2 className="text-3xl md:text-4xl font-bold text-white tracking-wide">
              Find My Photos
            </h2>
            <div className="h-px bg-white/20 flex-1 max-w-[150px]" />
          </div>
        </div>

        <div className="relative flex overflow-hidden group">
          <div className="absolute top-0 bottom-0 left-0 w-16 md:w-32 bg-gradient-to-r from-black to-transparent z-10 pointer-events-none" />
          <div className="absolute top-0 bottom-0 right-0 w-16 md:w-32 bg-gradient-to-l from-black to-transparent z-10 pointer-events-none" />

          <motion.div
            className="flex gap-6 w-max px-3"
            animate={{ x: ["0%", "-50%"] }}
            transition={{ ease: "linear", duration: Math.max(events.length * 20, 60), repeat: Infinity }}
          >
            {[...events, ...events, ...events, ...events].map((event, index) => (
              <div key={event.id ? `${event.id}-${index}` : index} className="w-[300px] md:w-[400px] shrink-0 bg-zinc-900/80 rounded-2xl p-6 md:p-8 border border-white/5 hover:border-orange-500/30 transition-all duration-500">
                <div className="w-12 h-12 rounded-full bg-orange-500/10 flex items-center justify-center mb-6 group-hover:bg-orange-500/20 transition-colors">
                  <ScanFace className="w-6 h-6 text-orange-500" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-3">{event.title}</h3>
                <div className="flex items-center text-gray-400 text-base mb-8">
                  <Calendar className="w-5 h-5 mr-2" />
                  {event.date}
                </div>
                <div className="border-t border-white/10 pt-6">
                  <p className="text-sm text-gray-400 mb-3 flex items-center">
                    <Download className="w-4 h-4 mr-2" />
                    Enter PIN to unlock gallery
                  </p>
                  <div className="flex gap-2">
                    <input 
                      type="password" 
                      placeholder="EVENT PIN" 
                      className="flex-1 bg-black border border-white/10 rounded-lg px-4 py-3 text-base text-white focus:outline-none focus:border-orange-500"
                    />
                    <button className="bg-orange-500 hover:bg-orange-600 text-white p-3 rounded-lg transition-colors shrink-0">
                      <Download className="w-6 h-6" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        <div className="mt-12 text-center relative z-20">
          <Link
            to="/find-my-photos"
            className="inline-block border-2 border-white px-8 py-2 text-sm font-bold hover:bg-white hover:text-black transition-colors duration-300"
          >
            View More
          </Link>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-24 bg-black text-center overflow-hidden">
        <div className="max-w-5xl mx-auto px-4 mb-16">
          <div className="flex items-center justify-center gap-4 mb-8">
            <div className="h-px bg-white/20 flex-1 max-w-[100px]" />
            <h2 className="text-3xl md:text-4xl font-bold text-white tracking-wide">
              Our Customers Feedback
            </h2>
            <div className="h-px bg-white/20 flex-1 max-w-[100px]" />
          </div>
          <p className="text-gray-400 text-base md:text-lg max-w-3xl mx-auto font-['Hind_Siliguri']">
            Trusted by over 100 couples to preserve their most cherished memories. Here are a few words from those who have experienced the magic of Chitroborno.
          </p>
        </div>
          
        <div className="relative flex overflow-hidden group">
          <div className="absolute top-0 bottom-0 left-0 w-16 md:w-32 bg-gradient-to-r from-black to-transparent z-10 pointer-events-none" />
          <div className="absolute top-0 bottom-0 right-0 w-16 md:w-32 bg-gradient-to-l from-black to-transparent z-10 pointer-events-none" />

          <motion.div
            className="flex gap-6 w-max px-3"
            animate={{ x: ["-50%", "0%"] }}
            transition={{ ease: "linear", duration: 120, repeat: Infinity }}
          >
            {[...testimonials, ...testimonials].map((testimonial, index) => (
              <div 
                key={`${testimonial.id}-${index}`} 
                className="w-[350px] md:w-[450px] shrink-0 bg-zinc-900/30 p-8 md:p-10 rounded-2xl border border-white/5 hover:border-white/20 transition-colors relative text-left"
              >
                <h4 className="text-xl font-bold mb-4 text-white">{testimonial.name}</h4>
                <p className="text-gray-400 text-base md:text-lg leading-relaxed font-['Hind_Siliguri']">
                  {testimonial.text}
                </p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Team Section */}
      <section className="py-24 px-4 bg-black text-center">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-center gap-4 mb-16">
            <div className="h-px bg-white/20 flex-1 max-w-[100px]" />
            <h2 className="text-3xl md:text-4xl font-bold text-white tracking-wide">
              Meet Our Team
            </h2>
            <div className="h-px bg-white/20 flex-1 max-w-[100px]" />
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
            {teamMembers.map((member, index) => (
              <div key={member.id || index} className="flex flex-col items-center group">
                <div className="w-56 h-56 rounded-full overflow-hidden mb-6 border-2 border-white/10 group-hover:border-orange-500/50 transition-colors duration-500">
                  <img
                    src={member.photo}
                    alt={member.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-all duration-500"
                  />
                </div>
                <h3 className="text-2xl font-bold mb-2 text-white">{member.name}</h3>
                <p className="text-orange-500 text-base font-semibold uppercase tracking-widest mb-6">{member.role}</p>
                <Link
                  to="/about"
                  className="text-sm font-bold uppercase tracking-widest text-gray-400 hover:text-white transition-colors"
                >
                  View Details
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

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
