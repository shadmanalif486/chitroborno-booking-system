import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Plus, Trash2, Image as ImageIcon, Video, Calendar, 
  LogOut, LogIn, Shield, CheckCircle2, AlertCircle, Loader2, Upload, Star,
  BookOpen, FolderHeart, Layers, X, Edit2
} from 'lucide-react';
import { 
  signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword
} from 'firebase/auth';
import { 
  collection, addDoc, deleteDoc, updateDoc, setDoc, doc, onSnapshot, 
  query, orderBy, serverTimestamp, getDocs 
} from 'firebase/firestore';
import { ref, uploadBytes, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import imageCompression from 'browser-image-compression';
import { websiteContent } from '../../data/content';
import { TeamMember } from '../../types';
import { auth, db, storage, handleFirestoreError, OperationType } from '../../lib/firebase';
import { Album, initialRealAlbums, combineAlbums, markAlbumDeletedLocally, getDeletedAlbumIds } from '../../data/realAlbums';
import { useAuth } from '../../lib/AuthContext';
import ImageCropperModal from '../components/ImageCropperModal';

type Tab = 'photos' | 'albums' | 'featured' | 'events' | 'films' | 'hero' | 'about' | 'team';

export default function Admin() {
  const { user, role, loading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('photos');
  const [photos, setPhotos] = useState<any[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [films, setFilms] = useState<any[]>([]);
  const [heroSlides, setHeroSlides] = useState<any[]>([]);
  const [aboutPhotos, setAboutPhotos] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<{col: string, id: string} | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [optimizing, setOptimizing] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);

  // Albums state
  const [albumForm, setAlbumForm] = useState({
    title: '',
    subtitle: '',
    coverUrl: '',
    photoUrlsText: '',
  });
  const [selectedCoverFile, setSelectedCoverFile] = useState<File | null>(null);
  const [selectedAlbumFiles, setSelectedAlbumFiles] = useState<File[]>([]);
  const [managingAlbum, setManagingAlbum] = useState<Album | null>(null);
  const [addMoreFiles, setAddMoreFiles] = useState<File[]>([]);
  const [addMoreUrlsText, setAddMoreUrlsText] = useState('');

  const CLOUDINARY_CLOUD_NAME = 'dm5cs8e5b';
  const CLOUDINARY_UPLOAD_PRESET = 'Chitroborno';

  const uploadToCloudinary = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      {
        method: 'POST',
        body: formData,
      }
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || 'Cloudinary upload failed');
    }

    const data = await response.json();
    return data.secure_url;
  };

  useEffect(() => {
    console.log('ADMIN DASHBOARD LOADED - VERSION 2.3');
    console.log('Firebase Storage Instance:', storage ? 'Initialized' : 'Missing');
  }, []);

  // Form states
  const [photoForm, setPhotoForm] = useState({ url: '', category: 'Wedding' });
  const [eventForm, setEventForm] = useState({ title: '', date: '', type: '', pin: '', galleryLink: '' });
  const [filmForm, setFilmForm] = useState({ title: '', subtitle: '', youtubeId: '', thumbnail: '', isFeatured: true });
  const [heroForm, setHeroForm] = useState({ url: '' });
  const [aboutPhotoForm, setAboutPhotoForm] = useState({ url: '' });
  const [teamForm, setTeamForm] = useState({ name: '', role: '', photo: '', facebook: '', instagram: '', order: 0 });

  useEffect(() => {
    if (role !== 'admin') return;

    const unsubPhotos = onSnapshot(
      query(collection(db, 'photos'), orderBy('createdAt', 'desc')),
      (snapshot) => setPhotos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (err) => handleFirestoreError(err, OperationType.GET, 'photos')
    );

    let latestDeletedIds = getDeletedAlbumIds();
    let latestFsAlbums: Album[] = [];

    const updateAdminAlbums = () => {
      setAlbums(combineAlbums(latestFsAlbums, latestDeletedIds));
    };

    const unsubAlbums = onSnapshot(
      query(collection(db, 'albums'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        latestFsAlbums = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Album[];
        updateAdminAlbums();
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'albums')
    );

    const unsubDeletedAlbums = onSnapshot(
      collection(db, 'deleted_albums'),
      (snapshot) => {
        const ids = new Set([
          ...Array.from(getDeletedAlbumIds()),
          ...snapshot.docs.map(d => d.id)
        ]);
        latestDeletedIds = ids;
        updateAdminAlbums();
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'deleted_albums')
    );

    const unsubEvents = onSnapshot(
      query(collection(db, 'events'), orderBy('createdAt', 'desc')),
      (snapshot) => setEvents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (err) => handleFirestoreError(err, OperationType.GET, 'events')
    );

    const unsubFilms = onSnapshot(
      query(collection(db, 'films'), orderBy('createdAt', 'desc')),
      (snapshot) => setFilms(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (err) => handleFirestoreError(err, OperationType.GET, 'films')
    );

    const unsubHero = onSnapshot(
      query(collection(db, 'hero_slides'), orderBy('createdAt', 'desc')),
      (snapshot) => setHeroSlides(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (err) => handleFirestoreError(err, OperationType.GET, 'hero_slides')
    );

    const unsubAboutPhotos = onSnapshot(
      query(collection(db, 'about_photos'), orderBy('createdAt', 'desc')),
      (snapshot) => setAboutPhotos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }))),
      (err) => handleFirestoreError(err, OperationType.GET, 'about_photos')
    );

    const unsubTeam = onSnapshot(
      query(collection(db, 'team'), orderBy('order', 'asc')),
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
          setTeamMembers(demoTeam);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, 'team')
    );

    return () => {
      unsubPhotos();
      unsubAlbums();
      unsubDeletedAlbums();
      unsubEvents();
      unsubFilms();
      unsubHero();
      unsubAboutPhotos();
      unsubTeam();
    };
  }, [role]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoggingIn(true);
    const cleanEmail = email.trim();
    
    console.log('Attempting login for:', cleanEmail);
    
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      console.log('Login successful');
      showMessage('Logged in successfully!', 'success');
    } catch (err: any) {
      console.error('Login error code:', err.code);
      console.error('Login error message:', err.message);

      // Special handling for the main admin email
      if (cleanEmail === 'shadmanalif486@gmail.com') {
        try {
          console.log('Admin email detected. Attempting auto-registration...');
          await createUserWithEmailAndPassword(auth, cleanEmail, password);
          console.log('Admin registration successful');
          showMessage('Account created and logged in successfully!', 'success');
          return;
        } catch (signUpErr: any) {
          console.error('Auto-registration error code:', signUpErr.code);
          if (signUpErr.code === 'auth/email-already-in-use') {
            setError('Invalid password for this admin account.');
          } else if (signUpErr.code === 'auth/weak-password') {
            setError('Password is too weak. Please use at least 6 characters.');
          } else {
            setError(signUpErr.message || 'Authentication failed.');
          }
          return;
        }
      }

      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Invalid email or password.');
      } else if (err.code === 'auth/operation-not-allowed') {
        setError('Email/Password login is not enabled in Firebase Console.');
      } else {
        setError(err?.message || 'Login failed. Please try again.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => signOut(auth);

  const showMessage = (msg: string, type: 'success' | 'error') => {
    if (type === 'success') {
      setSuccess(msg);
      setTimeout(() => setSuccess(null), 3000);
    } else {
      setError(msg);
      setTimeout(() => setError(null), 3000);
    }
  };

  const addPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedFiles.length === 0 && !photoForm.url) {
      showMessage('Please select at least one file or provide a URL', 'error');
      return;
    }

    setLoading(true);
    try {
      if (!auth.currentUser) {
        throw new Error('You must be logged in to upload photos');
      }
      
      if (selectedFiles.length > 0) {
        const totalFiles = selectedFiles.length;
        for (let i = 0; i < totalFiles; i++) {
          const file = selectedFiles[i];
          setUploadProgress(Math.round((i / totalFiles) * 100));
          
          setOptimizing(true);
          let fileToUpload = file;
          try {
            const options = {
              maxSizeMB: 0.8, // Slightly smaller for better optimization
              maxWidthOrHeight: 2560,
              useWebWorker: true,
              initialQuality: 0.85 // High quality but compressed
            };
            fileToUpload = await imageCompression(file, options);
          } catch (compressionErr) {
            console.error('Compression failed:', compressionErr);
          }
          setOptimizing(false);

          const finalUrl = await uploadToCloudinary(fileToUpload);
          
          await addDoc(collection(db, 'photos'), {
            url: finalUrl,
            category: photoForm.category,
            createdAt: serverTimestamp()
          });
        }
      } else if (photoForm.url) {
        await addDoc(collection(db, 'photos'), {
          url: photoForm.url,
          category: photoForm.category,
          createdAt: serverTimestamp()
        });
      }
      
      setPhotoForm({ url: '', category: 'Wedding' });
      setSelectedFiles([]);
      showMessage(`${selectedFiles.length || 1} photo(s) added successfully!`, 'success');
    } catch (err: any) {
      console.error('Error adding photo:', err);
      setError(err?.message || 'Failed to add photo');
    } finally {
      setLoading(false);
      setOptimizing(false);
      setUploadProgress(null);
    }
  };

  const toggleFeatured = async (photo: any) => {
    try {
      await updateDoc(doc(db, 'photos', photo.id), {
        isFeatured: !photo.isFeatured
      });
      showMessage(`Photo ${photo.isFeatured ? 'removed from' : 'added to'} featured!`, 'success');
    } catch (err: any) {
      console.error('Error toggling featured:', err);
      setError(err?.message || 'Failed to update photo');
    }
  };

  const addAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!albumForm.title.trim()) {
      showMessage('Please provide an album title', 'error');
      return;
    }
    if (!selectedCoverFile && !albumForm.coverUrl.trim()) {
      showMessage('Please provide a cover photo (file or URL)', 'error');
      return;
    }

    setLoading(true);
    try {
      if (!auth.currentUser) {
        throw new Error('You must be logged in to create albums');
      }

      // 1. Upload cover if file provided
      let finalCoverUrl = albumForm.coverUrl.trim();
      if (selectedCoverFile) {
        setOptimizing(true);
        let fileToUpload = selectedCoverFile;
        try {
          fileToUpload = await imageCompression(selectedCoverFile, {
            maxSizeMB: 1,
            maxWidthOrHeight: 2560,
            useWebWorker: true,
            initialQuality: 0.85
          });
        } catch (e) {}
        setOptimizing(false);
        finalCoverUrl = await uploadToCloudinary(fileToUpload);
      }

      // 2. Upload album photos if files provided
      const finalPhotos: string[] = [];
      if (selectedAlbumFiles.length > 0) {
        const total = selectedAlbumFiles.length;
        for (let i = 0; i < total; i++) {
          setUploadProgress(Math.round(((i + 1) / total) * 100));
          let fileToUpload = selectedAlbumFiles[i];
          try {
            fileToUpload = await imageCompression(fileToUpload, {
              maxSizeMB: 0.8,
              maxWidthOrHeight: 2560,
              useWebWorker: true,
              initialQuality: 0.85
            });
          } catch (e) {}
          const url = await uploadToCloudinary(fileToUpload);
          finalPhotos.push(url);
        }
      }

      // Also include any URLs pasted into photoUrlsText
      if (albumForm.photoUrlsText.trim()) {
        const urls = albumForm.photoUrlsText
          .split(/[\n,]+/)
          .map(u => u.trim())
          .filter(u => u.startsWith('http://') || u.startsWith('https://'));
        finalPhotos.push(...urls);
      }

      if (finalPhotos.length === 0 && finalCoverUrl) {
        finalPhotos.push(finalCoverUrl);
      }

      await addDoc(collection(db, 'albums'), {
        title: albumForm.title.trim().toUpperCase(),
        subtitle: albumForm.subtitle.trim() || 'Wedding Story',
        coverUrl: finalCoverUrl,
        photos: finalPhotos,
        createdAt: serverTimestamp()
      });

      setAlbumForm({ title: '', subtitle: '', coverUrl: '', photoUrlsText: '' });
      setSelectedCoverFile(null);
      setSelectedAlbumFiles([]);
      showMessage(`Album "${albumForm.title.toUpperCase()}" created with ${finalPhotos.length} photos!`, 'success');
    } catch (err: any) {
      console.error('Error adding album:', err);
      setError(err?.message || 'Failed to create album');
    } finally {
      setLoading(false);
      setOptimizing(false);
      setUploadProgress(null);
    }
  };

  const handleAddPhotosToExistingAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managingAlbum) return;
    setError(null);
    if (addMoreFiles.length === 0 && !addMoreUrlsText.trim()) {
      showMessage('Please select photos or enter URLs to add', 'error');
      return;
    }

    setLoading(true);
    try {
      const newUrls: string[] = [];
      if (addMoreFiles.length > 0) {
        const total = addMoreFiles.length;
        for (let i = 0; i < total; i++) {
          setUploadProgress(Math.round(((i + 1) / total) * 100));
          let fileToUpload = addMoreFiles[i];
          try {
            fileToUpload = await imageCompression(fileToUpload, {
              maxSizeMB: 0.8,
              maxWidthOrHeight: 2560,
              useWebWorker: true,
              initialQuality: 0.85
            });
          } catch (e) {}
          const url = await uploadToCloudinary(fileToUpload);
          newUrls.push(url);
        }
      }

      if (addMoreUrlsText.trim()) {
        const urls = addMoreUrlsText
          .split(/[\n,]+/)
          .map(u => u.trim())
          .filter(u => u.startsWith('http://') || u.startsWith('https://'));
        newUrls.push(...urls);
      }

      const updatedPhotos = [...(managingAlbum.photos || []), ...newUrls];
      
      await setDoc(doc(db, 'albums', managingAlbum.id), {
        title: managingAlbum.title,
        subtitle: managingAlbum.subtitle || 'Wedding Story',
        coverUrl: managingAlbum.coverUrl,
        photos: updatedPhotos,
        createdAt: managingAlbum.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });

      setManagingAlbum({ ...managingAlbum, photos: updatedPhotos });
      setAddMoreFiles([]);
      setAddMoreUrlsText('');
      showMessage(`Added ${newUrls.length} photos to "${managingAlbum.title}"!`, 'success');
    } catch (err: any) {
      console.error('Error adding photos to album:', err);
      setError(err?.message || 'Failed to add photos to album');
    } finally {
      setLoading(false);
      setUploadProgress(null);
    }
  };

  const handleDeletePhotoFromAlbum = async (photoIndex: number) => {
    if (!managingAlbum) return;
    try {
      const updatedPhotos = managingAlbum.photos.filter((_, idx) => idx !== photoIndex);
      await setDoc(doc(db, 'albums', managingAlbum.id), {
        title: managingAlbum.title,
        subtitle: managingAlbum.subtitle || 'Wedding Story',
        coverUrl: managingAlbum.coverUrl,
        photos: updatedPhotos,
        createdAt: managingAlbum.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });
      setManagingAlbum({ ...managingAlbum, photos: updatedPhotos });
      showMessage('Photo removed from album', 'success');
    } catch (err: any) {
      console.error('Error deleting photo from album:', err);
      setError('Failed to remove photo');
    }
  };

  const addEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await addDoc(collection(db, 'events'), {
        ...eventForm,
        createdAt: serverTimestamp()
      });
      setEventForm({ title: '', date: '', type: '', pin: '', galleryLink: '' });
      showMessage('Event added successfully!', 'success');
    } catch (err: any) {
      console.error('Error adding event:', err);
      setError(err?.message || 'Failed to add event');
      if (err?.code?.startsWith('firestore/')) {
        try { handleFirestoreError(err, OperationType.CREATE, 'events'); } catch {}
      }
    } finally {
      setLoading(false);
    }
  };

  const addFilm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await addDoc(collection(db, 'films'), {
        ...filmForm,
        createdAt: serverTimestamp()
      });
      setFilmForm({ title: '', subtitle: '', youtubeId: '', thumbnail: '', isFeatured: true });
      showMessage('Film added successfully!', 'success');
    } catch (err: any) {
      console.error('Error adding film:', err);
      setError(err?.message || 'Failed to add film');
      if (err?.code?.startsWith('firestore/')) {
        try { handleFirestoreError(err, OperationType.CREATE, 'films'); } catch {}
      }
    } finally {
      setLoading(false);
    }
  };

  const addHeroSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedFiles.length === 0 && !heroForm.url) {
      showMessage('Please select a file or provide a URL', 'error');
      return;
    }

    setLoading(true);
    try {
      if (!auth.currentUser) {
        throw new Error('You must be logged in to upload hero slides');
      }
      
      let finalUrl = '';

      if (selectedFiles.length > 0) {
        setOptimizing(true);
        const file = selectedFiles[0]; // Only one for hero slide
        let fileToUpload = file;
        try {
          const options = {
            maxSizeMB: 1.5,
            maxWidthOrHeight: 3840,
            useWebWorker: true,
            initialQuality: 0.9
          };
          fileToUpload = await imageCompression(file, options);
        } catch (compressionErr) {
          console.error('Hero compression failed:', compressionErr);
        }
        setOptimizing(false);
        finalUrl = await uploadToCloudinary(fileToUpload);
      } else if (heroForm.url) {
        finalUrl = heroForm.url;
      }

      await addDoc(collection(db, 'hero_slides'), {
        url: finalUrl,
        createdAt: serverTimestamp()
      });
      
      setHeroForm({ url: '' });
      setSelectedFiles([]);
      showMessage('Hero slide added successfully!', 'success');
    } catch (err: any) {
      console.error('Error in addHeroSlide:', err);
      setError(err?.message || 'Failed to add hero slide');
    } finally {
      setLoading(false);
      setOptimizing(false);
      setUploadProgress(null);
    }
  };

  const addAboutPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedFiles.length === 0 && !aboutPhotoForm.url) {
      showMessage('Please select a file or provide a URL', 'error');
      return;
    }

    setLoading(true);
    try {
      if (!auth.currentUser) {
        throw new Error('You must be logged in to upload photos');
      }
      
      let finalUrl = '';

      if (selectedFiles.length > 0) {
        setOptimizing(true);
        const file = selectedFiles[0];
        let fileToUpload = file;
        try {
          const options = {
            maxSizeMB: 1.0,
            maxWidthOrHeight: 1920,
            useWebWorker: true,
            initialQuality: 0.85
          };
          fileToUpload = await imageCompression(file, options);
        } catch (compressionErr) {
          console.error('About photo compression failed:', compressionErr);
        }
        setOptimizing(false);
        finalUrl = await uploadToCloudinary(fileToUpload);
      } else if (aboutPhotoForm.url) {
        finalUrl = aboutPhotoForm.url;
      }

      await addDoc(collection(db, 'about_photos'), {
        url: finalUrl,
        createdAt: serverTimestamp()
      });
      
      setAboutPhotoForm({ url: '' });
      setSelectedFiles([]);
      showMessage('About photo added successfully!', 'success');
    } catch (err: any) {
      console.error('Error in addAboutPhoto:', err);
      setError(err?.message || 'Failed to add about photo');
    } finally {
      setLoading(false);
      setOptimizing(false);
      setUploadProgress(null);
    }
  };

  const addTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (selectedFiles.length === 0 && !teamForm.photo) {
      showMessage('Please select a photo or provide a URL', 'error');
      return;
    }

    setLoading(true);
    try {
      let finalUrl = '';

      if (selectedFiles.length > 0) {
        setOptimizing(true);
        const file = selectedFiles[0];
        let fileToUpload = file;
        try {
          const options = {
            maxSizeMB: 0.5,
            maxWidthOrHeight: 1200,
            useWebWorker: true,
            initialQuality: 0.8
          };
          fileToUpload = await imageCompression(file, options);
        } catch (compressionErr) {
          console.error('Team photo compression failed:', compressionErr);
        }
        setOptimizing(false);
        finalUrl = await uploadToCloudinary(fileToUpload);
      } else if (teamForm.photo) {
        finalUrl = teamForm.photo;
      }

      await addDoc(collection(db, 'team'), {
        ...teamForm,
        photo: finalUrl,
        createdAt: serverTimestamp()
      });
      
      setTeamForm({ name: '', role: '', photo: '', facebook: '', instagram: '', order: teamMembers.length + 1 });
      setSelectedFiles([]);
      showMessage('Team member added successfully!', 'success');
    } catch (err: any) {
      console.error('Error in addTeamMember:', err);
      setError(err?.message || 'Failed to add team member');
    } finally {
      setLoading(false);
      setOptimizing(false);
      setUploadProgress(null);
    }
  };

  const handleCropComplete = (croppedBlob: Blob) => {
    const file = new File([croppedBlob], "cropped-team-photo.jpg", { type: "image/jpeg" });
    setSelectedFiles([file]);
    setCropImageSrc(null);
  };

  const deleteItem = (col: string, id: string) => {
    console.log(`Setting item to delete: ${col}/${id}`);
    setItemToDelete({ col, id });
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    const { col, id } = itemToDelete;
    console.log(`Confirming delete for: ${col}/${id}`);
    setError(null);
    try {
      if (col === 'albums') {
        // 1. Mark in localStorage immediately for instant local deletion
        markAlbumDeletedLocally(id);

        // 2. Persist tombstone in Firestore deleted_albums so it stays deleted across all devices
        try {
          await setDoc(doc(db, 'deleted_albums', id), {
            deletedAt: serverTimestamp()
          });
        } catch (delErr) {
          console.warn('Could not record to deleted_albums in Firestore:', delErr);
        }

        // 3. Delete from albums collection in Firestore if it exists there
        try {
          await deleteDoc(doc(db, 'albums', id));
        } catch (delErr) {
          console.warn('Could not delete from albums collection:', delErr);
        }

        // 4. Update local state immediately
        setAlbums(prev => prev.filter(a => a.id !== id));
      } else {
        const docRef = doc(db, col, id);
        await deleteDoc(docRef);
      }
      if (managingAlbum?.id === id) {
        setManagingAlbum(null);
      }
      console.log(`Successfully deleted ${col}/${id}`);
      showMessage('Item deleted successfully!', 'success');
    } catch (err: any) {
      console.error('Error deleting item:', err);
      setError(err?.message || 'Failed to delete item');
      if (err?.code?.startsWith('firestore/')) {
        try { handleFirestoreError(err, OperationType.DELETE, col); } catch {}
      }
    } finally {
      setItemToDelete(null);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black">
        <Loader2 className="w-8 h-8 text-orange-500 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black px-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-zinc-900/50 p-8 rounded-2xl border border-white/10"
        >
          <div className="text-center mb-8">
            <Shield className="w-16 h-16 text-orange-500 mx-auto mb-6" />
            <h1 className="text-2xl font-bold mb-2">Admin Access</h1>
            <p className="text-gray-400">Please login with your admin account.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Email Address</label>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 focus:border-orange-500 outline-none transition-colors"
                placeholder="admin@example.com"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Password</label>
              <input 
                type="password" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 focus:border-orange-500 outline-none transition-colors"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 text-red-500 text-sm bg-red-500/10 p-3 rounded-lg">
                <AlertCircle className="w-4 h-4" />
                {error}
              </div>
            )}

            <button 
              type="submit"
              disabled={isLoggingIn}
              className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-colors"
            >
              {isLoggingIn ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <LogIn className="w-5 h-5" />
                  Login
                </>
              )}
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  if (role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-black px-4">
        <div className="max-w-md w-full bg-zinc-900/50 p-8 rounded-2xl border border-white/10 text-center">
          <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-6" />
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-gray-400 mb-2">You do not have administrator privileges.</p>
          <p className="text-gray-500 text-sm mb-8">Email: {user.email} | Role: {role || 'none'}</p>
          <button 
            onClick={handleLogout}
            className="w-full bg-white/10 hover:bg-white/20 text-white py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Logout
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black pt-32 pb-24 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-3xl font-bold mb-2">Admin Dashboard</h1>
            <p className="text-gray-400">Welcome back, {user.displayName || 'Admin'}</p>
          </div>
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Logout
          </button>
        </div>

        {/* Notifications */}
        <AnimatePresence>
          {success && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-green-500/10 border border-green-500/50 text-green-500 p-4 rounded-xl mb-8 flex items-center gap-3"
            >
              <CheckCircle2 className="w-5 h-5" />
              {success}
            </motion.div>
          )}
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-red-500/10 border border-red-500/50 text-red-500 p-4 rounded-xl mb-8 flex items-center gap-3"
            >
              <AlertCircle className="w-5 h-5" />
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tabs */}
        <div className="flex gap-4 mb-12 overflow-x-auto pb-2">
          {[
            { id: 'photos', label: 'Photos', icon: ImageIcon },
            { id: 'albums', label: 'Albums', icon: BookOpen },
            { id: 'featured', label: 'Featured', icon: Star },
            { id: 'events', label: 'Events', icon: Calendar },
            { id: 'films', label: 'Films', icon: Video },
            { id: 'hero', label: 'Hero Slides', icon: ImageIcon },
            { id: 'about', label: 'About Photos', icon: ImageIcon },
            { id: 'team', label: 'Team', icon: ImageIcon },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as Tab)}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20' 
                  : 'bg-zinc-900 text-gray-400 hover:text-white'
              }`}
            >
              <tab.icon className="w-5 h-5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Form Column */}
          <div className="lg:col-span-1">
            <div className="bg-zinc-900/50 p-8 rounded-2xl border border-white/10 sticky top-32">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Plus className="w-5 h-5 text-orange-500" />
                Add New {activeTab === 'hero' ? 'Hero Slide' : activeTab === 'about' ? 'About Photo' : activeTab === 'team' ? 'Team Member' : activeTab === 'albums' ? 'Album' : activeTab.charAt(0).toUpperCase() + activeTab.slice(1, -1)}
              </h2>

      {activeTab === 'photos' && (
                <form onSubmit={addPhoto} className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Upload Photos (Multiple)</label>
                    <div className="relative group">
                      <input 
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={e => {
                          const files = Array.from(e.target.files || []);
                          setSelectedFiles(prev => [...prev, ...files]);
                        }}
                        className="hidden"
                        id="photo-upload"
                      />
                      <label 
                        htmlFor="photo-upload"
                        className="flex flex-col items-center justify-center w-full min-h-[128px] bg-black border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-orange-500/50 transition-all group-hover:bg-white/5 p-4"
                      >
                        {selectedFiles.length > 0 ? (
                          <div className="w-full">
                            <div className="grid grid-cols-3 gap-2 mb-3">
                              {selectedFiles.slice(0, 6).map((file, idx) => (
                                <div key={idx} className="relative aspect-square">
                                  <img 
                                    src={URL.createObjectURL(file)} 
                                    alt="Preview" 
                                    className="w-full h-full object-cover rounded-lg"
                                  />
                                </div>
                              ))}
                              {selectedFiles.length > 6 && (
                                <div className="aspect-square bg-white/5 rounded-lg flex items-center justify-center text-xs text-gray-400">
                                  +{selectedFiles.length - 6} more
                                </div>
                              )}
                            </div>
                            <p className="text-xs text-white text-center font-medium">{selectedFiles.length} files selected</p>
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedFiles([]);
                              }}
                              className="mt-2 w-full text-[10px] text-red-500 hover:text-red-400 underline text-center"
                            >
                              Remove All
                            </button>
                          </div>
                        ) : (
                          <div className="text-center">
                            <Upload className="w-8 h-8 text-gray-500 mx-auto mb-2" />
                            <p className="text-sm text-gray-400">Click to upload or drag & drop</p>
                            <p className="text-[10px] text-gray-600 mt-1">You can select multiple photos</p>
                          </div>
                        )}
                      </label>
                    </div>
                  </div>

                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-white/5"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-zinc-900 px-2 text-gray-500">Or use URL</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Photo URL</label>
                    <input 
                      type="url"
                      value={photoForm.url}
                      onChange={e => setPhotoForm({ ...photoForm, url: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="https://..."
                      disabled={selectedFiles.length > 0}
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Category</label>
                    <select 
                      value={photoForm.category}
                      onChange={e => setPhotoForm({ ...photoForm, category: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    >
                      <option>Album</option>
                      <option>Holud</option>
                      <option>Wedding</option>
                      <option>Reception</option>
                      <option>Portraits</option>
                    </select>
                  </div>
                  <button 
                    disabled={loading}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-3 rounded-xl font-medium transition-colors relative overflow-hidden"
                  >
                    {loading && uploadProgress !== null && (
                      <div 
                        className="absolute inset-0 bg-orange-600 transition-all duration-300" 
                        style={{ width: `${uploadProgress}%`, opacity: 0.5 }}
                      />
                    )}
                    <span className="relative z-10">
                      {loading 
                        ? (optimizing 
                            ? 'Optimizing...' 
                            : (uploadProgress !== null 
                                ? `Uploading ${Math.round(uploadProgress)}%` 
                                : 'Processing...')) 
                        : 'Add Photo'}
                    </span>
                  </button>
                </form>
              )}

              {activeTab === 'albums' && (
                <form onSubmit={addAlbum} className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">
                      Album Title <span className="text-orange-500">*</span>
                    </label>
                    <input 
                      type="text"
                      required
                      value={albumForm.title}
                      onChange={e => setAlbumForm({ ...albumForm, title: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500 uppercase font-semibold"
                      placeholder="e.g. NAFIA & ALVI"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">
                      Subtitle / Event Type (Optional)
                    </label>
                    <input 
                      type="text"
                      value={albumForm.subtitle}
                      onChange={e => setAlbumForm({ ...albumForm, subtitle: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="e.g. Wedding Story"
                    />
                  </div>

                  {/* Cover Photo */}
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">
                      Cover Photo <span className="text-orange-500">*</span>
                    </label>
                    <div className="relative group">
                      <input 
                        type="file"
                        accept="image/*"
                        onChange={e => {
                          const file = e.target.files?.[0] || null;
                          setSelectedCoverFile(file);
                        }}
                        className="hidden"
                        id="album-cover-upload"
                      />
                      <label 
                        htmlFor="album-cover-upload"
                        className="flex flex-col items-center justify-center w-full min-h-[110px] bg-black border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-orange-500/50 transition-all p-3"
                      >
                        {selectedCoverFile ? (
                          <div className="text-center w-full flex flex-col items-center">
                            <img 
                              src={URL.createObjectURL(selectedCoverFile)} 
                              alt="Cover Preview" 
                              className="h-20 w-32 object-cover rounded-lg mb-2 shadow"
                            />
                            <p className="text-xs text-white truncate max-w-[200px]">{selectedCoverFile.name}</p>
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedCoverFile(null);
                              }}
                              className="mt-1 text-[10px] text-red-500 hover:text-red-400 underline cursor-pointer"
                            >
                              Remove Cover
                            </button>
                          </div>
                        ) : (
                          <div className="text-center">
                            <Upload className="w-6 h-6 text-gray-500 mx-auto mb-1" />
                            <p className="text-xs text-gray-400">Click to upload cover photo</p>
                          </div>
                        )}
                      </label>
                    </div>
                    {!selectedCoverFile && (
                      <input 
                        type="url"
                        value={albumForm.coverUrl}
                        onChange={e => setAlbumForm({ ...albumForm, coverUrl: e.target.value })}
                        className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 mt-2 text-xs text-white focus:outline-none focus:border-orange-500"
                        placeholder="Or enter cover photo URL (https://...)"
                      />
                    )}
                  </div>

                  {/* Album Gallery Photos */}
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">
                      Photos Inside Album (Multiple)
                    </label>
                    <div className="relative group">
                      <input 
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={e => {
                          const files = Array.from(e.target.files || []);
                          setSelectedAlbumFiles(prev => [...prev, ...files]);
                        }}
                        className="hidden"
                        id="album-photos-upload"
                      />
                      <label 
                        htmlFor="album-photos-upload"
                        className="flex flex-col items-center justify-center w-full min-h-[110px] bg-black border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-orange-500/50 transition-all p-3"
                      >
                        {selectedAlbumFiles.length > 0 ? (
                          <div className="w-full text-center">
                            <p className="text-sm font-semibold text-orange-400 mb-2">
                              {selectedAlbumFiles.length} photo(s) selected
                            </p>
                            <div className="flex flex-wrap gap-1.5 justify-center max-h-24 overflow-y-auto p-1">
                              {selectedAlbumFiles.map((file, idx) => (
                                <div key={idx} className="relative group/thumb">
                                  <img 
                                    src={URL.createObjectURL(file)} 
                                    alt="preview" 
                                    className="w-10 h-10 object-cover rounded"
                                  />
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      setSelectedAlbumFiles(prev => prev.filter((_, i) => i !== idx));
                                    }}
                                    className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px]"
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedAlbumFiles([]);
                              }}
                              className="mt-2 text-[10px] text-red-500 hover:text-red-400 underline block mx-auto cursor-pointer"
                            >
                              Clear All
                            </button>
                          </div>
                        ) : (
                          <div className="text-center">
                            <Upload className="w-6 h-6 text-gray-500 mx-auto mb-1" />
                            <p className="text-xs text-gray-400">Click to select photos for inside album</p>
                            <p className="text-[10px] text-gray-600 mt-0.5">Select multiple images at once</p>
                          </div>
                        )}
                      </label>
                    </div>

                    <div className="mt-2">
                      <label className="block text-[11px] text-gray-500 mb-1">Or paste image URLs (one per line):</label>
                      <textarea
                        value={albumForm.photoUrlsText}
                        onChange={e => setAlbumForm({ ...albumForm, photoUrlsText: e.target.value })}
                        className="w-full bg-black border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                        rows={2}
                        placeholder="https://example.com/photo1.jpg&#10;https://example.com/photo2.jpg"
                      />
                    </div>
                  </div>

                  <button 
                    disabled={loading}
                    type="submit"
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-3 rounded-xl font-medium transition-colors relative overflow-hidden cursor-pointer"
                  >
                    {loading && uploadProgress !== null && (
                      <div 
                        className="absolute inset-0 bg-orange-600 transition-all duration-300" 
                        style={{ width: `${uploadProgress}%`, opacity: 0.5 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center justify-center gap-2">
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {optimizing 
                            ? 'Optimizing Photos...' 
                            : (uploadProgress !== null 
                                ? `Uploading ${uploadProgress}%` 
                                : 'Saving Album...')}
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          Create Album
                        </>
                      )}
                    </span>
                  </button>
                </form>
              )}

              {activeTab === 'featured' && (
                <div className="text-center py-12 bg-black/20 rounded-xl border border-white/5">
                  <Star className="w-12 h-12 text-orange-500 mx-auto mb-4 opacity-50" />
                  <h3 className="text-lg font-medium mb-2">Manage Featured Photos</h3>
                  <p className="text-sm text-gray-400">
                    To feature a photo, go to the <strong>Photos</strong> tab and click the star icon next to the photo you want to feature.
                  </p>
                </div>
              )}

              {activeTab === 'events' && (
                <form onSubmit={addEvent} className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Event Title</label>
                    <input 
                      required
                      type="text"
                      value={eventForm.title}
                      onChange={e => setEventForm({ ...eventForm, title: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="Couple Name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Event Date</label>
                    <input 
                      required
                      type="date"
                      value={eventForm.date}
                      onChange={e => setEventForm({ ...eventForm, date: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Event Type</label>
                    <input 
                      required
                      type="text"
                      value={eventForm.type}
                      onChange={e => setEventForm({ ...eventForm, type: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="Wedding / Holud / Reception"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Gallery PIN</label>
                    <input 
                      required
                      type="text"
                      value={eventForm.pin}
                      onChange={e => setEventForm({ ...eventForm, pin: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="4-digit PIN"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Google Drive Link</label>
                    <input 
                      required
                      type="url"
                      value={eventForm.galleryLink}
                      onChange={e => setEventForm({ ...eventForm, galleryLink: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="https://drive.google.com/..."
                    />
                  </div>
                  <button 
                    disabled={loading}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-3 rounded-xl font-medium transition-colors"
                  >
                    {loading ? 'Adding...' : 'Add Event'}
                  </button>
                </form>
              )}

              {activeTab === 'films' && (
                <form onSubmit={addFilm} className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Film Title</label>
                    <input 
                      required
                      type="text"
                      value={filmForm.title}
                      onChange={e => setFilmForm({ ...filmForm, title: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">YouTube ID</label>
                    <input 
                      required
                      type="text"
                      value={filmForm.youtubeId}
                      onChange={e => setFilmForm({ ...filmForm, youtubeId: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="e.g. f4dy1DYbCv4"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Thumbnail URL</label>
                    <input 
                      required
                      type="url"
                      value={filmForm.thumbnail}
                      onChange={e => setFilmForm({ ...filmForm, thumbnail: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox"
                      checked={filmForm.isFeatured}
                      onChange={e => setFilmForm({ ...filmForm, isFeatured: e.target.checked })}
                      className="w-5 h-5 accent-orange-500"
                    />
                    <label className="text-sm text-gray-400">Featured on Homepage</label>
                  </div>
                  <button 
                    disabled={loading}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-3 rounded-xl font-medium transition-colors"
                  >
                    {loading ? 'Adding...' : 'Add Film'}
                  </button>
                </form>
              )}

              {activeTab === 'hero' && (
                <form onSubmit={addHeroSlide} className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Upload Slide</label>
                    <div className="relative group">
                      <input 
                        type="file"
                        accept="image/*"
                        onChange={e => {
                          const file = e.target.files?.[0] || null;
                          setSelectedFiles(file ? [file] : []);
                        }}
                        className="hidden"
                        id="hero-upload"
                      />
                      <label 
                        htmlFor="hero-upload"
                        className="flex flex-col items-center justify-center w-full h-32 bg-black border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-orange-500/50 transition-all group-hover:bg-white/5"
                      >
                        {selectedFiles.length > 0 ? (
                          <div className="text-center p-2 h-full w-full flex flex-col items-center justify-center">
                            <img 
                              src={URL.createObjectURL(selectedFiles[0])} 
                              alt="Preview" 
                              className="h-20 w-auto object-cover rounded-lg mb-2"
                            />
                            <p className="text-xs text-white truncate max-w-[200px]">{selectedFiles[0].name}</p>
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedFiles([]);
                              }}
                              className="mt-1 text-[10px] text-red-500 hover:text-red-400 underline"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <div className="text-center">
                            <Upload className="w-8 h-8 text-gray-500 mx-auto mb-2" />
                            <p className="text-sm text-gray-400">Click to upload or drag & drop</p>
                          </div>
                        )}
                      </label>
                    </div>
                  </div>

                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-white/5"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-zinc-900 px-2 text-gray-500">Or use URL</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Slide URL</label>
                    <input 
                      type="url"
                      value={heroForm.url}
                      onChange={e => setHeroForm({ ...heroForm, url: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="https://..."
                      disabled={selectedFiles.length > 0}
                    />
                  </div>
                  <button 
                    disabled={loading}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-3 rounded-xl font-medium transition-colors relative overflow-hidden"
                  >
                    {loading && uploadProgress !== null && (
                      <div 
                        className="absolute inset-0 bg-orange-600 transition-all duration-300" 
                        style={{ width: `${uploadProgress}%`, opacity: 0.5 }}
                      />
                    )}
                    <span className="relative z-10">
                      {loading 
                        ? (optimizing 
                            ? 'Optimizing...' 
                            : (uploadProgress !== null 
                                ? `Uploading ${Math.round(uploadProgress)}%` 
                                : 'Processing...')) 
                        : 'Add Slide'}
                    </span>
                  </button>
                </form>
              )}

              {activeTab === 'about' && (
                <form onSubmit={addAboutPhoto} className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Upload About Photo</label>
                    <div className="relative group">
                      <input 
                        type="file"
                        accept="image/*"
                        onChange={e => {
                          const file = e.target.files?.[0] || null;
                          setSelectedFiles(file ? [file] : []);
                        }}
                        className="hidden"
                        id="about-upload"
                      />
                      <label 
                        htmlFor="about-upload"
                        className="flex flex-col items-center justify-center w-full h-32 bg-black border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-orange-500/50 transition-all group-hover:bg-white/5"
                      >
                        {selectedFiles.length > 0 ? (
                          <div className="text-center p-2 h-full w-full flex flex-col items-center justify-center">
                            <img 
                              src={URL.createObjectURL(selectedFiles[0])} 
                              alt="Preview" 
                              className="h-20 w-auto object-cover rounded-lg mb-2"
                            />
                            <p className="text-xs text-white truncate max-w-[200px]">{selectedFiles[0].name}</p>
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedFiles([]);
                              }}
                              className="mt-1 text-[10px] text-red-500 hover:text-red-400 underline"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <div className="text-center">
                            <Upload className="w-8 h-8 text-gray-500 mx-auto mb-2" />
                            <p className="text-sm text-gray-400">Click to upload or drag & drop</p>
                          </div>
                        )}
                      </label>
                    </div>
                  </div>

                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-white/5"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-zinc-900 px-2 text-gray-500">Or use URL</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Photo URL</label>
                    <input 
                      type="url"
                      value={aboutPhotoForm.url}
                      onChange={e => setAboutPhotoForm({ ...aboutPhotoForm, url: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="https://..."
                      disabled={selectedFiles.length > 0}
                    />
                  </div>
                  <button 
                    disabled={loading}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-3 rounded-xl font-medium transition-colors relative overflow-hidden"
                  >
                    {loading && uploadProgress !== null && (
                      <div 
                        className="absolute inset-0 bg-orange-600 transition-all duration-300" 
                        style={{ width: `${uploadProgress}%`, opacity: 0.5 }}
                      />
                    )}
                    <span className="relative z-10">
                      {loading 
                        ? (optimizing 
                            ? 'Optimizing...' 
                            : (uploadProgress !== null 
                                ? `Uploading ${Math.round(uploadProgress)}%` 
                                : 'Processing...')) 
                        : 'Add About Photo'}
                    </span>
                  </button>
                </form>
              )}

              {activeTab === 'team' && (
                <form onSubmit={addTeamMember} className="space-y-4">
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Member Photo</label>
                    <div className="relative group">
                      <input 
                        type="file"
                        accept="image/*"
                        onChange={e => {
                          const file = e.target.files?.[0] || null;
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = () => setCropImageSrc(reader.result as string);
                            reader.readAsDataURL(file);
                          }
                          // Reset input so the same file can be selected again if needed
                          e.target.value = '';
                        }}
                        className="hidden"
                        id="team-upload"
                      />
                      <label 
                        htmlFor="team-upload"
                        className="flex flex-col items-center justify-center w-full h-32 bg-black border-2 border-dashed border-white/10 rounded-xl cursor-pointer hover:border-orange-500/50 transition-all group-hover:bg-white/5"
                      >
                        {selectedFiles.length > 0 ? (
                          <div className="text-center p-2 h-full w-full flex flex-col items-center justify-center">
                            <img 
                              src={URL.createObjectURL(selectedFiles[0])} 
                              alt="Preview" 
                              className="h-20 w-auto object-cover rounded-lg mb-2"
                            />
                            <p className="text-xs text-white truncate max-w-[200px]">{selectedFiles[0].name}</p>
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setSelectedFiles([]);
                              }}
                              className="mt-1 text-[10px] text-red-500 hover:text-red-400 underline"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <div className="text-center">
                            <Upload className="w-8 h-8 text-gray-500 mx-auto mb-2" />
                            <p className="text-sm text-gray-400">Click to upload or drag & drop</p>
                          </div>
                        )}
                      </label>
                    </div>
                  </div>

                  <div className="relative py-2">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-white/5"></div>
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-zinc-900 px-2 text-gray-500">Or use URL</span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Photo URL</label>
                    <input 
                      type="url"
                      value={teamForm.photo}
                      onChange={e => setTeamForm({ ...teamForm, photo: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                      placeholder="https://..."
                      disabled={selectedFiles.length > 0}
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Name</label>
                    <input 
                      required
                      type="text"
                      value={teamForm.name}
                      onChange={e => setTeamForm({ ...teamForm, name: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Role</label>
                    <input 
                      required
                      type="text"
                      value={teamForm.role}
                      onChange={e => setTeamForm({ ...teamForm, role: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Facebook URL (Optional)</label>
                    <input 
                      type="url"
                      value={teamForm.facebook}
                      onChange={e => setTeamForm({ ...teamForm, facebook: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Instagram URL (Optional)</label>
                    <input 
                      type="url"
                      value={teamForm.instagram}
                      onChange={e => setTeamForm({ ...teamForm, instagram: e.target.value })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-2">Display Order</label>
                    <input 
                      type="number"
                      value={teamForm.order}
                      onChange={e => setTeamForm({ ...teamForm, order: parseInt(e.target.value) })}
                      className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <button 
                    disabled={loading}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-3 rounded-xl font-medium transition-colors relative overflow-hidden"
                  >
                    {loading && uploadProgress !== null && (
                      <div 
                        className="absolute inset-0 bg-orange-600 transition-all duration-300" 
                        style={{ width: `${uploadProgress}%`, opacity: 0.5 }}
                      />
                    )}
                    <span className="relative z-10">
                      {loading 
                        ? (optimizing 
                            ? 'Optimizing...' 
                            : 'Adding...') 
                        : 'Add Team Member'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* List Column */}
          <div className="lg:col-span-2">
            <div className="space-y-6">
              {activeTab === 'photos' && photos.map(photo => (
                <div key={photo.id} className="bg-zinc-900/30 p-4 rounded-2xl border border-white/5 flex items-center gap-6">
                  <img src={photo.url} alt="" className="w-24 h-24 object-cover rounded-xl" />
                  <div className="flex-grow">
                    <span className="inline-block px-3 py-1 bg-orange-500/10 text-orange-500 text-xs rounded-full mb-2">
                      {photo.category}
                    </span>
                    <p className="text-sm text-gray-400 truncate max-w-md">{photo.url}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => toggleFeatured(photo)}
                      className={`p-3 transition-colors ${photo.isFeatured ? 'text-orange-500' : 'text-gray-500 hover:text-orange-500'}`}
                      title={photo.isFeatured ? "Remove from Featured" : "Add to Featured"}
                    >
                      <Star className="w-5 h-5" fill={photo.isFeatured ? "currentColor" : "none"} />
                    </button>
                    <button 
                      onClick={() => deleteItem('photos', photo.id)}
                      className="p-3 text-gray-500 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))}

              {activeTab === 'albums' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-white/10">
                    <h3 className="text-lg font-bold text-white">All Albums ({albums.length})</h3>
                    <p className="text-xs text-gray-400">Click &apos;Manage Photos&apos; to view or add photos inside any album</p>
                  </div>

                  {albums.length === 0 ? (
                    <div className="py-16 text-center text-gray-500">
                      <p className="text-base text-gray-400">No albums yet</p>
                      <p className="text-xs text-gray-600 mt-1">Use the form on the left to create your first album</p>
                    </div>
                  ) : (
                    albums.map(album => (
                      <div 
                        key={album.id} 
                        className="bg-zinc-900/40 p-4 rounded-2xl border border-white/5 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-white/15 transition-all"
                      >
                        <img 
                          src={album.coverUrl} 
                          alt={album.title} 
                          className="w-full sm:w-32 h-24 object-cover rounded-xl border border-white/10" 
                        />
                        <div className="flex-grow">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="px-2.5 py-0.5 bg-orange-500/10 text-orange-400 text-xs rounded-full font-medium">
                              {album.photos?.length || 0} Photos
                            </span>
                            {album.subtitle && (
                              <span className="text-xs text-gray-400">
                                • {album.subtitle}
                              </span>
                            )}
                          </div>
                          <h4 className="text-base font-bold text-white uppercase tracking-wider">
                            {album.title}
                          </h4>
                        </div>
                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <button
                            onClick={() => setManagingAlbum(album)}
                            className="flex items-center gap-1.5 px-4 py-2 bg-zinc-800 hover:bg-orange-500 text-white rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-md hover:shadow-orange-500/20"
                          >
                            <ImageIcon className="w-4 h-4" />
                            Manage Photos ({album.photos?.length || 0})
                          </button>
                          <button 
                            onClick={() => deleteItem('albums', album.id)}
                            className="p-2.5 text-gray-500 hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all cursor-pointer"
                            title="Delete Album"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === 'featured' && photos.filter(p => p.isFeatured).map(photo => (
                <div key={photo.id} className="bg-zinc-900/30 p-4 rounded-2xl border border-white/5 flex items-center gap-6">
                  <img src={photo.url} alt="" className="w-24 h-24 object-cover rounded-xl" />
                  <div className="flex-grow">
                    <span className="inline-block px-3 py-1 bg-orange-500/10 text-orange-500 text-xs rounded-full mb-2">
                      {photo.category}
                    </span>
                    <p className="text-sm text-gray-400 truncate max-w-md">{photo.url}</p>
                  </div>
                  <button 
                    onClick={() => toggleFeatured(photo)}
                    className="p-3 text-orange-500 hover:text-gray-500 transition-colors"
                    title="Remove from Featured"
                  >
                    <Star className="w-5 h-5" fill="currentColor" />
                  </button>
                </div>
              ))}

              {activeTab === 'events' && events.map(event => (
                <div key={event.id} className="bg-zinc-900/30 p-6 rounded-2xl border border-white/5 flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold mb-1">{event.title}</h3>
                    <div className="flex flex-wrap gap-4 text-sm text-gray-400">
                      <span>{event.date}</span>
                      <span>•</span>
                      <span>{event.type}</span>
                      <span>•</span>
                      <span className="text-orange-500 font-mono">PIN: {event.pin}</span>
                      {event.galleryLink && (
                        <>
                          <span>•</span>
                          <span className="text-blue-400 truncate max-w-xs">{event.galleryLink}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <button 
                    onClick={() => deleteItem('events', event.id)}
                    className="p-3 text-gray-500 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}

              {activeTab === 'films' && films.map(film => (
                <div key={film.id} className="bg-zinc-900/30 p-4 rounded-2xl border border-white/5 flex items-center gap-6">
                  <img src={film.thumbnail} alt="" className="w-32 h-20 object-cover rounded-xl" />
                  <div className="flex-grow">
                    <h3 className="font-bold">{film.title}</h3>
                    <p className="text-sm text-gray-400">{film.youtubeId}</p>
                  </div>
                  <button 
                    onClick={() => deleteItem('films', film.id)}
                    className="p-3 text-gray-500 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}

              {activeTab === 'hero' && heroSlides.map(slide => (
                <div key={slide.id} className="bg-zinc-900/30 p-4 rounded-2xl border border-white/5 flex items-center gap-6">
                  <img src={slide.url} alt="" className="w-32 h-20 object-cover rounded-xl" />
                  <div className="flex-grow">
                    <p className="text-sm text-gray-400 truncate max-w-md">{slide.url}</p>
                  </div>
                  <button 
                    onClick={() => deleteItem('hero_slides', slide.id)}
                    className="p-3 text-gray-500 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}

              {activeTab === 'about' && aboutPhotos.map(photo => (
                <div key={photo.id} className="bg-zinc-900/30 p-4 rounded-2xl border border-white/5 flex items-center gap-6">
                  <img src={photo.url} alt="" className="w-32 h-20 object-cover rounded-xl" />
                  <div className="flex-grow">
                    <p className="text-sm text-gray-400 truncate max-w-md">{photo.url}</p>
                  </div>
                  <button 
                    onClick={() => deleteItem('about_photos', photo.id)}
                    className="p-3 text-gray-500 hover:text-red-500 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}

              {activeTab === 'team' && teamMembers.map(member => (
                <div key={member.id} className="bg-zinc-900/30 p-4 rounded-2xl border border-white/5 flex items-center gap-6">
                  <img src={member.photo} alt="" className="w-24 h-24 object-cover rounded-xl" />
                  <div className="flex-grow">
                    <h3 className="text-lg font-bold flex items-center gap-2">
                      {member.name}
                      {member.isDemo && (
                        <span className="text-[10px] bg-white/10 text-gray-400 px-1.5 py-0.5 rounded uppercase tracking-wider">Demo</span>
                      )}
                    </h3>
                    <p className="text-orange-500 text-sm mb-1">{member.role}</p>
                    <div className="flex gap-2 text-xs text-gray-500">
                      <span>Order: {member.order}</span>
                      {member.facebook && <span>• FB</span>}
                      {member.instagram && <span>• IG</span>}
                    </div>
                  </div>
                  <button 
                    onClick={() => {
                      if (member.isDemo) {
                        setError('Demo members cannot be deleted. They will automatically disappear when you add your first real team member.');
                        setTimeout(() => setError(null), 5000);
                      } else {
                        deleteItem('team', member.id as string);
                      }
                    }}
                    className="p-3 transition-colors text-gray-500 hover:text-red-500"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}

              {(activeTab === 'photos' && photos.length === 0) ||
               (activeTab === 'featured' && photos.filter(p => p.isFeatured).length === 0) ||
               (activeTab === 'events' && events.length === 0) ||
               (activeTab === 'films' && films.length === 0) ||
               (activeTab === 'hero' && heroSlides.length === 0) ||
               (activeTab === 'about' && aboutPhotos.length === 0) ||
               (activeTab === 'team' && teamMembers.length === 0) ? (
                <div className="text-center py-24 bg-zinc-900/20 rounded-3xl border border-dashed border-white/10">
                  <p className="text-gray-500">No {activeTab} found. Add your first one!</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      {/* Manage Album Photos Modal */}
      <AnimatePresence>
        {managingAlbum && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-zinc-900 border border-white/15 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-white/10 flex items-center justify-between bg-zinc-900/90">
                <div>
                  <span className="text-xs font-bold text-orange-500 uppercase tracking-widest">
                    {managingAlbum.subtitle || "Wedding Album"}
                  </span>
                  <h3 className="text-xl font-bold text-white uppercase tracking-wider mt-0.5">
                    {managingAlbum.title}
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {managingAlbum.photos?.length || 0} photos currently in this album
                  </p>
                </div>
                <button 
                  onClick={() => {
                    setManagingAlbum(null);
                    setAddMoreFiles([]);
                    setAddMoreUrlsText('');
                  }}
                  className="p-2 text-gray-400 hover:text-white rounded-full bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 overflow-y-auto space-y-6 flex-1">
                {/* Add More Photos Section */}
                <div className="bg-black/60 p-5 rounded-xl border border-white/10">
                  <h4 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-orange-500" />
                    Add More Photos to this Album
                  </h4>
                  <form onSubmit={handleAddPhotosToExistingAlbum} className="space-y-3">
                    <div>
                      <input 
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={e => {
                          const files = Array.from(e.target.files || []);
                          setAddMoreFiles(prev => [...prev, ...files]);
                        }}
                        className="hidden"
                        id="add-more-photos-upload"
                      />
                      <label 
                        htmlFor="add-more-photos-upload"
                        className="flex flex-col items-center justify-center w-full min-h-[90px] bg-zinc-900/80 border border-dashed border-white/20 rounded-xl cursor-pointer hover:border-orange-500/50 transition-all p-3"
                      >
                        {addMoreFiles.length > 0 ? (
                          <div className="text-center">
                            <p className="text-xs font-bold text-orange-400">
                              {addMoreFiles.length} new photo(s) selected
                            </p>
                            <p className="text-[10px] text-gray-400 mt-1">Click to select more or upload below</p>
                          </div>
                        ) : (
                          <div className="text-center">
                            <Upload className="w-5 h-5 text-gray-400 mx-auto mb-1" />
                            <p className="text-xs text-gray-300">Click to upload photos from device</p>
                            <p className="text-[10px] text-gray-500 mt-0.5">You can select multiple photos at once</p>
                          </div>
                        )}
                      </label>
                    </div>

                    <div>
                      <textarea
                        value={addMoreUrlsText}
                        onChange={e => setAddMoreUrlsText(e.target.value)}
                        className="w-full bg-zinc-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                        rows={2}
                        placeholder="Or paste photo URLs (one per line)"
                      />
                    </div>

                    {(addMoreFiles.length > 0 || addMoreUrlsText.trim()) && (
                      <button
                        disabled={loading}
                        type="submit"
                        className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white py-2.5 rounded-xl text-xs font-bold transition-all relative overflow-hidden cursor-pointer"
                      >
                        {loading && uploadProgress !== null && (
                          <div 
                            className="absolute inset-0 bg-orange-600 transition-all duration-300" 
                            style={{ width: `${uploadProgress}%`, opacity: 0.5 }}
                          />
                        )}
                        <span className="relative z-10 flex items-center justify-center gap-2">
                          {loading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              Uploading {uploadProgress !== null ? `${uploadProgress}%` : '...'}
                            </>
                          ) : (
                            `Upload & Add ${addMoreFiles.length || 'new'} Photos`
                          )}
                        </span>
                      </button>
                    )}
                  </form>
                </div>

                {/* Existing Photos Grid */}
                <div>
                  <h4 className="text-sm font-bold text-white mb-3">
                    Current Album Photos ({managingAlbum.photos?.length || 0})
                  </h4>
                  {(!managingAlbum.photos || managingAlbum.photos.length === 0) ? (
                    <p className="text-xs text-gray-500 py-6 text-center">No photos in this album yet.</p>
                  ) : (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3 max-h-[380px] overflow-y-auto p-1">
                      {managingAlbum.photos.map((url, idx) => (
                        <div 
                          key={idx}
                          className="group relative aspect-square bg-black rounded-lg overflow-hidden border border-white/10 shadow"
                        >
                          <img 
                            src={url} 
                            alt={`photo ${idx + 1}`}
                            className="w-full h-full object-cover" 
                          />
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <button
                              onClick={() => handleDeletePhotoFromAlbum(idx)}
                              className="p-2 bg-red-600 hover:bg-red-700 text-white rounded-full transition-colors cursor-pointer shadow-lg"
                              title="Remove photo from album"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <span className="absolute bottom-1 left-1 bg-black/70 text-[9px] text-gray-300 px-1.5 py-0.5 rounded">
                            #{idx + 1}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-white/10 bg-zinc-900/90 flex justify-end">
                <button
                  onClick={() => {
                    setManagingAlbum(null);
                    setAddMoreFiles([]);
                    setAddMoreUrlsText('');
                  }}
                  className="px-5 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-white/10 rounded-2xl p-8 max-w-sm w-full shadow-2xl">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
              <Trash2 className="w-8 h-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold mb-4 text-white text-center">Confirm Deletion</h3>
            <p className="text-gray-400 mb-8 text-center text-sm leading-relaxed">
              Are you sure you want to delete this {itemToDelete.col.replace(/_/g, ' ')}? This action is permanent and cannot be undone.
            </p>
            <div className="flex gap-3">
              <button 
                onClick={() => setItemToDelete(null)}
                className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl transition-colors font-medium border border-white/5"
              >
                Cancel
              </button>
              <button 
                onClick={confirmDelete}
                className="flex-1 px-4 py-3 bg-red-500 hover:bg-red-600 text-white rounded-xl transition-colors font-bold shadow-lg shadow-red-500/20"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Cropper Modal */}
      {cropImageSrc && (
        <ImageCropperModal
          imageSrc={cropImageSrc}
          aspectRatio={1} // 1:1 aspect ratio for team photos
          onCropComplete={handleCropComplete}
          onCancel={() => setCropImageSrc(null)}
        />
      )}
    </div>
  );
}
