import React, { useState, useEffect, useRef } from 'react';
import { Download, X, CheckSquare, Square, Image as ImageIcon, Video, Loader2, Play, Folder, ArrowLeft, ChevronLeft, ChevronRight, Camera, UserX } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { fetchDriveFiles, extractFolderId, DriveFile, getDownloadUrl } from '../services/googleDriveService';

// Capacitor Imports
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Media } from '@capacitor-community/media';

interface DriveGalleryProps {
  folderUrl: string;
  onClose: () => void;
  title?: string;
}

export const DriveGallery: React.FC<DriveGalleryProps> = ({ folderUrl, onClose, title = "Gallery" }) => {
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<DriveFile | null>(null);
  
  // Face Recognition States
  const [isFilterActive, setIsFilterActive] = useState(false);
  const [matchedFiles, setMatchedFiles] = useState<Set<string>>(new Set());
  const [scanningProgress, setScanningProgress] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const touchStartRef = useRef<number | null>(null);
  const touchEndRef = useRef<number | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderHistory, setFolderHistory] = useState<string[]>([]);
  const [folderNames, setFolderNames] = useState<Record<string, string>>({});

  const stateRef = useRef({ previewFile, folderHistory, onClose });
  useEffect(() => { stateRef.current = { previewFile, folderHistory, onClose }; }, [previewFile, folderHistory, onClose]);

  const handleBackClick = () => {
    if (folderHistory.length > 0) {
      const newHistory = [...folderHistory];
      const previousFolderId = newHistory.pop();
      setFolderHistory(newHistory);
      setCurrentFolderId(previousFolderId || null);
      setSelectedFiles(new Set());
    }
  };

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const { previewFile, folderHistory, onClose } = stateRef.current;
      if (previewFile) {
        setPreviewFile(null);
        window.history.pushState({ modal: 'gallery' }, '');
      } else if (folderHistory.length > 0) {
        setFolderHistory(prev => {
          const newHistory = [...prev];
          setCurrentFolderId(newHistory.pop() || null);
          setSelectedFiles(new Set());
          return newHistory;
        });
        window.history.pushState({ modal: 'gallery' }, '');
      } else {
        onClose();
      }
    };
    if (!window.history.state || window.history.state.modal !== 'gallery') {
      window.history.pushState({ modal: 'gallery' }, '');
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleClose = () => {
    if (window.history.state && window.history.state.modal === 'gallery') window.history.back();
    else onClose();
  };

  const handlePrev = () => {
    if (!previewFile) return;
    const currentIndex = displayFiles.findIndex(f => f.id === previewFile.id);
    if (currentIndex > 0) {
      for (let i = currentIndex - 1; i >= 0; i--) {
        if (displayFiles[i].mimeType !== 'application/vnd.google-apps.folder') { setPreviewFile(displayFiles[i]); return; }
      }
    }
  };

  const handleNext = () => {
    if (!previewFile) return;
    const currentIndex = displayFiles.findIndex(f => f.id === previewFile.id);
    if (currentIndex < displayFiles.length - 1) {
      for (let i = currentIndex + 1; i < displayFiles.length; i++) {
        if (displayFiles[i].mimeType !== 'application/vnd.google-apps.folder') { setPreviewFile(displayFiles[i]); return; }
      }
    }
  };

  const onTouchStart = (e: React.TouchEvent) => { touchEndRef.current = null; touchStartRef.current = e.targetTouches[0].clientX; };
  const onTouchMove = (e: React.TouchEvent) => { touchEndRef.current = e.targetTouches[0].clientX; };
  const onTouchEndHandler = () => {
    if (!touchStartRef.current || !touchEndRef.current) return;
    const distance = touchStartRef.current - touchEndRef.current;
    if (distance > 50) handleNext();
    else if (distance < -50) handlePrev();
    touchStartRef.current = null; touchEndRef.current = null;
  };

  useEffect(() => {
    const initialFolderId = extractFolderId(folderUrl);
    if (initialFolderId) setCurrentFolderId(initialFolderId);
    else { setError('Invalid Google Drive folder link.'); setLoading(false); }
  }, [folderUrl]);

  useEffect(() => {
    const loadFiles = async () => {
      if (!currentFolderId) return;
      setLoading(true); setError(null);
      try {
        const driveFiles = await fetchDriveFiles(currentFolderId);
        const sortedFiles = driveFiles.sort((a, b) => {
          const aIsFolder = a.mimeType === 'application/vnd.google-apps.folder';
          const bIsFolder = b.mimeType === 'application/vnd.google-apps.folder';
          if (aIsFolder && !bIsFolder) return -1;
          if (!aIsFolder && bIsFolder) return 1;
          return a.name.localeCompare(b.name);
        });
        setFiles(sortedFiles);
      } catch (err: any) { setError(err.message || 'Failed to load gallery.'); } 
      finally { setLoading(false); }
    };
    loadFiles();
  }, [currentFolderId]);

  const handleFolderClick = (folder: DriveFile) => {
    if (currentFolderId) {
      setFolderHistory([...folderHistory, currentFolderId]);
      setFolderNames({ ...folderNames, [folder.id]: folder.name });
    }
    setCurrentFolderId(folder.id);
    setSelectedFiles(new Set());
  };

  const toggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newSelected = new Set(selectedFiles);
    if (newSelected.has(id)) newSelected.delete(id);
    else newSelected.add(id);
    setSelectedFiles(newSelected);
  };

  const selectAll = () => {
    if (selectedFiles.size === displayFiles.length) setSelectedFiles(new Set());
    else setSelectedFiles(new Set(displayFiles.map(f => f.id)));
  };

  // --- Face Recognition Logic ---
  const handleSelfieUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    // Reset input so the same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = '';

    setScanningProgress("Uploading & Analyzing Selfie...");
    try {
      // Step 1: Upload selfie and get scan session ID
      const formData = new FormData();
      formData.append('selfie', file);
      
      const initResponse = await fetch('/api/init-scan', {
        method: 'POST',
        body: formData
      });

      if (!initResponse.ok) {
        const errData = await initResponse.json();
        throw new Error(errData.error || 'Failed to analyze selfie');
      }

      const { selfieId } = await initResponse.json();
      
      // Step 2: Prepare gallery images
      const imageFiles = files.filter(f => f.mimeType.includes('image')).map(f => ({
        id: f.id,
        url: f.thumbnailLink ? f.thumbnailLink.replace(/=s\d+/, '=s800') : ''
      })).filter(f => f.url);

      if (imageFiles.length === 0) {
        alert("No images found in this folder to scan.");
        return;
      }

      let count = 0;
      const total = imageFiles.length;
      const batchSize = 5;
      const allMatchedIds = new Set<string>();
      let totalProcessed = 0;
      let totalErrors = 0;

      const getBase64FromUrl = async (url: string): Promise<string> => {
        return new Promise((resolve, reject) => {
          const img = new window.Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0);
              resolve(canvas.toDataURL('image/jpeg', 0.8));
            } else {
              reject(new Error('Canvas context null'));
            }
          };
          img.onerror = () => reject(new Error('Image load error'));
          img.src = url;
        });
      };

      // Step 3: Scan in batches and update progress
      for (let i = 0; i < total; i += batchSize) {
        const batch = imageFiles.slice(i, i + batchSize);
        
        const batchFormData = new FormData();
        batchFormData.append('selfieId', selfieId);

        // Fetch images as Blobs on the client and append to FormData
        await Promise.all(batch.map(async (file) => {
          try {
            const response = await fetch(file.url);
            if (!response.ok) throw new Error('Fetch failed');
            const blob = await response.blob();
            // Use file.id as the filename so the backend knows which image matched
            batchFormData.append('galleryImages', blob, file.id);
          } catch (e) {
            console.warn(`Failed to fetch image ${file.id} as blob`, e);
          }
        }));

        const batchResponse = await fetch('/api/scan-batch', {
          method: 'POST',
          body: batchFormData
        });

        if (batchResponse.ok) {
          const { matchedIds, processedCount, errors } = await batchResponse.json();
          matchedIds.forEach((id: string) => allMatchedIds.add(id));
          if (processedCount) totalProcessed += processedCount;
          if (errors && errors.length > 0) {
            totalErrors += errors.length;
            console.warn("Batch errors:", errors);
          }
        }

        count += batch.length;
        const percent = Math.round((count / total) * 100);
        setScanningProgress(`Scanning: ${count}/${total} (${percent}%)`);
      }

      if (totalErrors > 0 && totalProcessed === 0) {
        alert("Failed to process images. The images might be private or blocked.");
      } else if (allMatchedIds.size === 0) {
        alert("No matching photos found in this folder.");
      } else {
        setMatchedFiles(allMatchedIds);
        setIsFilterActive(true);
      }
    } catch (err: any) {
      console.error("Scan error", err);
      alert(err.message || "Error analyzing selfie.");
    } finally {
      setScanningProgress(null);
    }
  };

  const clearSelfie = () => {
    setIsFilterActive(false);
    setMatchedFiles(new Set());
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Filter files if selfie is uploaded
  const displayFiles = isFilterActive
    ? files.filter(f => f.mimeType === 'application/vnd.google-apps.folder' || matchedFiles.has(f.id))
    : files;

  // --- Download Logic ---
  const requestStoragePermission = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const status = await Filesystem.checkPermissions();
        if (status.publicStorage !== 'granted') await Filesystem.requestPermissions();
      } catch (e) { console.error("Permission request failed", e); }
    }
  };

  const downloadFile = async (file: DriveFile) => {
    const downloadUrl = getDownloadUrl(file.id);
    
    // If running inside Android WebView with our interface, use native DownloadManager
    if ((window as any).Android && (window as any).Android.downloadFile) {
      (window as any).Android.downloadFile(downloadUrl, file.name);
      return;
    }

    if (Capacitor.isNativePlatform()) {
        await requestStoragePermission();
        setDownloading(true); setDownloadProgress("ডাউনলোড হচ্ছে...");
        try {
            const fileName = `Chitroborno_${new Date().getTime()}_${file.name}`;
            const response = await fetch(downloadUrl);
            const blob = await response.blob();
            const base64Data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onerror = reject;
                reader.onload = () => resolve((reader.result as string).split(',')[1]);
                reader.readAsDataURL(blob);
            });
            await Filesystem.writeFile({ path: `Chitroborno/${fileName}`, data: base64Data, directory: Directory.Documents, recursive: true });
            setDownloadProgress("গ্যালারিতে সেভ হয়েছে!");
            setTimeout(() => setDownloadProgress(null), 3000);
        } catch (err) { alert("ডাউনলোডে সমস্যা হয়েছে!"); } 
        finally { setDownloading(false); }
        return;
    }
    try {
      const response = await fetch(downloadUrl);
      const blob = await response.blob();
      saveAs(blob, file.name);
    } catch (fetchErr) {
      const a = document.createElement('a'); a.href = file.webContentLink || downloadUrl; a.download = file.name; a.target = '_blank'; a.click();
    }
  };

  const downloadSelected = async () => {
    if (selectedFiles.size === 0) return;
    if (Capacitor.isNativePlatform()) await requestStoragePermission();
    setDownloading(true); setDownloadProgress("শুরু হচ্ছে...");

    try {
      const filesToDownload = Array.from(selectedFiles).map(id => displayFiles.find(f => f.id === id)).filter(Boolean) as DriveFile[];
      
      // Android WebView Workaround for multiple files
      if (navigator.userAgent.match(/Android/i) && !Capacitor.isNativePlatform()) {
        for (let i = 0; i < filesToDownload.length; i++) {
          await downloadFile(filesToDownload[i]);
          if (i < filesToDownload.length - 1) await new Promise(resolve => setTimeout(resolve, 1500));
        }
        setDownloading(false); setSelectedFiles(new Set());
        return;
      }

      if (Capacitor.isNativePlatform()) {
        let count = 0; const total = filesToDownload.length;
        for (const file of filesToDownload) {
          count++; setDownloadProgress(`ডাউনলোড হচ্ছে: ${count}/${total} (${Math.round((count / total) * 100)}%)`);
          const downloadUrl = getDownloadUrl(file.id);
          const fileName = `Chitroborno_${new Date().getTime()}_${file.name}`;
          try {
            const response = await fetch(downloadUrl);
            const blob = await response.blob();
            const base64Data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader(); reader.onerror = reject;
                reader.onload = () => resolve((reader.result as string).split(',')[1]);
                reader.readAsDataURL(blob);
            });
            await Filesystem.writeFile({ path: `Chitroborno/${fileName}`, data: base64Data, directory: Directory.Documents, recursive: true });
          } catch (err) { console.error('Download failed for', file.name, err); }
        }
        setDownloadProgress("সবগুলো ছবি সেভ হয়েছে!");
        setTimeout(() => setDownloadProgress(null), 4000);
        setDownloading(false); setSelectedFiles(new Set());
        return;
      }
      for (let i = 0; i < filesToDownload.length; i++) {
        const file = filesToDownload[i];
        const iframe = document.createElement('iframe'); iframe.style.display = 'none'; iframe.src = getDownloadUrl(file.id);
        document.body.appendChild(iframe);
        setTimeout(() => { if (document.body.contains(iframe)) document.body.removeChild(iframe); }, 15000);
        if (i < filesToDownload.length - 1) await new Promise(resolve => setTimeout(resolve, 1500));
      }
    } catch (err) { alert('Failed to download some files.'); } 
    finally { if (!Capacitor.isNativePlatform()) { setDownloading(false); setSelectedFiles(new Set()); } }
  };

  const getHighResImage = (file: DriveFile) => file.thumbnailLink ? file.thumbnailLink.replace(/=s\d+/, '=s1000') : '';

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      
      {/* Hidden File Input for Selfie */}
      <input type="file" accept="image/*" capture="user" ref={fileInputRef} className="hidden" onChange={handleSelfieUpload} />

      <div className="flex items-center justify-between p-4 bg-black/50 text-white border-b border-white/10 flex-wrap gap-2">
        <div className="flex items-center gap-3">
          {folderHistory.length > 0 && (
            <button onClick={handleBackClick} className="p-2 hover:bg-white/10 rounded-full transition"><ArrowLeft size={20} /></button>
          )}
          <h2 className="text-xl font-bold">
            {folderHistory.length > 0 && currentFolderId && folderNames[currentFolderId] ? folderNames[currentFolderId] : title}
          </h2>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
          
          {/* Face Recognition Buttons */}
          {files.length > 0 && (
            isFilterActive ? (
              <button onClick={clearSelfie} className="flex items-center gap-2 px-3 py-1.5 rounded bg-red-500/20 text-red-200 hover:bg-red-500/30 transition">
                <UserX size={18} />
                <span className="hidden sm:inline text-sm font-bold">Clear Filter</span>
              </button>
            ) : (
              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={scanningProgress !== null}
                className="flex items-center gap-2 px-3 py-1.5 rounded bg-purple-600 hover:bg-purple-700 disabled:opacity-50 transition"
              >
                {scanningProgress ? <Loader2 size={18} className="animate-spin" /> : <Camera size={18} />}
                <span className="text-sm font-bold">
                  {scanningProgress ? scanningProgress : 'Find Me'}
                </span>
              </button>
            )
          )}

          {displayFiles.length > 0 && (
            <>
              <button onClick={selectAll} className="flex items-center gap-2 px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 transition">
                {selectedFiles.size === displayFiles.length && displayFiles.length > 0 ? <CheckSquare size={18} /> : <Square size={18} />}
                <span className="hidden sm:inline">Select All</span>
              </button>
              <button 
                onClick={downloadSelected}
                disabled={selectedFiles.size === 0 || downloading}
                className="flex items-center gap-2 px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {downloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                <span className="text-sm font-bold">
                  {downloadProgress ? downloadProgress : (downloading ? 'Downloading...' : `Download (${selectedFiles.size})`)}
                </span>
              </button>
            </>
          )}
          <button onClick={handleClose} className="p-2 hover:bg-white/10 rounded-full transition"><X size={24} /></button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full text-white/70"><Loader2 size={48} className="animate-spin mb-4" /><p>Loading gallery...</p></div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full text-white">
            <div className="bg-red-500/20 text-red-200 p-6 rounded-xl max-w-md text-center"><p className="mb-4">{error}</p></div>
          </div>
        ) : scanningProgress ? (
          <div className="flex flex-col items-center justify-center h-full text-white/90">
            <Loader2 size={64} className="animate-spin mb-6 text-purple-500" />
            <p className="text-2xl font-bold text-purple-400 mb-2">{scanningProgress}</p>
            <p className="text-white/60">Please wait while we find your photos...</p>
          </div>
        ) : displayFiles.length === 0 ? (
          <div className="flex items-center justify-center h-full text-white/50"><p>No matching photos found.</p></div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {displayFiles.map(file => {
              const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
              const isVideo = file.mimeType.includes('video');
              const isSelected = selectedFiles.has(file.id);
              
              if (isFolder) {
                return (
                  <div key={file.id} className="relative aspect-square rounded-xl overflow-hidden cursor-pointer group border-2 border-transparent hover:border-white/30 bg-gray-800 flex flex-col items-center justify-center transition-all" onClick={() => handleFolderClick(file)}>
                    <Folder size={48} className="text-blue-400 mb-2" />
                    <p className="text-white text-sm text-center px-2 truncate w-full">{file.name}</p>
                  </div>
                );
              }

              return (
                <div key={file.id} className={`relative aspect-square rounded-xl overflow-hidden cursor-pointer group border-2 transition-all ${isSelected ? 'border-blue-500' : 'border-transparent hover:border-white/30'}`} onClick={() => setPreviewFile(file)}>
                  {file.thumbnailLink ? (
                    <img src={file.thumbnailLink.replace(/=s\d+/, '=s400')} alt={file.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" crossOrigin="anonymous" />
                  ) : (
                    <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                      {isVideo ? <Video size={32} className="text-white/50" /> : <ImageIcon size={32} className="text-white/50" />}
                    </div>
                  )}
                  {isVideo && <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40"><div className="w-12 h-12 rounded-full bg-black/50 flex items-center justify-center"><Play size={24} className="text-white ml-1" /></div></div>}
                  <div className="absolute top-2 left-2 p-1 rounded-full bg-black/40 text-white" onClick={(e) => toggleSelect(file.id, e)}>
                    {isSelected ? <CheckSquare size={20} className="text-blue-400" /> : <Square size={20} className="opacity-70" />}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {previewFile && (
        <div className="fixed inset-0 z-[60] bg-black flex flex-col touch-none pt-[env(safe-area-inset-top)]" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEndHandler}>
          <div className="flex items-center justify-between p-4 bg-gradient-to-b from-black/80 to-transparent text-white absolute top-[env(safe-area-inset-top)] left-0 right-0 z-10">
            <p className="truncate max-w-md">{previewFile.name}</p>
            <div className="flex items-center gap-4">
              <button onClick={(e) => { e.preventDefault(); downloadFile(previewFile); }} className="p-2 hover:bg-white/10 rounded-full transition"><Download size={24} /></button>
              <button onClick={() => setPreviewFile(null)} className="p-2 hover:bg-white/10 rounded-full transition"><X size={24} /></button>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 sm:p-12 relative pb-[env(safe-area-inset-bottom)]">
            <button onClick={handlePrev} className="absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-black/50 hover:bg-black/80 text-white rounded-full transition z-20 hidden sm:block"><ChevronLeft size={32} /></button>
            {previewFile.mimeType.includes('video') ? (
              <video src={getDownloadUrl(previewFile.id)} controls autoPlay className="max-w-full max-h-full rounded shadow-2xl pointer-events-auto" />
            ) : (
              <img src={getHighResImage(previewFile)} alt={previewFile.name} className="max-w-full max-h-full object-contain rounded shadow-2xl pointer-events-none" referrerPolicy="no-referrer" draggable={false} />
            )}
            <button onClick={handleNext} className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-black/50 hover:bg-black/80 text-white rounded-full transition z-20 hidden sm:block"><ChevronRight size={32} /></button>
          </div>
        </div>
      )}
    </div>
  );
};
