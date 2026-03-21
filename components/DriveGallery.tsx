import React, { useState, useEffect } from 'react';
import { Download, X, CheckSquare, Square, Image as ImageIcon, Video, Loader2, Play, Folder, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { fetchDriveFiles, extractFolderId, DriveFile, getDownloadUrl } from '../services/googleDriveService';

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
  const [previewFile, setPreviewFile] = useState<DriveFile | null>(null);
  const touchStartRef = React.useRef<number | null>(null);
  const touchEndRef = React.useRef<number | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderHistory, setFolderHistory] = useState<string[]>([]);
  const [folderNames, setFolderNames] = useState<Record<string, string>>({});

  const stateRef = React.useRef({ previewFile, folderHistory, onClose });
  useEffect(() => {
    stateRef.current = { previewFile, folderHistory, onClose };
  }, [previewFile, folderHistory, onClose]);

  const handleBackClick = () => {
    if (folderHistory.length > 0) {
      const newHistory = [...folderHistory];
      const previousFolderId = newHistory.pop();
      setFolderHistory(newHistory);
      setCurrentFolderId(previousFolderId || null);
      setSelectedFiles(new Set());
    }
  };

  // Handle hardware back button for mobile
  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const { previewFile, folderHistory, onClose } = stateRef.current;
      if (previewFile) {
        // If preview is open, close preview but prevent gallery from closing
        setPreviewFile(null);
        // Push state back so the gallery remains in history
        window.history.pushState({ modal: 'gallery' }, '');
      } else if (folderHistory.length > 0) {
        // If in a subfolder, go back to parent folder
        setFolderHistory(prev => {
          const newHistory = [...prev];
          const previousFolderId = newHistory.pop();
          setCurrentFolderId(previousFolderId || null);
          setSelectedFiles(new Set());
          return newHistory;
        });
        // Push state back so the gallery remains in history
        window.history.pushState({ modal: 'gallery' }, '');
      } else {
        // Otherwise close the gallery
        onClose();
      }
    };
    
    // Only push state if we aren't already in the gallery state
    if (!window.history.state || window.history.state.modal !== 'gallery') {
      window.history.pushState({ modal: 'gallery' }, '');
    }
    
    window.addEventListener('popstate', onPopState);
    
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []); // Empty dependency array to prevent history loops

  const handleClose = () => {
    if (window.history.state && window.history.state.modal === 'gallery') {
      window.history.back(); // This triggers popstate, which calls onClose
    } else {
      onClose();
    }
  };

  // Minimum swipe distance (in px)
  const minSwipeDistance = 50;

  const onTouchStart = (e: React.TouchEvent) => {
    touchEndRef.current = null; // otherwise the swipe is fired even with usual touch events
    touchStartRef.current = e.targetTouches[0].clientX;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    touchEndRef.current = e.targetTouches[0].clientX;
  };

  const onTouchEndHandler = () => {
    if (!touchStartRef.current || !touchEndRef.current) return;
    const distance = touchStartRef.current - touchEndRef.current;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;
    
    if (isLeftSwipe) {
      handleNext();
    } else if (isRightSwipe) {
      handlePrev();
    }
    
    // Reset values
    touchStartRef.current = null;
    touchEndRef.current = null;
  };

  const handlePrev = () => {
    if (!previewFile) return;
    const currentIndex = files.findIndex(f => f.id === previewFile.id);
    if (currentIndex > 0) {
      // Find previous non-folder file
      for (let i = currentIndex - 1; i >= 0; i--) {
        if (files[i].mimeType !== 'application/vnd.google-apps.folder') {
          setPreviewFile(files[i]);
          return;
        }
      }
    }
  };

  const handleNext = () => {
    if (!previewFile) return;
    const currentIndex = files.findIndex(f => f.id === previewFile.id);
    if (currentIndex < files.length - 1) {
      // Find next non-folder file
      for (let i = currentIndex + 1; i < files.length; i++) {
        if (files[i].mimeType !== 'application/vnd.google-apps.folder') {
          setPreviewFile(files[i]);
          return;
        }
      }
    }
  };

  useEffect(() => {
    console.log("DriveGallery mounted with folderUrl:", folderUrl);
    return () => {
      console.log("DriveGallery unmounted");
    };
  }, [folderUrl]);

  useEffect(() => {
    const initialFolderId = extractFolderId(folderUrl);
    if (initialFolderId) {
      setCurrentFolderId(initialFolderId);
    } else {
      setError('Invalid Google Drive folder link.');
      setLoading(false);
    }
  }, [folderUrl]);

  useEffect(() => {
    const loadFiles = async () => {
      if (!currentFolderId) return;
      
      setLoading(true);
      setError(null);

      try {
        const driveFiles = await fetchDriveFiles(currentFolderId);
        // Sort folders first, then files
        const sortedFiles = driveFiles.sort((a, b) => {
          const aIsFolder = a.mimeType === 'application/vnd.google-apps.folder';
          const bIsFolder = b.mimeType === 'application/vnd.google-apps.folder';
          if (aIsFolder && !bIsFolder) return -1;
          if (!aIsFolder && bIsFolder) return 1;
          return a.name.localeCompare(b.name);
        });
        setFiles(sortedFiles);
      } catch (err: any) {
        setError(err.message || 'Failed to load gallery. Please check the link and ensure the folder is public.');
      } finally {
        setLoading(false);
      }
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
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedFiles(newSelected);
  };

  const selectAll = () => {
    if (selectedFiles.size === files.length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(files.map(f => f.id)));
    }
  };

  const downloadFile = async (file: DriveFile) => {
    const downloadUrl = getDownloadUrl(file.id);

    // If running inside Android WebView with our interface, use native DownloadManager
    if (window.Android && window.Android.downloadFile) {
      window.Android.downloadFile(downloadUrl, file.name);
      return;
    }

    try {
      // Use API download URL directly for fetch to avoid CORS issues with webContentLink
      const response = await fetch(downloadUrl);
      if (!response.ok) throw new Error('Network response was not ok');
      const blob = await response.blob();

      // Fallback for Android WebViews without custom interface
      // Convert Blob to Base64 Data URI to force download in bare WebViews
      if (navigator.userAgent.match(/Android/i)) {
        const reader = new FileReader();
        reader.onloadend = () => {
          const a = document.createElement('a');
          a.style.display = 'none';
          a.href = reader.result as string;
          a.download = file.name;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        };
        reader.readAsDataURL(blob);
        return;
      }

      saveAs(blob, file.name);
    } catch (fetchErr) {
      console.error('Fetch download failed, falling back to link:', fetchErr);
      // Fallback if fetch fails
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = file.webContentLink || downloadUrl;
      a.download = file.name;
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const downloadSelected = async () => {
    if (selectedFiles.size === 0) return;
    
    setDownloading(true);
    try {
      const filesToDownload = Array.from(selectedFiles).map(id => files.find(f => f.id === id)).filter(Boolean) as DriveFile[];
      
      // Android WebView Workaround for multiple files
      if (navigator.userAgent.match(/Android/i)) {
        for (let i = 0; i < filesToDownload.length; i++) {
          await downloadFile(filesToDownload[i]);
          
          // Delay between downloads to prevent WebView from ignoring rapid requests
          if (i < filesToDownload.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
        }
        setDownloading(false);
        setSelectedFiles(new Set());
        return;
      }

      // For Web Browsers (Desktop/iOS): 
      // Download each file individually using hidden iframes to bypass browser popup blockers
      for (let i = 0; i < filesToDownload.length; i++) {
        const file = filesToDownload[i];
        
        // Create an invisible iframe to trigger the download without opening a new tab
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.src = getDownloadUrl(file.id);
        document.body.appendChild(iframe);
        
        // Clean up the iframe after a delay
        setTimeout(() => {
          if (document.body.contains(iframe)) document.body.removeChild(iframe);
        }, 15000);
        
        // Delay to prevent browser from blocking multiple rapid downloads
        if (i < filesToDownload.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
      
    } catch (err) {
      console.error('Download failed:', err);
      alert('Failed to download some files. They might be too large or restricted.');
    } finally {
      setDownloading(false);
      setSelectedFiles(new Set());
    }
  };

  const getHighResImage = (file: DriveFile) => {
    if (file.thumbnailLink) {
      // Replace the size parameter (e.g., =s220) with a larger size like =s1000
      return file.thumbnailLink.replace(/=s\d+/, '=s1000');
    }
    return '';
  };

  return (
    <div className="fixed inset-0 bg-black/90 z-50 flex flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-black/50 text-white border-b border-white/10">
        <div className="flex items-center gap-3">
          {folderHistory.length > 0 && (
            <button 
              onClick={handleBackClick}
              className="p-2 hover:bg-white/10 rounded-full transition"
              title="Go Back"
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <h2 className="text-xl font-bold">
            {folderHistory.length > 0 && currentFolderId && folderNames[currentFolderId] 
              ? folderNames[currentFolderId] 
              : title}
          </h2>
        </div>
        <div className="flex items-center gap-4">
          {files.length > 0 && (
            <>
              <button 
                onClick={selectAll}
                className="flex items-center gap-2 px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 transition"
              >
                {selectedFiles.size === files.length ? <CheckSquare size={18} /> : <Square size={18} />}
                <span className="hidden sm:inline">Select All</span>
              </button>
              
              <button 
                onClick={downloadSelected}
                disabled={selectedFiles.size === 0 || downloading}
                className="flex items-center gap-2 px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {downloading ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                <span className="hidden sm:inline">
                  {downloading ? 'Downloading...' : `Download (${selectedFiles.size})`}
                </span>
              </button>
            </>
          )}
          <button onClick={handleClose} className="p-2 hover:bg-white/10 rounded-full transition">
            <X size={24} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center h-full text-white/70">
            <Loader2 size={48} className="animate-spin mb-4" />
            <p>Loading gallery...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center h-full text-white">
            <div className="bg-red-500/20 text-red-200 p-6 rounded-xl max-w-md text-center">
              <p className="mb-4">{error}</p>
              <a href={folderUrl} target="_blank" rel="noreferrer" className="inline-block bg-white/10 hover:bg-white/20 px-4 py-2 rounded">
                Open in Google Drive instead
              </a>
            </div>
          </div>
        ) : files.length === 0 ? (
          <div className="flex items-center justify-center h-full text-white/50">
            <p>No files found in this folder.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {files.map(file => {
              const isFolder = file.mimeType === 'application/vnd.google-apps.folder';
              const isVideo = file.mimeType.includes('video');
              const isSelected = selectedFiles.has(file.id);
              
              if (isFolder) {
                return (
                  <div 
                    key={file.id}
                    className="relative aspect-square rounded-xl overflow-hidden cursor-pointer group border-2 border-transparent hover:border-white/30 bg-gray-800 flex flex-col items-center justify-center transition-all"
                    onClick={() => handleFolderClick(file)}
                  >
                    <Folder size={48} className="text-blue-400 mb-2" />
                    <p className="text-white text-sm text-center px-2 truncate w-full">{file.name}</p>
                  </div>
                );
              }

              return (
                <div 
                  key={file.id}
                  className={`relative aspect-square rounded-xl overflow-hidden cursor-pointer group border-2 transition-all ${isSelected ? 'border-blue-500' : 'border-transparent hover:border-white/30'}`}
                  onClick={() => setPreviewFile(file)}
                >
                  {/* Thumbnail */}
                  {file.thumbnailLink ? (
                    <img 
                      src={file.thumbnailLink.replace(/=s\d+/, '=s400')} 
                      alt={file.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                      {isVideo ? <Video size={32} className="text-white/50" /> : <ImageIcon size={32} className="text-white/50" />}
                    </div>
                  )}

                  {/* Video Indicator */}
                  {isVideo && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition">
                      <div className="w-12 h-12 rounded-full bg-black/50 flex items-center justify-center backdrop-blur-sm">
                        <Play size={24} className="text-white ml-1" />
                      </div>
                    </div>
                  )}

                  {/* Selection Checkbox */}
                  <div 
                    className="absolute top-2 left-2 p-1 rounded-full bg-black/40 text-white hover:bg-black/60 transition"
                    onClick={(e) => toggleSelect(file.id, e)}
                  >
                    {isSelected ? <CheckSquare size={20} className="text-blue-400" /> : <Square size={20} className="opacity-70" />}
                  </div>

                  {/* File Name Overlay (Hover) */}
                  <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition">
                    <p className="text-white text-xs truncate">{file.name}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewFile && (
        <div 
          className="fixed inset-0 z-[60] bg-black flex flex-col touch-none pt-[env(safe-area-inset-top)]"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEndHandler}
        >
          <div className="flex items-center justify-between p-4 bg-gradient-to-b from-black/80 to-transparent text-white absolute top-[env(safe-area-inset-top)] left-0 right-0 z-10">
            <p className="truncate max-w-md">{previewFile.name}</p>
            <div className="flex items-center gap-4">
              <button 
                onClick={(e) => {
                  e.preventDefault();
                  downloadFile(previewFile);
                }}
                className="p-2 hover:bg-white/10 rounded-full transition"
                title="Download"
              >
                <Download size={24} />
              </button>
              <button onClick={() => setPreviewFile(null)} className="p-2 hover:bg-white/10 rounded-full transition">
                <X size={24} />
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center p-4 sm:p-12 relative pb-[env(safe-area-inset-bottom)]">
            {/* Prev Button */}
            <button 
              onClick={handlePrev}
              className="absolute left-4 top-1/2 -translate-y-1/2 p-2 bg-black/50 hover:bg-black/80 text-white rounded-full transition z-20 hidden sm:block"
            >
              <ChevronLeft size={32} />
            </button>

            {previewFile.mimeType.includes('video') ? (
              <video 
                src={getDownloadUrl(previewFile.id)} 
                controls 
                autoPlay 
                className="max-w-full max-h-full rounded shadow-2xl pointer-events-auto"
              />
            ) : (
              <img 
                src={getHighResImage(previewFile)} 
                alt={previewFile.name}
                className="max-w-full max-h-full object-contain rounded shadow-2xl pointer-events-none"
                referrerPolicy="no-referrer"
                draggable={false}
              />
            )}

            {/* Next Button */}
            <button 
              onClick={handleNext}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-2 bg-black/50 hover:bg-black/80 text-white rounded-full transition z-20 hidden sm:block"
            >
              <ChevronRight size={32} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
