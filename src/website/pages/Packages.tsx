import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, ChevronDown, ChevronUp, Star, Loader2, Sliders, Link2, Check } from "lucide-react";
import { packageCategories as defaultPackages, PackageCategory, PackageDetail } from "../../../data/packages";
import { StorageService } from "../../../services/storageService";

export default function Packages() {
  const { packageId } = useParams<{ packageId: string }>();
  const [categories, setCategories] = useState<PackageCategory[]>([]);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [expandedSubcategory, setExpandedSubcategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyLink = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const url = `${window.location.origin}/packages/${id}`;
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  useEffect(() => {
    const loadPackages = async () => {
      let dataToUse = defaultPackages;
      try {
        const data = await StorageService.fetchPackages();
        if (data && data.length > 0) {
          dataToUse = data;
        }
      } catch (e) {
        console.error(e);
      }
      setCategories(dataToUse);
      
      // Handle initial expansion based on packageId or default
      if (packageId) {
        let foundCat = null;
        let foundSub = null;
        for (const cat of dataToUse) {
          if (cat.id === packageId) {
            foundCat = cat.id;
            break;
          }
          if (cat.subcategories) {
            const sub = cat.subcategories.find(s => s.id === packageId);
            if (sub) {
              foundCat = cat.id;
              foundSub = sub.id;
              break;
            }
          }
        }
        if (foundCat) {
          setExpandedCategory(foundCat);
          if (foundSub) setExpandedSubcategory(foundSub);
          
          setTimeout(() => {
            const el = document.getElementById(`pkg-${packageId}`);
            if (el) {
              const y = el.getBoundingClientRect().top + window.scrollY - 100;
              window.scrollTo({ top: y, behavior: 'smooth' });
            }
          }, 500);
        } else {
          setExpandedCategory(dataToUse[0]?.id || null);
        }
      } else {
        setExpandedCategory(dataToUse[0]?.id || null);
      }
      
      setLoading(false);
    };
    loadPackages();
  }, [packageId]);

  const toggleCategory = (id: string) => {
    setExpandedCategory(expandedCategory === id ? null : id);
    setExpandedSubcategory(null);
  };

  const toggleSubcategory = (id: string) => {
    setExpandedSubcategory(expandedSubcategory === id ? null : id);
  };

  const renderPackageCard = (pkg: PackageDetail, index: number) => (
    <motion.div
      key={pkg.id}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="bg-zinc-900/80 backdrop-blur-sm border border-white/5 rounded-3xl p-8 flex flex-col hover:border-orange-500/30 hover:shadow-2xl hover:shadow-orange-500/10 hover:-translate-y-2 transition-all duration-500 group relative overflow-hidden"
    >
      {/* Decorative gradient blob */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/10 rounded-full blur-3xl -mr-16 -mt-16 transition-opacity group-hover:opacity-100 opacity-0 duration-500" />
      
      <div className="relative z-10 flex-grow flex flex-col">
        <h4 className="text-sm font-bold mb-4 tracking-widest uppercase text-gray-400 group-hover:text-orange-400 transition-colors">{pkg.name}</h4>
        
        <div className="flex items-baseline gap-1 mb-6">
          <span className="text-4xl font-black text-white tracking-tighter">
            {pkg.price}
          </span>
        </div>
        
        <div className="w-full h-px bg-gradient-to-r from-white/10 to-transparent mb-8" />
        
        <ul className="space-y-4 mb-10 flex-grow">
          {pkg.features.map((feature, idx) => (
            <li key={idx} className="flex items-start text-sm text-gray-300 leading-relaxed">
              <CheckCircle2 className="w-5 h-5 text-orange-500 mr-3 shrink-0 mt-0.5 opacity-80" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>
      
      <div className="mt-auto relative z-10 pt-4">
        <Link
          to="/booking"
          className="w-full inline-flex items-center justify-center bg-white text-black hover:bg-orange-500 hover:text-white font-bold py-4 px-6 rounded-xl transition-all duration-300 text-center uppercase tracking-widest text-xs"
        >
          Book Now
        </Link>
      </div>
    </motion.div>
  );

  return (
    <div className="bg-black text-white min-h-screen pt-24 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <motion.h1
            initial={{ opacity: 0, y: 30, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
            className="text-4xl md:text-6xl font-black tracking-tighter mb-3"
          >
            Our <span className="text-orange-500">Packages</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="text-gray-400 max-w-2xl mx-auto text-base md:text-lg leading-relaxed font-['Hind_Siliguri'] mb-6"
          >
            Explore our professional photography and cinematography packages.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="inline-block bg-gradient-to-r from-transparent via-orange-500/10 to-transparent border-y border-orange-500/20 py-3 px-6 relative group text-center max-w-2xl mx-auto"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-orange-500/0 via-orange-500/10 to-orange-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
            <div className="relative z-10 flex flex-col items-center justify-center gap-1.5">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-orange-400" />
                <span className="font-bold text-white tracking-widest uppercase text-sm">Customizable Packages</span>
              </div>
              <span className="text-gray-400 text-xs md:text-sm leading-snug max-w-lg mx-auto">
                Have a specific budget in mind? We can customize any package to match your budget and event requirements.
              </span>
            </div>
          </motion.div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <Loader2 className="w-12 h-12 text-orange-500 animate-spin mb-4" />
            <p className="text-gray-500 animate-pulse">Loading amazing packages...</p>
          </div>
        ) : (
          <div className="space-y-6">
            {categories.map((category, catIdx) => (
              <motion.div
                key={category.id}
                id={`pkg-${category.id}`}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: catIdx * 0.1 }}
                className="border border-white/10 rounded-3xl overflow-hidden bg-zinc-950/50 backdrop-blur-sm"
              >
                <button
                  onClick={() => toggleCategory(category.id)}
                  className={`w-full flex items-center justify-between p-6 transition-all ${
                    expandedCategory === category.id ? 'bg-orange-500/10' : 'hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                      expandedCategory === category.id ? 'bg-orange-500 text-white' : 'bg-zinc-900 text-orange-500'
                    }`}>
                      <Star className="w-6 h-6" />
                    </div>
                    <div className="flex items-center gap-3">
                      <h3 className="text-2xl font-bold tracking-tight">{category.title}</h3>
                      <div 
                        onClick={(e) => handleCopyLink(e, category.id)}
                        className="p-2 bg-white/5 hover:bg-orange-500/20 text-gray-400 hover:text-orange-500 rounded-lg transition-colors cursor-pointer"
                        title="Copy direct link"
                      >
                        {copiedId === category.id ? <Check className="w-4 h-4 text-green-500" /> : <Link2 className="w-4 h-4" />}
                      </div>
                    </div>
                  </div>
                  {expandedCategory === category.id ? (
                    <ChevronUp className="text-orange-500" />
                  ) : (
                    <ChevronDown className="text-gray-500" />
                  )}
                </button>
                
                <AnimatePresence>
                  {expandedCategory === category.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="border-t border-white/10"
                    >
                      {category.subcategories ? (
                        <div className="p-6 space-y-6">
                          {category.subcategories.map((sub) => (
                            <div key={sub.id} id={`pkg-${sub.id}`} className="space-y-4">
                              <button
                                onClick={() => toggleSubcategory(sub.id)}
                                className={`w-full flex items-center justify-between p-5 rounded-2xl transition-all border ${
                                  expandedSubcategory === sub.id 
                                    ? 'bg-zinc-900 border-orange-500/50 text-white shadow-lg shadow-orange-500/5' 
                                    : 'bg-zinc-950/50 border-white/5 hover:border-white/10 hover:bg-zinc-900 text-gray-400'
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <h4 className="font-bold text-lg tracking-wide">{sub.title}</h4>
                                  <div 
                                    onClick={(e) => handleCopyLink(e, sub.id)}
                                    className="p-1.5 bg-white/5 hover:bg-orange-500/20 text-gray-400 hover:text-orange-500 rounded-md transition-colors cursor-pointer"
                                    title="Copy direct link"
                                  >
                                    {copiedId === sub.id ? <Check className="w-4 h-4 text-green-500" /> : <Link2 className="w-4 h-4" />}
                                  </div>
                                </div>
                                {expandedSubcategory === sub.id ? (
                                  <ChevronUp size={20} className="text-orange-500" />
                                ) : (
                                  <ChevronDown size={20} />
                                )}
                              </button>
                              
                              <AnimatePresence>
                                {expandedSubcategory === sub.id && (
                                  <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: "auto", opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pt-2"
                                  >
                                    {sub.packages.map((pkg, idx) => renderPackageCard(pkg, idx))}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {category.packages?.map((pkg, idx) => renderPackageCard(pkg, idx))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
