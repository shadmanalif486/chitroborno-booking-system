import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { CheckCircle2, ChevronDown, ChevronUp, Star, Loader2 } from "lucide-react";
import { packageCategories as defaultPackages, PackageCategory, PackageDetail } from "../../../data/packages";
import { StorageService } from "../../../services/storageService";

export default function Packages() {
  const [categories, setCategories] = useState<PackageCategory[]>([]);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [expandedSubcategory, setExpandedSubcategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPackages = async () => {
      try {
        const data = await StorageService.fetchPackages();
        if (data && data.length > 0) {
          setCategories(data);
          setExpandedCategory(data[0]?.id || null);
        } else {
          setCategories(defaultPackages);
          setExpandedCategory(defaultPackages[0]?.id || null);
        }
      } catch (e) {
        console.error(e);
        setCategories(defaultPackages);
        setExpandedCategory(defaultPackages[0]?.id || null);
      }
      setLoading(false);
    };
    loadPackages();
  }, []);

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
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="bg-zinc-900/50 border border-white/10 rounded-2xl p-6 flex flex-col hover:border-orange-500/50 transition-all group"
    >
      <h4 className="text-xl font-bold mb-2 group-hover:text-orange-500 transition-colors">{pkg.name}</h4>
      <p className="text-3xl font-black text-orange-500 mb-6 tracking-tighter">{pkg.price}</p>
      
      <ul className="space-y-3 mb-8 flex-grow">
        {pkg.features.map((feature, idx) => (
          <li key={idx} className="flex items-start text-sm text-gray-400">
            <CheckCircle2 className="w-4 h-4 text-orange-500 mr-2 shrink-0 mt-0.5" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>
      
      <Link
        to="/booking"
        className="w-full bg-white text-black hover:bg-orange-500 hover:text-white font-bold py-3 px-4 rounded-xl transition-all text-center uppercase tracking-widest text-sm"
      >
        Book Now
      </Link>
    </motion.div>
  );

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
            Our <span className="text-orange-500">Packages</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 1, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="text-gray-400 max-w-3xl mx-auto text-lg md:text-xl leading-relaxed font-['Hind_Siliguri']"
          >
            Explore our professional photography and cinematography packages.
          </motion.p>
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
                    <h3 className="text-2xl font-bold tracking-tight">{category.title}</h3>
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
                            <div key={sub.id} className="space-y-4">
                              <button
                                onClick={() => toggleSubcategory(sub.id)}
                                className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all ${
                                  expandedSubcategory === sub.id 
                                    ? 'bg-orange-500 text-white shadow-[0_0_20px_rgba(249,115,22,0.2)]' 
                                    : 'bg-zinc-900 hover:bg-zinc-800 text-gray-300'
                                }`}
                              >
                                <h4 className="font-bold text-lg">{sub.title}</h4>
                                {expandedSubcategory === sub.id ? (
                                  <ChevronUp size={20} />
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
