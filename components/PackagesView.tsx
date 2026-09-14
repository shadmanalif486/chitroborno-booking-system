import React, { useState, useEffect } from 'react';
import { packageCategories as defaultPackages, PackageDetail, PackageCategory } from '../data/packages';
import { StorageService } from '../services/storageService';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';

interface Props {
  onBookPackage: (packageName: string) => void;
}

const PackagesView: React.FC<Props> = ({ onBookPackage }) => {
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
    if (expandedCategory === id) {
      setExpandedCategory(null);
    } else {
      setExpandedCategory(id);
      setExpandedSubcategory(null);
    }
  };

  const toggleSubcategory = (id: string) => {
    setExpandedSubcategory(expandedSubcategory === id ? null : id);
  };

  const renderPackageCard = (pkg: PackageDetail, categoryTitle: string, subcategoryTitle?: string) => {
    const fullPackageName = subcategoryTitle 
      ? `${categoryTitle} (${subcategoryTitle}) - ${pkg.name}`
      : `${categoryTitle} - ${pkg.name}`;

    return (
      <div key={pkg.id} className="border border-gray-200 rounded-lg p-6 flex flex-col hover:shadow-md transition-shadow bg-white">
        <h4 className="text-lg font-bold text-gray-800 mb-2">{pkg.name}</h4>
        <p className="text-2xl font-bold text-yellow-600 mb-6">{pkg.price}</p>
        
        <ul className="space-y-3 mb-8 flex-grow">
          {pkg.features.map((feature, idx) => (
            <li key={idx} className="flex items-start text-sm text-gray-600">
              <Check className="w-4 h-4 text-green-500 mr-2 shrink-0 mt-0.5" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
        
        <button
          onClick={() => onBookPackage(fullPackageName)}
          className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-2 px-4 rounded transition-colors"
        >
          Book This Package
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6 text-gray-900 animate-[fadeIn_0.3s]">
      <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-200">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Our Packages</h2>
        <p className="text-gray-600">Explore our photography and cinematography packages. Select a package to proceed with booking.</p>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-10 text-gray-500">Loading packages...</div>
        ) : categories.map((category) => (
          <div key={category.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <button
              onClick={() => toggleCategory(category.id)}
              className="w-full flex items-center justify-between p-4 bg-white hover:bg-gray-50 transition-colors"
            >
              <h3 className="text-xl font-bold text-gray-800">{category.title}</h3>
              {expandedCategory === category.id ? (
                <ChevronUp className="text-gray-500" />
              ) : (
                <ChevronDown className="text-gray-500" />
              )}
            </button>
            
            {expandedCategory === category.id && (
              <div className="bg-gray-50 border-t border-gray-200">
                {category.subcategories ? (
                  <div className="p-4 md:p-6 space-y-4">
                    {category.subcategories.map((sub) => (
                      <div key={sub.id} className="border border-yellow-200 rounded-xl overflow-hidden bg-white shadow-sm hover:shadow-md transition-shadow">
                        <button
                          onClick={() => toggleSubcategory(sub.id)}
                          className={`w-full flex items-center justify-between p-4 transition-colors ${
                            expandedSubcategory === sub.id ? 'bg-yellow-100 text-yellow-900' : 'bg-yellow-50 hover:bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          <h4 className="font-bold text-lg">{sub.title}</h4>
                          {expandedSubcategory === sub.id ? (
                            <ChevronUp className="text-yellow-700" size={20} />
                          ) : (
                            <ChevronDown className="text-yellow-600" size={20} />
                          )}
                        </button>
                        
                        {expandedSubcategory === sub.id && (
                          <div className="p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 border-t border-yellow-200 bg-yellow-50/30">
                            {sub.packages.map(pkg => renderPackageCard(pkg, category.title, sub.title))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {category.packages?.map(pkg => renderPackageCard(pkg, category.title))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default PackagesView;
