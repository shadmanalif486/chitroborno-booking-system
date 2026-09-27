import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { websiteContent } from "../../data/content";
import { initialRealPhotos, getOptimizedImageUrl } from "../../data/realPhotos";
import { Album, initialRealAlbums, combineAlbums, getDeletedAlbumIds } from "../../data/realAlbums";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../../lib/firebase";

const getInitialPhotos = () => {
  try {
    const cached = localStorage.getItem("chitroborno_photos_cache");
    if (cached) {
      const parsed = JSON.parse(cached);
      // Ensure it contains real photos and NOT unsplash demo photos, and exclude legacy corporate
      const hasDemo = parsed.some((p: any) => p.url && p.url.includes("unsplash.com"));
      if (!hasDemo && Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter((p: any) => p.category !== "Corporate");
      } else {
        localStorage.removeItem("chitroborno_photos_cache");
      }
    }
  } catch (e) {
    // Ignore cache error
  }
  return initialRealPhotos.filter((p: any) => p.category !== "Corporate");
};

interface PhotoCardProps {
  key?: any;
  image: any;
  index: number;
  staggerIndex: number;
  onSelect: () => void;
}

function useColumnCount() {
  const [columns, setColumns] = useState(() => {
    if (typeof window === "undefined") return 4;
    const w = window.innerWidth;
    if (w < 768) return 2;
    if (w < 1024) return 3;
    return 4;
  });

  useEffect(() => {
    const updateCols = () => {
      const w = window.innerWidth;
      let next = 4;
      if (w < 768) next = 2;
      else if (w < 1024) next = 3;
      setColumns(prev => (prev !== next ? next : prev));
    };

    updateCols();
    window.addEventListener("resize", updateCols);
    return () => window.removeEventListener("resize", updateCols);
  }, []);

  return columns;
}

function PhotoCard({ image, index, staggerIndex, onSelect }: PhotoCardProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const optimizedUrl = getOptimizedImageUrl(image.url, 800);

  return (
    <motion.div
      initial={{ opacity: 0, y: 32, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.55,
        delay: Math.min(staggerIndex * 0.035, 0.4),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="relative group overflow-hidden rounded-xl md:rounded-2xl bg-zinc-900 cursor-pointer shadow-md hover:shadow-2xl hover:shadow-orange-500/10 transition-shadow duration-300 border border-white/5 transform-gpu"
      onClick={onSelect}
    >
      {/* Background placeholder during initial image fetch */}
      {!isLoaded && (
        <div className="w-full aspect-[3/4] bg-zinc-900/90 animate-pulse flex items-center justify-center">
          <div className="w-6 h-6 rounded-full border-2 border-zinc-700 border-t-orange-500 animate-spin opacity-50" />
        </div>
      )}

      <img
        src={optimizedUrl}
        alt={image.category || "Photo"}
        className={`w-full h-auto object-cover transition-all duration-700 group-hover:scale-105 ${
          isLoaded ? "opacity-100 block" : "opacity-0 absolute inset-0"
        }`}
        loading={staggerIndex < 8 ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setIsLoaded(true)}
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4 md:p-6 pointer-events-none">
        <span className="text-orange-500 text-xs md:text-sm font-bold uppercase tracking-widest mb-1 md:mb-2">
          {image.category}
        </span>
        <h3 className="text-white text-base md:text-xl font-semibold">
          View Project
        </h3>
      </div>
    </motion.div>
  );
}

export default function Photos() {
  const { portfolio } = websiteContent;
  const [activeCategory, setActiveCategory] = useState("All");
  const [photos, setPhotos] = useState<any[]>(getInitialPhotos);
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [isImageLoading, setIsImageLoading] = useState(true);

  const [albums, setAlbums] = useState<Album[]>(() => {
    try {
      const cached = localStorage.getItem("chitroborno_albums_cache");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return combineAlbums(parsed);
        }
      }
    } catch (e) {}
    return combineAlbums();
  });
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null);
  const [albumPhotoIndex, setAlbumPhotoIndex] = useState<number | null>(null);

  useEffect(() => {
    const unsub = onSnapshot(
      query(collection(db, "photos"), orderBy("createdAt", "desc")),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        // Clean out any demo or Corporate photos
        const realDocs = docs.filter((d: any) => d.url && !d.url.includes("unsplash.com") && d.category !== "Corporate");
        const list = realDocs.length > 0 ? realDocs : initialRealPhotos.filter((d: any) => d.category !== "Corporate");
        setPhotos(list);
        try {
          localStorage.setItem("chitroborno_photos_cache", JSON.stringify(list));
        } catch (e) {
          // Ignore storage error
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, "photos")
    );

    let latestDeletedIds = getDeletedAlbumIds();
    let latestFsAlbums: Album[] = [];

    const updatePhotosAlbums = () => {
      const list = combineAlbums(latestFsAlbums, latestDeletedIds);
      setAlbums(list);
      try {
        localStorage.setItem("chitroborno_albums_cache", JSON.stringify(list));
      } catch (e) {}
    };

    const unsubAlbums = onSnapshot(
      query(collection(db, "albums"), orderBy("createdAt", "desc")),
      (snapshot) => {
        latestFsAlbums = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Album[];
        updatePhotosAlbums();
      },
      (err) => handleFirestoreError(err, OperationType.GET, "albums")
    );

    const unsubDeletedAlbums = onSnapshot(
      collection(db, "deleted_albums"),
      (snapshot) => {
        const ids = new Set([
          ...Array.from(getDeletedAlbumIds()),
          ...snapshot.docs.map(d => d.id)
        ]);
        latestDeletedIds = ids;
        updatePhotosAlbums();
      },
      (err) => handleFirestoreError(err, OperationType.GET, "deleted_albums")
    );

    return () => {
      unsub();
      unsubAlbums();
      unsubDeletedAlbums();
    };
  }, []);

  const filteredImages = React.useMemo(() => {
    // Exclude any legacy Corporate photos and demo photos
    const cleanPhotos = photos.filter(
      (img) => img.category !== "Corporate" && !img.url?.includes("unsplash.com")
    );

    let filtered = activeCategory === "All"
      ? cleanPhotos
      : cleanPhotos.filter((img) => img.category === activeCategory);

    if (activeCategory === "All") {
      // Group by category
      const byCategory: Record<string, any[]> = {};
      cleanPhotos.forEach(img => {
        const cat = img.category || "Wedding";
        if (!byCategory[cat]) byCategory[cat] = [];
        byCategory[cat].push(img);
      });

      // Round-robin mix so all wedding & event categories appear right at the top
      const mixed: any[] = [];
      const categories = Object.keys(byCategory);
      
      let maxLen = 0;
      categories.forEach(cat => {
        if (byCategory[cat].length > maxLen) {
          maxLen = byCategory[cat].length;
        }
      });

      for (let i = 0; i < maxLen; i++) {
        categories.forEach(cat => {
          if (byCategory[cat][i]) {
            mixed.push(byCategory[cat][i]);
          }
        });
      }
      return mixed;
    }
    
    return filtered;
  }, [photos, activeCategory]);

  const columnCount = useColumnCount();

  const columnsData = React.useMemo(() => {
    const cols: { item: any; originalIndex: number }[][] = Array.from(
      { length: columnCount },
      () => []
    );
    filteredImages.forEach((item, index) => {
      cols[index % columnCount].push({ item, originalIndex: index });
    });
    return cols;
  }, [filteredImages, columnCount]);

  const albumCols = React.useMemo(() => {
    if (!selectedAlbum || !selectedAlbum.photos) return [];
    const cols: { photoUrl: string; originalIndex: number }[][] = Array.from(
      { length: columnCount },
      () => []
    );
    selectedAlbum.photos.forEach((photoUrl, index) => {
      cols[index % columnCount].push({ photoUrl, originalIndex: index });
    });
    return cols;
  }, [selectedAlbum, columnCount]);

  const handleNext = () => {
    if (selectedImageIndex !== null) {
      setIsImageLoading(true);
      setSelectedImageIndex((selectedImageIndex + 1) % filteredImages.length);
    }
  };

  const handlePrev = () => {
    if (selectedImageIndex !== null) {
      setIsImageLoading(true);
      setSelectedImageIndex((selectedImageIndex - 1 + filteredImages.length) % filteredImages.length);
    }
  };

  const handleAlbumNext = () => {
    if (selectedAlbum && albumPhotoIndex !== null && selectedAlbum.photos?.length > 0) {
      setIsImageLoading(true);
      setAlbumPhotoIndex((albumPhotoIndex + 1) % selectedAlbum.photos.length);
    }
  };

  const handleAlbumPrev = () => {
    if (selectedAlbum && albumPhotoIndex !== null && selectedAlbum.photos?.length > 0) {
      setIsImageLoading(true);
      setAlbumPhotoIndex((albumPhotoIndex - 1 + selectedAlbum.photos.length) % selectedAlbum.photos.length);
    }
  };

  const handleCategorySelect = (category: string) => {
    setActiveCategory(category);
    if (category !== "Album") {
      setSelectedAlbum(null);
      setAlbumPhotoIndex(null);
    }
  };

  // Lock body scroll when lightbox is open
  useEffect(() => {
    if (selectedImageIndex !== null || albumPhotoIndex !== null) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [selectedImageIndex, albumPhotoIndex]);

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
            <span className="text-orange-500">Photos</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="text-gray-400 max-w-3xl mx-auto text-lg md:text-xl leading-relaxed font-['Hind_Siliguri']"
          >
            Every photograph is a frozen heartbeat, a silent witness to the most profound chapters of your life. From the subtle curve of a smile to the overwhelming grandeur of a celebration, we capture the essence of your journey in its purest form. Explore our gallery and see how we turn fleeting seconds into everlasting art.
          </motion.p>
        </div>

        {/* Filter Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-wrap justify-center gap-4 mb-16"
        >
          {portfolio.categories.map((category) => (
            <button
              key={category}
              onClick={() => handleCategorySelect(category)}
              className={`px-8 py-3 rounded-full text-base font-semibold uppercase tracking-wider transition-all duration-300 ${
                activeCategory === category
                  ? "bg-orange-500 text-white shadow-[0_0_15px_rgba(249,115,22,0.4)]"
                  : "bg-zinc-900 text-gray-400 hover:bg-zinc-800 hover:text-white"
              }`}
            >
              {category}
            </button>
          ))}
        </motion.div>

        {/* Category Views: Album vs Regular */}
        {activeCategory === "Album" ? (
          <div>
            {selectedAlbum ? (
              /* Inner Album View (Showing all photos inside the album) */
              <div>
                <div className="mb-10">
                  <button
                    onClick={() => {
                      setSelectedAlbum(null);
                      setAlbumPhotoIndex(null);
                    }}
                    className="inline-flex items-center gap-2 text-sm font-semibold text-gray-300 hover:text-white transition-all mb-6 px-5 py-2.5 rounded-full bg-zinc-900 border border-white/10 hover:border-orange-500/50 hover:bg-zinc-800 cursor-pointer shadow-lg"
                  >
                    <ChevronLeft size={18} />
                    <span>Back to Albums</span>
                  </button>
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
                    <div>
                      {selectedAlbum.subtitle && (
                        <span className="text-orange-500 text-xs font-bold uppercase tracking-widest">
                          {selectedAlbum.subtitle}
                        </span>
                      )}
                      <h2 className="text-3xl md:text-5xl font-black text-white uppercase tracking-wider mt-1">
                        {selectedAlbum.title}
                      </h2>
                    </div>
                    <div className="text-gray-400 text-sm font-medium bg-zinc-900 px-4 py-2 rounded-full border border-white/5">
                      {selectedAlbum.photos?.length || 0} Photographs
                    </div>
                  </div>
                </div>

                {(!selectedAlbum.photos || selectedAlbum.photos.length === 0) ? (
                  <div className="py-24 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-500">
                      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <p className="text-lg font-medium text-gray-300">অ্যালবামে কোনো ছবি নেই</p>
                    <p className="text-sm text-gray-500 mt-1">No photos inside this album yet</p>
                  </div>
                ) : (
                  <div
                    className={`grid gap-3 md:gap-5 items-start ${
                      columnCount === 2
                        ? "grid-cols-2"
                        : columnCount === 3
                        ? "grid-cols-3"
                        : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                    } px-2 md:px-0`}
                  >
                    {albumCols.map((col, colIdx) => (
                      <div key={colIdx} className="flex flex-col gap-3 md:gap-5 min-w-0">
                        {col.map(({ photoUrl, originalIndex }) => (
                          <div
                            key={originalIndex}
                            onClick={() => {
                              setIsImageLoading(true);
                              setAlbumPhotoIndex(originalIndex);
                            }}
                            className="relative group overflow-hidden rounded-xl md:rounded-2xl bg-zinc-900 cursor-pointer shadow-md hover:shadow-2xl hover:shadow-orange-500/10 transition-shadow duration-300 border border-white/5 transform-gpu"
                          >
                            <img
                              src={getOptimizedImageUrl(photoUrl, 800)}
                              alt={`${selectedAlbum.title} ${originalIndex + 1}`}
                              className="w-full h-auto object-cover transition-all duration-700 group-hover:scale-105"
                              loading="lazy"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
                              <span className="text-xs font-semibold text-orange-400 uppercase tracking-wider">
                                View Full Photo
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Albums Grid View (Matches User Provided Screenshot) */
              <div>
                {albums.length === 0 ? (
                  <div className="py-24 text-center">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-500">
                      <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <p className="text-lg font-medium text-gray-300">কোনো অ্যালবাম নেই</p>
                    <p className="text-sm text-gray-500 mt-1">No albums found. You can add albums from the Admin Panel.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-10">
                    {albums.map((album) => (
                      <motion.div
                        key={album.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        onClick={() => {
                          setSelectedAlbum(album);
                          window.scrollTo({ top: 400, behavior: "smooth" });
                        }}
                        className="group cursor-pointer flex flex-col"
                      >
                        {/* Cover Photo */}
                        <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-zinc-900 border border-white/10 shadow-lg group-hover:shadow-2xl group-hover:shadow-orange-500/10 transition-all duration-500">
                          <img
                            src={getOptimizedImageUrl(album.coverUrl, 900)}
                            alt={album.title}
                            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between p-4">
                            <span className="text-xs font-semibold tracking-wider text-white/90 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                              {album.photos?.length || 0} Photos
                            </span>
                            <span className="text-xs font-bold text-orange-400 flex items-center gap-1">
                              View Album →
                            </span>
                          </div>
                        </div>

                        {/* Title Underneath (Matches Reference Screenshot) */}
                        <div className="mt-4 text-center">
                          <h3 className="text-white text-base md:text-lg font-bold uppercase tracking-wider group-hover:text-orange-500 transition-colors">
                            {album.title}
                          </h3>
                          {album.subtitle && (
                            <p className="text-gray-400 text-xs tracking-wide uppercase mt-1 font-medium">
                              {album.subtitle}
                            </p>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Regular category photos grid */
          filteredImages.length === 0 ? (
            <motion.div
              key={`empty-${activeCategory}`}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="py-24 text-center"
            >
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-500">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="text-lg font-medium text-gray-300">কোনো ছবি নেই</p>
              <p className="text-sm text-gray-500 mt-1">No photos available in {activeCategory} yet</p>
            </motion.div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeCategory}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                className={`grid gap-3 md:gap-5 items-start ${
                  columnCount === 2
                    ? "grid-cols-2"
                    : columnCount === 3
                    ? "grid-cols-3"
                    : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                } px-2 md:px-0`}
              >
                {columnsData.map((col, colIdx) => (
                  <div key={colIdx} className="flex flex-col gap-3 md:gap-5 min-w-0">
                    {col.map(({ item, originalIndex }, itemIdx) => (
                      <PhotoCard
                        key={item.id || `${activeCategory}-${originalIndex}`}
                        image={item}
                        index={originalIndex}
                        staggerIndex={itemIdx * columnCount + colIdx}
                        onSelect={() => {
                          setIsImageLoading(true);
                          setSelectedImageIndex(originalIndex);
                        }}
                      />
                    ))}
                  </div>
                ))}
              </motion.div>
            </AnimatePresence>
          )
        )}
      </div>

      {/* Lightbox Portal for Regular Photos */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {selectedImageIndex !== null && filteredImages[selectedImageIndex] && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[99999] bg-black/95 backdrop-blur-xl flex items-center justify-center overflow-hidden"
              style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
              onClick={() => setSelectedImageIndex(null)}
            >
              {/* Close Button - Top Right */}
              <button
                onClick={(e) => { e.stopPropagation(); setSelectedImageIndex(null); }}
                className="absolute top-6 right-6 md:top-10 md:right-10 text-white/90 hover:text-white bg-white/10 hover:bg-white/20 p-4 rounded-full transition-all z-[100000] shadow-2xl border border-white/20 hover:scale-110 active:scale-95"
                title="Close"
              >
                <X size={32} strokeWidth={2.5} />
              </button>

              {/* Navigation Buttons */}
              <button
                onClick={(e) => { e.stopPropagation(); handlePrev(); }}
                className="absolute left-4 md:left-10 text-white/50 hover:text-white bg-white/5 hover:bg-white/10 p-4 rounded-full transition-all z-[100000] hidden md:block border border-white/10"
              >
                <ChevronLeft size={40} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleNext(); }}
                className="absolute right-4 md:right-10 text-white/50 hover:text-white bg-white/5 hover:bg-white/10 p-4 rounded-full transition-all z-[100000] hidden md:block border border-white/10"
              >
                <ChevronRight size={40} />
              </button>

              {/* Image Container */}
              <motion.div
                key={selectedImageIndex}
                initial={{ opacity: 0, scale: 0.9, x: 50 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.9, x: -50 }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.5}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 80) handlePrev();
                  else if (info.offset.x < -80) handleNext();
                }}
                className="relative w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing p-4 md:p-20"
                onClick={(e) => e.stopPropagation()}
              >
                {isImageLoading && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 border-4 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
                  </div>
                )}
                <img
                  src={getOptimizedImageUrl(filteredImages[selectedImageIndex].url, 1600)}
                  alt={filteredImages[selectedImageIndex].category}
                  onLoad={() => setIsImageLoading(false)}
                  decoding="async"
                  className={`max-w-full max-h-full object-contain rounded-lg shadow-[0_0_80px_rgba(0,0,0,0.8)] pointer-events-none select-none transition-opacity duration-300 ${isImageLoading ? 'opacity-0' : 'opacity-100'}`}
                />
                
                {/* Info Overlay */}
                <div className="absolute bottom-8 left-0 right-0 p-6 text-center pointer-events-none">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-block px-5 py-2.5 bg-black/60 backdrop-blur-md rounded-full border border-white/10 shadow-2xl"
                  >
                    <p className="text-orange-500 font-bold uppercase tracking-[0.25em] text-[10px] md:text-xs mb-1">
                      {filteredImages[selectedImageIndex].category}
                    </p>
                    <p className="text-white/40 text-[9px] md:text-[10px] font-mono">
                      {selectedImageIndex + 1} / {filteredImages.length}
                    </p>
                  </motion.div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* Lightbox Portal for Album Photos */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {selectedAlbum && albumPhotoIndex !== null && selectedAlbum.photos && selectedAlbum.photos[albumPhotoIndex] && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[99999] bg-black/95 backdrop-blur-xl flex items-center justify-center overflow-hidden"
              style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 }}
              onClick={() => setAlbumPhotoIndex(null)}
            >
              {/* Close Button - Top Right */}
              <button
                onClick={(e) => { e.stopPropagation(); setAlbumPhotoIndex(null); }}
                className="absolute top-6 right-6 md:top-10 md:right-10 text-white/90 hover:text-white bg-white/10 hover:bg-white/20 p-4 rounded-full transition-all z-[100000] shadow-2xl border border-white/20 hover:scale-110 active:scale-95 cursor-pointer"
                title="Close"
              >
                <X size={32} strokeWidth={2.5} />
              </button>

              {/* Navigation Buttons */}
              <button
                onClick={(e) => { e.stopPropagation(); handleAlbumPrev(); }}
                className="absolute left-4 md:left-10 text-white/50 hover:text-white bg-white/5 hover:bg-white/10 p-4 rounded-full transition-all z-[100000] hidden md:block border border-white/10 cursor-pointer"
              >
                <ChevronLeft size={40} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleAlbumNext(); }}
                className="absolute right-4 md:right-10 text-white/50 hover:text-white bg-white/5 hover:bg-white/10 p-4 rounded-full transition-all z-[100000] hidden md:block border border-white/10 cursor-pointer"
              >
                <ChevronRight size={40} />
              </button>

              {/* Image Container */}
              <motion.div
                key={albumPhotoIndex}
                initial={{ opacity: 0, scale: 0.9, x: 50 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.9, x: -50 }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.5}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 80) handleAlbumPrev();
                  else if (info.offset.x < -80) handleAlbumNext();
                }}
                className="relative w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing p-4 md:p-20"
                onClick={(e) => e.stopPropagation()}
              >
                {isImageLoading && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-12 h-12 border-4 border-orange-500/30 border-t-orange-500 rounded-full animate-spin" />
                  </div>
                )}
                <img
                  src={getOptimizedImageUrl(selectedAlbum.photos[albumPhotoIndex], 1600)}
                  alt={`${selectedAlbum.title} ${albumPhotoIndex + 1}`}
                  onLoad={() => setIsImageLoading(false)}
                  decoding="async"
                  className={`max-w-full max-h-full object-contain rounded-lg shadow-[0_0_80px_rgba(0,0,0,0.8)] pointer-events-none select-none transition-opacity duration-300 ${isImageLoading ? 'opacity-0' : 'opacity-100'}`}
                />
                
                {/* Info Overlay */}
                <div className="absolute bottom-8 left-0 right-0 p-6 text-center pointer-events-none">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-block px-5 py-2.5 bg-black/60 backdrop-blur-md rounded-full border border-white/10 shadow-2xl"
                  >
                    <p className="text-orange-500 font-bold uppercase tracking-[0.25em] text-[10px] md:text-xs mb-1">
                      {selectedAlbum.title}
                    </p>
                    <p className="text-white/40 text-[9px] md:text-[10px] font-mono">
                      {albumPhotoIndex + 1} / {selectedAlbum.photos.length}
                    </p>
                  </motion.div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
