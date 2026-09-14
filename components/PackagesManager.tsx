import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storageService';
import { packageCategories as defaultPackages, PackageCategory, PackageSubcategory, PackageDetail } from '../data/packages';
import { Plus, Trash2, Save, X, Edit, ChevronDown, ChevronUp, AlertCircle, CheckCircle } from 'lucide-react';

const PackageEditor: React.FC<{ pkg: PackageDetail, onChange: (field: keyof PackageDetail, value: any) => void, onRemove: () => void }> = ({ pkg, onChange, onRemove }) => {
  return (
    <div className="border border-gray-200 rounded-md p-4 bg-gray-50 mb-4">
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 mr-4">
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Package Name</label>
            <input type="text" value={pkg.name} onChange={e => onChange('name', e.target.value)} className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 mb-1">Price</label>
            <input type="text" value={pkg.price} onChange={e => onChange('price', e.target.value)} className="w-full border border-gray-300 p-2 rounded focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />
          </div>
        </div>
        <button onClick={onRemove} className="text-red-500 hover:bg-red-50 p-2 rounded transition" title="Remove Package">
          <Trash2 size={18} />
        </button>
      </div>
      
      <div>
        <label className="block text-xs font-bold text-gray-500 mb-2">Features</label>
        {pkg.features.map((feat, idx) => (
          <div key={idx} className="flex gap-2 mb-2">
            <input type="text" value={feat} onChange={e => {
              const newFeats = [...pkg.features];
              newFeats[idx] = e.target.value;
              onChange('features', newFeats);
            }} className="flex-1 border border-gray-300 p-2 rounded text-sm focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none" />
            <button onClick={() => {
              const newFeats = [...pkg.features];
              newFeats.splice(idx, 1);
              onChange('features', newFeats);
            }} className="text-red-400 hover:text-red-600 px-2 transition"><X size={18} /></button>
          </div>
        ))}
        <button onClick={() => {
          const newFeats = [...pkg.features, 'New Feature'];
          onChange('features', newFeats);
        }} className="text-sm text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 mt-2 transition">
          <Plus size={16} /> Add Feature
        </button>
      </div>
    </div>
  );
};

export const PackagesManager = () => {
  const [categories, setCategories] = useState<PackageCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  
  const [confirmDialog, setConfirmDialog] = useState<{ isOpen: boolean, message: string, onConfirm: () => void } | null>(null);
  const [toastMessage, setToastMessage] = useState<{ message: string, type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToastMessage({ message, type });
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    if (!confirmDialog?.isOpen) return;
    const onPopState = () => {
      setConfirmDialog(null);
    };
    window.history.pushState({ modal: 'confirmDialog' }, '');
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      if (window.history.state && window.history.state.modal === 'confirmDialog') {
        window.history.back();
      }
    };
  }, [confirmDialog?.isOpen]);

  useEffect(() => {
    loadPackages();
  }, []);

  const loadPackages = async () => {
    setLoading(true);
    try {
      const data = await StorageService.fetchPackages();
      if (data && data.length > 0) {
        setCategories(data);
      } else {
        setCategories(defaultPackages);
      }
    } catch (e) {
      console.error(e);
      setCategories(defaultPackages);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await StorageService.updatePackages(categories);
      showToast('Packages saved successfully!', 'success');
    } catch (e) {
      showToast('Failed to save packages', 'error');
    }
    setSaving(false);
  };

  const toggleCat = (id: string) => {
    setExpandedCats(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const updateCategory = (catIdx: number, field: keyof PackageCategory, value: any) => {
    const newCats = JSON.parse(JSON.stringify(categories || []));
    newCats[catIdx][field] = value;
    setCategories(newCats);
  };

  const addCategory = () => {
    const newId = `cat-${Date.now()}`;
    const newCats = JSON.parse(JSON.stringify(categories || []));
    newCats.push({ id: newId, title: 'New Category', packages: [] });
    setCategories(newCats);
    setExpandedCats(prev => ({ ...prev, [newId]: true }));
  };

  const removeCategory = async (catIdx: number) => {
    setConfirmDialog({
      isOpen: true,
      message: 'Are you sure you want to delete this entire category?',
      onConfirm: async () => {
        const newCats = JSON.parse(JSON.stringify(categories || []));
        newCats.splice(catIdx, 1);
        setCategories(newCats);
        setConfirmDialog(null);
        try { await StorageService.updatePackages(newCats); } catch (e) { console.error(e); }
      }
    });
  };

  const addSubcategory = (catIdx: number) => {
    const newCats = JSON.parse(JSON.stringify(categories || []));
    if (!newCats[catIdx].subcategories) newCats[catIdx].subcategories = [];
    newCats[catIdx].subcategories.push({ id: `sub-${Date.now()}`, title: 'New Subcategory', packages: [] });
    setCategories(newCats);
  };

  const updateSubcategory = (catIdx: number, subIdx: number, title: string) => {
    const newCats = JSON.parse(JSON.stringify(categories || []));
    newCats[catIdx].subcategories[subIdx].title = title;
    setCategories(newCats);
  };

  const removeSubcategory = async (catIdx: number, subIdx: number) => {
    setConfirmDialog({
      isOpen: true,
      message: 'Are you sure you want to delete this subcategory?',
      onConfirm: async () => {
        const newCats = JSON.parse(JSON.stringify(categories));
        newCats[catIdx].subcategories.splice(subIdx, 1);
        setCategories(newCats);
        setConfirmDialog(null);
        try { await StorageService.updatePackages(newCats); } catch (e) { console.error(e); }
      }
    });
  };

  const addPackage = (catIdx: number, subIdx: number | null) => {
    const newCats = JSON.parse(JSON.stringify(categories || []));
    const newPkg: PackageDetail = { id: `pkg-${Date.now()}`, name: 'New Package', price: '0/-BDT', features: ['Feature 1'] };
    
    if (subIdx !== null) {
      if (!newCats[catIdx].subcategories[subIdx].packages) newCats[catIdx].subcategories[subIdx].packages = [];
      newCats[catIdx].subcategories[subIdx].packages.push(newPkg);
    } else {
      if (!newCats[catIdx].packages) newCats[catIdx].packages = [];
      newCats[catIdx].packages.push(newPkg);
    }
    setCategories(newCats);
  };

  const updatePackage = (catIdx: number, subIdx: number | null, pkgIdx: number, field: keyof PackageDetail, value: any) => {
    const newCats = JSON.parse(JSON.stringify(categories || []));
    if (subIdx !== null) {
      newCats[catIdx].subcategories[subIdx].packages[pkgIdx][field] = value;
    } else {
      newCats[catIdx].packages[pkgIdx][field] = value;
    }
    setCategories(newCats);
  };

  const removePackage = async (catIdx: number, subIdx: number | null, pkgIdx: number) => {
    setConfirmDialog({
      isOpen: true,
      message: 'Are you sure you want to delete this package?',
      onConfirm: async () => {
        const newCats = JSON.parse(JSON.stringify(categories || []));
        if (subIdx !== null) {
          newCats[catIdx].subcategories[subIdx].packages.splice(pkgIdx, 1);
        } else {
          newCats[catIdx].packages.splice(pkgIdx, 1);
        }
        setCategories(newCats);
        setConfirmDialog(null);
        try { await StorageService.updatePackages(newCats); } catch (e) { console.error(e); }
      }
    });
  };

  return (
    <div className="space-y-6 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-white ${toastMessage.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {toastMessage.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
          <span className="font-medium">{toastMessage.message}</span>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmDialog && confirmDialog.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Confirm Deletion</h3>
            <p className="text-gray-600 mb-6">{confirmDialog.message}</p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setConfirmDialog(null)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-md font-medium transition"
              >
                Cancel
              </button>
              <button 
                onClick={confirmDialog.onConfirm}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-md font-medium transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-200">
        <div>
          <h2 className="text-xl font-bold text-gray-800">Manage Packages</h2>
          <p className="text-sm text-gray-500">Edit, add, or remove packages shown to clients.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md font-bold flex items-center gap-2 transition disabled:opacity-50"
        >
          <Save size={18} /> {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {loading ? (
        <div className="text-center py-10 text-gray-500">Loading packages...</div>
      ) : (
        <div className="space-y-6">
          {categories.map((cat, catIdx) => {
            const isExpanded = expandedCats[cat.id] !== false; // Default to true
            
            return (
              <div key={cat.id} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                <div className="bg-gray-100 p-4 border-b flex items-center justify-between">
                  <div className="flex-1 mr-4 flex items-center gap-2">
                    <button onClick={() => toggleCat(cat.id)} className="p-1 hover:bg-gray-200 rounded transition">
                      {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                    </button>
                    <input
                      type="text"
                      value={cat.title}
                      onChange={(e) => updateCategory(catIdx, 'title', e.target.value)}
                      className="w-full font-bold text-lg bg-transparent border-b border-transparent hover:border-gray-300 focus:border-yellow-500 focus:outline-none px-1"
                      placeholder="Category Title"
                    />
                  </div>
                  <button onClick={() => removeCategory(catIdx)} className="text-red-500 hover:bg-red-100 p-2 rounded transition" title="Delete Category">
                    <Trash2 size={20} />
                  </button>
                </div>
                
                {isExpanded && (
                  <div className="p-4 space-y-6">
                    {/* Subcategories */}
                    {cat.subcategories && cat.subcategories.length > 0 && (
                      <div className="space-y-6">
                        {cat.subcategories.map((sub, subIdx) => (
                          <div key={sub.id} className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm">
                            <div className="flex items-center justify-between mb-4 border-b pb-2">
                              <input
                                type="text"
                                value={sub.title}
                                onChange={(e) => updateSubcategory(catIdx, subIdx, e.target.value)}
                                className="font-bold text-md bg-transparent border-b border-transparent hover:border-gray-300 focus:border-yellow-500 focus:outline-none px-1 flex-1 mr-4"
                                placeholder="Subcategory Title"
                              />
                              <button onClick={() => removeSubcategory(catIdx, subIdx)} className="text-red-500 hover:bg-red-50 p-1 rounded transition" title="Delete Subcategory">
                                <Trash2 size={18} />
                              </button>
                            </div>
                            
                            <div className="pl-2">
                              {sub.packages && sub.packages.map((pkg, pkgIdx) => (
                                <PackageEditor 
                                  key={pkg.id} 
                                  pkg={pkg} 
                                  onChange={(field, value) => updatePackage(catIdx, subIdx, pkgIdx, field, value)}
                                  onRemove={() => removePackage(catIdx, subIdx, pkgIdx)}
                                />
                              ))}
                              <button
                                onClick={() => addPackage(catIdx, subIdx)}
                                className="text-sm font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 transition"
                              >
                                <Plus size={16} /> Add Package to {sub.title || 'Subcategory'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Direct Packages (if no subcategories or mixed) */}
                    {(!cat.subcategories || cat.subcategories.length === 0 || (cat.packages && cat.packages.length > 0)) && (
                      <div className="pl-2">
                        {cat.packages && cat.packages.map((pkg, pkgIdx) => (
                          <PackageEditor 
                            key={pkg.id} 
                            pkg={pkg} 
                            onChange={(field, value) => updatePackage(catIdx, null, pkgIdx, field, value)}
                            onRemove={() => removePackage(catIdx, null, pkgIdx)}
                          />
                        ))}
                        <button
                          onClick={() => addPackage(catIdx, null)}
                          className="text-sm font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1 transition"
                        >
                          <Plus size={16} /> Add Package to {cat.title || 'Category'}
                        </button>
                      </div>
                    )}

                    {/* Add Subcategory Button */}
                    {(!cat.packages || cat.packages.length === 0) && (
                      <div className="pt-2 border-t border-gray-100">
                        <button
                          onClick={() => addSubcategory(catIdx)}
                          className="text-sm font-bold text-purple-600 hover:text-purple-800 flex items-center gap-1 transition"
                        >
                          <Plus size={16} /> Add Subcategory
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          
          <button
            onClick={addCategory}
            className="w-full py-4 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:text-gray-700 hover:border-gray-400 hover:bg-gray-50 transition flex items-center justify-center gap-2 font-bold"
          >
            <Plus size={20} /> Add New Category
          </button>
        </div>
      )}
    </div>
  );
};
