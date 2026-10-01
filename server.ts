import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase backend client
const supabaseUrl = 'https://tkcpodlvujlukcdicwbq.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRrY3BvZGx2dWpsdWtjZGljd2JxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4NzQ1MzEsImV4cCI6MjA4NjQ1MDUzMX0.JfTjkfuzuAgj_Az0JfcLzu1enkseFRU8A2b0te9R3wA';
const supabaseBackend = createClient(supabaseUrl, supabaseKey);

// Dynamic imports for native modules to prevent startup hang
let faceapi: any;
let Canvas: any;
let Image: any;
let ImageData: any;
let loadImage: any;

async function initNativeModules() {
  console.log('Action: Initializing native modules (canvas, face-api)...');
  try {
    // We removed tfjs-node for better compatibility, falls back to standard tfjs if needed by face-api
    
    const faceapiMod = await import('@vladmandic/face-api');
    faceapi = faceapiMod;
    
    const canvasMod = await import('canvas');
    Canvas = canvasMod.Canvas;
    Image = canvasMod.Image;
    ImageData = canvasMod.ImageData;
    loadImage = canvasMod.loadImage;

    // Monkey patch for face-api.js in Node
    faceapi.env.monkeyPatch({ Canvas: Canvas as any, Image: Image as any, ImageData: ImageData as any });
    console.log('Status: Native modules initialized successfully.');
    return true;
  } catch (err) {
    console.error('ERROR: Failed to initialize native modules:', err);
    return false;
  }
}

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Prevent Safari / iOS PWA from caching API responses and HTML pages
app.use((req, res, next) => {
  if (req.path.startsWith('/api/') || req.path === '/' || req.path.endsWith('.html')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
  next();
});

// Backend API Routes for Supabase Auth Proxy (bypasses ISP/adblocker/iframe blocks)
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'ইমেইল এবং পাসওয়ার্ড দুইটিই প্রয়োজন।' });
  }
  
  try {
    const cleanEmail = String(email).trim();
    const cleanPassword = String(password);
    
    console.log(`Backend proxy: Attempting login for ${cleanEmail}`);
    const { data, error } = await supabaseBackend.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPassword
    });
    
    if (error) {
      console.warn(`Backend proxy: Login failed for ${cleanEmail}: ${error.message}`);
      return res.status(error.status || 400).json({ error: error.message });
    }
    
    console.log(`Backend proxy: Login successful for ${cleanEmail}`);
    return res.json(data);
  } catch (err: any) {
    console.error(`Backend proxy: Unexpected login error:`, err);
    return res.status(500).json({ error: err.message || 'সার্ভার লগইন ত্রুটি' });
  }
});

app.post('/api/auth/signup', async (req, res) => {
  const { email, password, options } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'ইমেইল এবং পাসওয়ার্ড দুইটিই প্রয়োজন।' });
  }
  
  try {
    const cleanEmail = String(email).trim();
    const cleanPassword = String(password);
    
    console.log(`Backend proxy: Attempting signup for ${cleanEmail}`);
    const { data, error } = await supabaseBackend.auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
      options
    });
    
    if (error) {
      console.warn(`Backend proxy: Signup failed for ${cleanEmail}: ${error.message}`);
      return res.status(error.status || 400).json({ error: error.message });
    }
    
    console.log(`Backend proxy: Signup successful for ${cleanEmail}`);
    return res.json(data);
  } catch (err: any) {
    console.error(`Backend proxy: Unexpected signup error:`, err);
    return res.status(500).json({ error: err.message || 'সার্ভার সাইনআপ ত্রুটি' });
  }
});

// ==========================================
// Automas Voice Broadcast Integration
// ==========================================
// Helper to safely clean and normalize Bangladesh mobile numbers
function cleanBdMobileNumber(rawPhone: string | undefined | null): string {
  if (!rawPhone) return '';
  // Convert Bengali digits (০-৯) to English (0-9)
  const bnToEnMap: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9'
  };
  const str = String(rawPhone).replace(/[০-৯]/g, (d) => bnToEnMap[d] || d);
  let clean = str.replace(/\D/g, '');

  if (clean.startsWith('0088')) clean = clean.slice(4);
  else if (clean.startsWith('088')) clean = clean.slice(3);
  else if (clean.startsWith('88')) clean = clean.slice(2);

  // If 10 digits starting with 1 (e.g. 17xxxxxxxx), prepend 0
  if (clean.length === 10 && clean.startsWith('1')) {
    clean = '0' + clean;
  }

  // If more than 11 digits starting with 01, take the 11 digits
  if (clean.length > 11 && clean.startsWith('01')) {
    clean = clean.slice(0, 11);
  }

  return clean;
}

let cachedAutomasCookie: string | null = null;
let lastAutomasLoginTime = 0;

async function triggerAutomasConfirmationCall(rawPhone: string) {
  if (!rawPhone) {
    throw new Error('ফোন নম্বর দেওয়া হয়নি।');
  }

  const clean = cleanBdMobileNumber(rawPhone);

  if (!/^01\d{9}$/.test(clean)) {
    throw new Error(`সঠিক ১১ ডিজিটের মোবাইল নম্বর নয়: "${rawPhone}" (সঠিক ফরম্যাট: 017xxxxxxxx)`);
  }

  // Helper to login to Automas
  const performLogin = async (): Promise<string> => {
    console.log(`[Automas Voice] Logging into Automas portal...`);
    const loginUrl = 'https://voice.automas.com.bd/admin/login';
    const loginParams = new URLSearchParams();
    loginParams.append('username', 'Shadman');
    loginParams.append('password', 'Shadman');
    loginParams.append('remember', '1');

    const loginRes = await fetch(loginUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      body: loginParams.toString(),
      redirect: 'manual'
    });

    const rawCookies = (loginRes.headers as any).getSetCookie 
      ? (loginRes.headers as any).getSetCookie() 
      : [loginRes.headers.get('set-cookie') || ''];
    const cookieHeader = rawCookies.map((c: string) => c ? c.split(';')[0] : '').filter(Boolean).join('; ');

    if (!cookieHeader) {
      throw new Error('Automas পোর্টালে লগইন ব্যর্থ হয়েছে (সেশন পাওয়া যায়নি)।');
    }

    cachedAutomasCookie = cookieHeader;
    lastAutomasLoginTime = Date.now();
    return cookieHeader;
  };

  // Step 1: Use cached session cookie if younger than 25 minutes, else login
  let cookieHeader = (Date.now() - lastAutomasLoginTime < 25 * 60 * 1000 && cachedAutomasCookie)
    ? cachedAutomasCookie
    : await performLogin();

  // Step 2: Trigger Quick Play voice call
  const triggerPlay = async (cookie: string) => {
    const playUrl = 'https://voice.automas.com.bd/admin/voice_blast/play/create';
    const playParams = new URLSearchParams();
    playParams.append('action', 'Add');
    playParams.append('call_to', clean);
    playParams.append('caller_id', '09617458541');
    playParams.append('trunk', '52');
    playParams.append('sound', '145'); // Booking Confirmaton voice
    playParams.append('sms_reply', '0');
    playParams.append('sms_text', '');

    return fetch(playUrl, {
      method: 'POST',
      headers: {
        'Cookie': cookie,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Referer': 'https://voice.automas.com.bd/admin/voice_blast/play',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      body: playParams.toString(),
      redirect: 'manual'
    });
  };

  let playRes = await triggerPlay(cookieHeader);

  // If session expired (redirected to login or 401/403), re-login once and retry
  if (playRes.status === 302 || playRes.status === 401 || playRes.status === 403) {
    console.log('[Automas Voice] Session appears expired, re-authenticating...');
    cookieHeader = await performLogin();
    playRes = await triggerPlay(cookieHeader);
  }

  console.log(`[Automas Voice] Confirmation call sent to ${clean}, HTTP Status: ${playRes.status}`);

  return {
    success: true,
    phoneNumber: clean,
    message: `ক্লায়েন্টের নম্বরে (${clean}) বুকিং কনফার্মেশন ভয়েস কল সফলভাবে পাঠানো হয়েছে!`
  };
}

app.post('/api/voice/send-confirmation-call', async (req, res) => {
  try {
    const { phoneNumber, clientName, bookingId } = req.body;
    console.log(`[API /api/voice/send-confirmation-call] Request for ${clientName || 'Client'} (${phoneNumber}), booking: ${bookingId}`);

    if (!phoneNumber) {
      return res.status(400).json({ success: false, error: 'ফোন নম্বর প্রয়োজন।' });
    }

    const result = await triggerAutomasConfirmationCall(phoneNumber);
    return res.json(result);
  } catch (err: any) {
    console.error('[API /api/voice/send-confirmation-call] Error:', err);
    return res.status(500).json({ success: false, error: err.message || 'ভয়েস কল পাঠাতে ত্রুটি হয়েছে।' });
  }
});

const upload = multer({ storage: multer.memoryStorage() });

let modelsLoaded = false;
const MODELS_DIR = path.join(process.cwd(), 'models');

const modelFiles = [
  'ssd_mobilenetv1_model-weights_manifest.json',
  'ssd_mobilenetv1_model.bin',
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model.bin',
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model.bin'
];

async function downloadModels() {
  if (!fs.existsSync(MODELS_DIR)) {
    fs.mkdirSync(MODELS_DIR, { recursive: true });
  }

  const baseUrl = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
  
  for (const file of modelFiles) {
    const filePath = path.join(MODELS_DIR, file);
    if (!fs.existsSync(filePath)) {
      console.log(`Downloading model: ${file}...`);
      const res = await fetch(baseUrl + file);
      if (!res.ok) throw new Error(`Failed to fetch ${file}`);
      const buffer = await res.arrayBuffer();
      fs.writeFileSync(filePath, Buffer.from(buffer));
    }
  }
}

async function loadModels() {
  if (modelsLoaded) return;
  if (!faceapi) {
    const success = await initNativeModules();
    if (!success) {
      console.error('Action: Skipping face model loading because base modules are missing.');
      return;
    }
  }
  try {
    await downloadModels();
    console.log('Loading Face API Models from disk...');
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromDisk(MODELS_DIR),
      faceapi.nets.faceLandmark68Net.loadFromDisk(MODELS_DIR),
      faceapi.nets.faceRecognitionNet.loadFromDisk(MODELS_DIR)
    ]);
    modelsLoaded = true;
    console.log('Face API Models loaded successfully.');
  } catch (error) {
    console.error('Error loading models:', error);
  }
}

// Heavy modules initialization deferred to app.listen

// Store active scans in memory with a longer timeout for mobile users
const activeScans = new Map<string, Float32Array>();

app.post('/api/init-scan', upload.single('selfie'), async (req, res) => {
  try {
    if (!faceapi) {
      const success = await initNativeModules();
      if (!success) return res.status(503).json({ error: 'Face recognition engine not available' });
    }
    if (!modelsLoaded) await loadModels();

    const selfieFile = req.file;
    if (!selfieFile) return res.status(400).json({ error: 'No selfie provided' });

    // Process Selfie with high accuracy
    const selfieImg = await loadImage(selfieFile.buffer);
    const selfieDetection = await faceapi.detectSingleFace(selfieImg as any, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4 }))
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!selfieDetection) {
      return res.status(400).json({ error: 'No face detected in selfie. Please try a clear photo.' });
    }

    const selfieId = crypto.randomUUID();
    activeScans.set(selfieId, selfieDetection.descriptor);

    // Auto-cleanup after 30 minutes for mobile sessions
    setTimeout(() => activeScans.delete(selfieId), 30 * 60 * 1000);

    res.json({ selfieId });
  } catch (error) {
    console.error('Init scan error:', error);
    res.status(500).json({ error: 'Server error during analysis' });
  }
});

app.post('/api/scan-batch', async (req, res) => {
  try {
    const { selfieId, files } = req.body;
    const descriptor = activeScans.get(selfieId);

    if (!descriptor) {
      return res.status(400).json({ error: 'Invalid or expired scan session' });
    }

    // 0.55 is the optimal distance threshold for SsdMobilenetv1
    const faceMatcher = new faceapi.FaceMatcher(descriptor, 0.55);
    const matchedIds: string[] = [];
    const errors: any[] = [];
    let processedCount = 0;

    if (!files || files.length === 0) {
      return res.json({ matchedIds, processedCount: 0, errors: ['No files received'] });
    }

    // Process sequentially to avoid Out Of Memory (OOM) crashes
    for (const file of files) {
      try {
        const response = await fetch(file.url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
            'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8'
          }
        });
        
        if (!response.ok) {
          errors.push({ id: file.id, error: `Fetch failed: ${response.status} ${response.statusText}` });
          continue;
        }
        
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const img = await loadImage(buffer);

        // Lower confidence to 0.3 to catch faces in different lighting/angles in the gallery
        const detections = await faceapi.detectAllFaces(img as any, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
          .withFaceLandmarks()
          .withFaceDescriptors();

        processedCount++;

        for (const d of detections) {
          const bestMatch = faceMatcher.findBestMatch(d.descriptor);
          if (bestMatch.label !== 'unknown') {
            matchedIds.push(file.id);
            break; // Found the person in this image
          }
        }
      } catch (err: any) {
        errors.push({ id: file.id, error: err.message });
        console.error(`Error processing image ${file.id}:`, err);
      }
    }

    res.json({ matchedIds, processedCount, errors });
  } catch (error) {
    console.error('Batch scan error:', error);
    res.status(500).json({ error: 'Internal server error during batch scanning' });
  }
});

// Automas SMS Gateway Configuration
const AUTOMAS_API_KEY = process.env.AUTOMAS_SMS_API_KEY || 'cffadff3d38e92cb6c11c023abf3267a';
const AUTOMAS_SENDER_ID = process.env.AUTOMAS_SMS_SENDER_ID || '8809617642754';
const ADMIN_PHONE = process.env.ADMIN_PHONE || '01779491166';
const AUTOMAS_API_URL = process.env.AUTOMAS_SMS_API_URL || 'https://api.automas.com.bd/smsapiv4';

// In-Memory and Disk-backed Store for Message Logs
interface InMemoryMessageLog {
  id: string;
  recipient_phone: string;
  recipient_name?: string | null;
  recipient_role: string;
  booking_id?: string | null;
  assignment_id?: string | null;
  message_type: string;
  channel: string;
  scheduled_date: string;
  message_content: string;
  status: 'sent' | 'failed' | 'pending';
  response_data?: any;
  created_at: string;
}

const memoryMessageLogs: InMemoryMessageLog[] = [];
const LOGS_FILE = path.join(process.cwd(), 'data', 'message_logs.json');
const CONFIG_FILE = path.join(process.cwd(), 'data', 'automas_config.json');

// Automas Cost Rate Configuration (Default ৳০.৩৫ per SMS part)
let automasSmsRate = 0.35;
try {
  if (fs.existsSync(CONFIG_FILE)) {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed.ratePerSms && !isNaN(Number(parsed.ratePerSms))) {
      automasSmsRate = Number(parsed.ratePerSms);
    }
  }
} catch (e) {
  console.warn('[CONFIG] Could not load automas_config.json:', e);
}

function persistAutomasConfig() {
  try {
    const dir = path.dirname(CONFIG_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CONFIG_FILE, JSON.stringify({ ratePerSms: automasSmsRate, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
  } catch (e) {
    console.warn('[CONFIG] Could not persist automas config:', e);
  }
}

// Calculate telecom SMS parts (Unicode <= 70 chars = 1 SMS; English <= 160 chars = 1 SMS)
function calculateSmsParts(text: string | null | undefined): number {
  if (!text || text.trim().length === 0) return 1;
  const isUnicode = /[^\u0000-\u007F]/.test(text);
  const len = text.length;
  if (isUnicode) {
    if (len <= 70) return 1;
    return Math.ceil(len / 67);
  } else {
    if (len <= 160) return 1;
    return Math.ceil(len / 153);
  }
}

// Load stored logs from disk on startup
try {
  if (fs.existsSync(LOGS_FILE)) {
    const rawLogs = fs.readFileSync(LOGS_FILE, 'utf8');
    const parsedLogs = JSON.parse(rawLogs);
    if (Array.isArray(parsedLogs)) {
      memoryMessageLogs.push(...parsedLogs);
    }
  }
} catch (e) {
  console.warn('[LOG-CACHE] Could not load stored logs from disk:', e);
}

function persistLogsToDisk() {
  try {
    const dir = path.dirname(LOGS_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOGS_FILE, JSON.stringify(memoryMessageLogs.slice(0, 500), null, 2), 'utf8');
  } catch (e) {
    console.warn('[LOG-CACHE] Could not persist logs to disk:', e);
  }
}

// Extract official Automas Gateway Transaction ID from response data
function extractAutomasTransactionId(log: any): string | null {
  try {
    const resp = log?.response_data;
    if (!resp) return null;
    const parsed = typeof resp === 'string' ? JSON.parse(resp) : resp;
    const items = Array.isArray(parsed) 
      ? parsed 
      : (Array.isArray(parsed?.response) ? parsed.response : (parsed?.id ? [parsed] : []));
    if (items && items[0] && items[0].id) {
      return String(items[0].id);
    }
  } catch {}
  return null;
}

async function recordMessageLog(entry: Omit<InMemoryMessageLog, 'id' | 'created_at'>) {
  let dbInsertedItem: any = null;
  // Attempt to write to Supabase if message_logs table exists
  try {
    const { data, error } = await supabaseBackend.from('message_logs').insert([entry]).select('*').single();
    if (!error && data) {
      dbInsertedItem = data;
    }
  } catch (err: any) {
    // Expected if table does not exist
  }

  const logItem: InMemoryMessageLog = dbInsertedItem || {
    ...entry,
    id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    created_at: new Date().toISOString()
  };

  // Only store in memory cache if not already in memory with identical Automas ID
  const automasId = extractAutomasTransactionId(logItem);
  const alreadyInMemory = memoryMessageLogs.some(l => {
    if (String(l.id) === String(logItem.id)) return true;
    const exId = extractAutomasTransactionId(l);
    return Boolean(automasId && exId && automasId === exId);
  });

  if (!alreadyInMemory) {
    memoryMessageLogs.unshift(logItem);
    if (memoryMessageLogs.length > 500) {
      memoryMessageLogs.pop();
    }
    persistLogsToDisk();
  }

  return logItem;
}

// Normalize Bangladeshi phone number for Automas (8801XXXXXXXXX)
function formatBdPhoneNumber(phone: string | undefined | null): string {
  if (!phone) return '';
  // Convert any Bengali numerals (০-৯) to English digits
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  let cleaned = String(phone).replace(/[০-৯]/g, d => String(bnDigits.indexOf(d)));
  cleaned = cleaned.replace(/[^\d]/g, '').trim();

  // If starts with 8801 and length is 13 (Standard Bangladeshi international format)
  if (cleaned.startsWith('8801') && cleaned.length === 13) {
    return cleaned;
  }
  // If starts with 01 and length is 11: prefix 88
  if (cleaned.startsWith('01') && cleaned.length === 11) {
    return '88' + cleaned;
  }
  // If starts with 1 and length is 10 (omitted leading 0): prefix 880
  if (cleaned.startsWith('1') && cleaned.length === 10) {
    return '880' + cleaned;
  }
  return cleaned;
}

// Status code meanings for Automas SMS Gateway
const AUTOMAS_STATUS_MAP: Record<number, string> = {
  0: 'Success',
  101: 'Invalid Message Length',
  102: 'Sender Not Valid',
  103: 'Authentication Failed',
  104: 'Invalid User',
  105: 'Invalid MSISDN (ভুল বা অকার্যকর ফোন নম্বর)',
  106: 'Incorrect API Key (ভুল এপিআই কি)',
  107: 'User Account Suspended',
  108: 'IP Address Not Allowed',
  109: 'API Access Not Allowed',
  110: 'Insufficient Balance (পর্যাপ্ত ব্যালেন্স নেই)'
};

// Standard Default Message Templates for Automation (<=160 chars)
let activeTemplates: Record<string, string> = {
  client_10_days: 'প্রিয় {clientName}, আপনার {eventTitle} ইভেন্টের ১০ দিন বাকি ({eventDate})। কোনো জিজ্ঞাসা বা পরিবর্তন থাকলে কল/WhatsApp করুন: 01779491166। - চিত্রবর্ণ',
  client_1_day: 'প্রিয় {clientName}, কাল {eventDate} আপনার {eventTitle} ইভেন্ট। লোকেশন: {eventLocation}। বকেয়া: ৳{dueAmount}। নির্ধারিত সময়ে টিম উপস্থিত থাকবে। - চিত্রবর্ণ',
  client_anniversary: 'শুভ বিবাহবার্ষিকী {clientName}! চিত্রবর্ণ পরিবারের পক্ষ থেকে আপনাদের জানাই আন্তরিক ভালোবাসা ও অফুরন্ত শুভেচ্ছা। দাম্পত্য জীবন সুখের হোক। - চিত্রবর্ণ',
  client_1_month: 'প্রিয় {clientName}, দেখতে দেখতে আপনাদের শুভ বিবাহের ১ মাস পূর্ণ হলো! চিত্রবর্ণ পরিবারের পক্ষ থেকে জানাই আন্তরিক শুভেচ্ছা ও শুভকামনা। - চিত্রবর্ণ',
  client_6_months: 'প্রিয় {clientName}, দেখতে দেখতে আপনাদের শুভ বিবাহের ৬ মাস পূর্ণ হলো! চিত্রবর্ণ পরিবারের পক্ষ থেকে জানাই অফুরন্ত ভালোবাসা ও শুভকামনা। - চিত্রবর্ণ',
  worker_1_day: 'ডিউটি অ্যালার্ট: {workerName}, কাল {eventDate} আপনার ইভেন্ট ডিউটি। এখনই চিত্রবর্ণ অফিসে কল/WhatsApp দিয়ে জেনে নিন কালকে আপনার কখন শিডিউল: 01779491166। - চিত্রবর্ণ',
  admin_daily_summary: 'চিত্রবর্ণ আপডেট ({todayDate}): কালকের ইভেন্ট {tomorrowEventsCount}টি, ১০ দিন বাকি {tenDaysEventsCount}টি, অ্যানিভার্সারি {anniversaryCount}টি, ক্রু {crewDutyCount}টি, ১/৬ মাস পূর্তি {milestoneCount}টি।'
};

function renderTemplate(template: string, vars: Record<string, string | number>, maxLen: number = 160): string {
  let result = template || '';
  for (const [key, value] of Object.entries(vars)) {
    const placeholder = key.startsWith('{') ? key : `{${key}}`;
    result = result.split(placeholder).join(String(value ?? ''));
  }
  result = result.trim();
  if (maxLen > 0 && result.length > maxLen) {
    result = result.substring(0, maxLen - 1).trim() + '…';
  }
  return result;
}

// Low-level function to send SMS via Automas API (Guaranteed <= 160 chars)
async function sendAutomasSms(recipientPhone: string, messageText: string) {
  const formattedPhone = formatBdPhoneNumber(recipientPhone);
  if (!formattedPhone || formattedPhone.length !== 13 || !formattedPhone.startsWith('8801')) {
    throw new Error(`অবৈধ মোবাইল নম্বর: "${recipientPhone}"। অনুগ্রহ করে ১১ ডিজিটের সঠিক নম্বর দিন (যেমন: 01779491166)`);
  }

  // Admin SMS is strictly blocked per user requirement: "admin ke jate kono sms na pathai"
  const adminFormattedPhone = formatBdPhoneNumber(ADMIN_PHONE);
  if (adminFormattedPhone && formattedPhone === adminFormattedPhone) {
    console.log(`[SMS-GATEWAY] Skipped sending to admin phone ${formattedPhone} per user requirement.`);
    return { success: true, skipped: true, message: 'Admin SMS disabled' };
  }

  // Strictly enforce 160-character limit
  let finalMsg = (messageText || '').trim();
  if (finalMsg.length > 160) {
    finalMsg = finalMsg.substring(0, 159).trim() + '…';
  }

  const isUnicode = /[^\u0000-\u007F]/.test(finalMsg);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    let resData: any;
    const rawUrl = AUTOMAS_API_URL.trim();

    // Check if the configured URL contains placeholders (e.g. from Automas documentation template)
    const hasPlaceholders = /\(APIKEY\)|\{apikey\}|\(msisdn\)|\(CONTACT NUMBER\)|\(Message Content\)|\(smstext\)/i.test(rawUrl);

    if (hasPlaceholders) {
      let builtUrl = rawUrl;
      builtUrl = builtUrl.replace(/\(APIKEY\)|\{apikey\}|\{api_key\}/gi, AUTOMAS_API_KEY);
      builtUrl = builtUrl.replace(/\(Approved Sender ID\)|\(sender\)|\{sender\}|\{senderid\}/gi, AUTOMAS_SENDER_ID);
      builtUrl = builtUrl.replace(/\(CONTACT NUMBER\)|\(msisdn\)|\{msisdn\}|\{contacts\}/gi, formattedPhone);
      builtUrl = builtUrl.replace(/\(Message Content\)|\(smstext\)|\{smstext\}|\{msg\}/gi, encodeURIComponent(finalMsg));
      if (isUnicode && !builtUrl.includes('type=')) {
        builtUrl += '&type=unicode';
      }

      console.log(`[SMS-GATEWAY] Sending via Automas parameterized URL to ${formattedPhone} (${finalMsg.length} chars)`);
      const response = await fetch(builtUrl, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });

      resData = await response.json().catch(async () => {
        const text = await response.text();
        return { raw: text };
      });

      if (!response.ok) {
        throw new Error(`Automas HTTP ${response.status}: ${JSON.stringify(resData)}`);
      }
    } else if (rawUrl.includes('smsapiv3')) {
      // Automas v3 GET endpoint
      let v3Url = `https://api.automas.com.bd/smsapiv3?apikey=${encodeURIComponent(AUTOMAS_API_KEY)}&sender=${encodeURIComponent(AUTOMAS_SENDER_ID)}&msisdn=${encodeURIComponent(formattedPhone)}&smstext=${encodeURIComponent(finalMsg)}`;
      if (isUnicode) {
        v3Url += '&type=unicode';
      }

      console.log(`[SMS-GATEWAY] Sending via Automas v3 GET to ${formattedPhone} (${finalMsg.length} chars)`);
      const response = await fetch(v3Url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        signal: controller.signal
      });

      resData = await response.json().catch(async () => {
        const text = await response.text();
        return { raw: text };
      });

      if (!response.ok) {
        throw new Error(`Automas HTTP ${response.status}: ${JSON.stringify(resData)}`);
      }
    } else {
      // Automas v4 JSON endpoint
      const payload = {
        api_key: AUTOMAS_API_KEY,
        senderid: AUTOMAS_SENDER_ID,
        type: isUnicode ? 'unicode' : 'text',
        scheduledDateTime: '',
        msg: finalMsg,
        contacts: formattedPhone
      };

      console.log(`[SMS-GATEWAY] Sending via Automas v4 JSON to ${formattedPhone} (${finalMsg.length} chars)`);
      const response = await fetch(rawUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      resData = await response.json().catch(async () => {
        const text = await response.text();
        return { raw: text };
      });

      if (!response.ok) {
        throw new Error(`Automas HTTP ${response.status}: ${JSON.stringify(resData)}`);
      }
    }

    console.log('[SMS-GATEWAY-RES]', JSON.stringify(resData));

    // Thoroughly inspect Automas response for errors
    const items = Array.isArray(resData)
      ? resData
      : (Array.isArray(resData?.response) ? resData.response : (resData?.status !== undefined ? [resData] : []));

    if (!items || items.length === 0) {
      if (resData?.error || resData?.message) {
        throw new Error(`Automas SMS Error: ${resData.error || resData.message}`);
      }
      throw new Error(`Automas Gateway Response Error: ${JSON.stringify(resData)}`);
    }

    for (const item of items) {
      if (!item) continue;
      const statusCode = Number(item.status);
      if (statusCode !== 0) {
        const errorDesc = AUTOMAS_STATUS_MAP[statusCode] || `Error Code ${statusCode}`;
        throw new Error(`Automas SMS Gateway Error: ${errorDesc} (Code ${statusCode})`);
      }
    }

    return resData;
  } finally {
    clearTimeout(timeout);
  }
}

// API Route: Send Single SMS (Used by UI manual triggers or custom SMS)
app.post('/api/sms/send', async (req, res) => {
  try {
    const targetPhone = req.body.phone || req.body.recipientPhone;
    const { message, bookingId, assignmentId, recipientName, recipientRole, messageType, channel } = req.body;
    if (!targetPhone || !message) {
      return res.status(400).json({ error: 'Phone number and message are required' });
    }

    const formattedPhone = formatBdPhoneNumber(targetPhone);
    const todayStr = new Date().toISOString().split('T')[0];

    // Admin SMS disabled per user instruction: "admin ke jate kono sms na pathai"
    const adminFormattedPhone = formatBdPhoneNumber(ADMIN_PHONE);
    if (recipientRole === 'admin' || messageType === 'admin_daily_summary' || (adminFormattedPhone && formattedPhone === adminFormattedPhone)) {
      console.log(`[SMS-SKIP] Admin SMS skipped per user preference (${formattedPhone}, role: ${recipientRole})`);
      return res.json({ success: true, skipped: true, message: 'অ্যাডমিনকে SMS পাঠানো বন্ধ রাখা হয়েছে।' });
    }

    let sendResult: any;
    let status: 'sent' | 'failed' = 'sent';
    let errorMessage: string | null = null;

    try {
      sendResult = await sendAutomasSms(formattedPhone, message);
      console.log(`[SMS-SUCCESS] SMS sent successfully to ${formattedPhone}`);
    } catch (err: any) {
      status = 'failed';
      errorMessage = err?.message || 'SMS send failure';
      console.error(`[SMS-ERROR] Failed to send SMS to ${formattedPhone}:`, errorMessage);
    }

    // Always log with memory cache fallback
    try {
      await recordMessageLog({
        recipient_phone: formattedPhone,
        recipient_name: recipientName || null,
        recipient_role: recipientRole || 'client',
        booking_id: bookingId ? String(bookingId) : null,
        assignment_id: assignmentId ? String(assignmentId) : null,
        message_type: messageType || 'custom_sms',
        channel: channel || 'sms',
        scheduled_date: todayStr,
        message_content: message,
        status: status,
        response_data: sendResult || { error: errorMessage }
      });
    } catch (dbErr) {
      console.warn('[DB-LOG-WARN] Failed to write message log:', dbErr);
    }

    if (status === 'failed') {
      return res.status(500).json({ success: false, error: errorMessage });
    }

    return res.json({ success: true, data: sendResult, phone: formattedPhone });
  } catch (error: any) {
    console.error('API /api/sms/send uncaught error:', error);
    return res.status(500).json({ success: false, error: error.message || 'Internal server error' });
  }
});

// API Route: Send Confirmation SMS and/or Voice Call to Client upon Booking Confirmation
app.post('/api/booking/send-confirmation', async (req, res) => {
  try {
    const { bookingId, phoneNumber, clientName, eventDate, sendSms = false, sendCall = true } = req.body;
    const rawTarget = phoneNumber;
    if (!rawTarget) {
      return res.status(400).json({ success: false, error: 'ফোন নম্বর প্রদান করা হয়নি।' });
    }

    const cleanPhone = cleanBdMobileNumber(rawTarget);
    if (!/^01\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ success: false, error: `সঠিক ১১ ডিজিটের মোবাইল নম্বর নয়: "${rawTarget}" (যেমন: 017xxxxxxxx)` });
    }

    console.log(`[API /api/booking/send-confirmation] Triggered for ${clientName || 'Client'} (${cleanPhone}), sendSms=${sendSms}, sendCall=${sendCall}`);

    const todayStr = new Date().toISOString().split('T')[0];
    const displayName = clientName || 'সম্মানিত ক্লায়েন্ট';
    let smsSent = false;
    let callSent = false;
    let smsError: string | null = null;
    let callError: string | null = null;

    // 1. Send SMS if enabled
    if (sendSms) {
      try {
        const dateNote = eventDate ? ` ইভেন্ট: ${eventDate}।` : '';
        const smsMsg = `প্রিয় ${displayName}, চিত্রবর্ণে আপনার বুকিং সফলভাবে কনফার্ম হয়েছে।${dateNote} যেকোনো তথ্যে যোগাযোগ: 01779491166। ধন্যবাদ - চিত্রবর্ণ`;
        const smsRes = await sendAutomasSms(cleanPhone, smsMsg);
        smsSent = true;
        await recordMessageLog({
          recipient_phone: cleanPhone,
          recipient_name: displayName,
          recipient_role: 'client',
          booking_id: bookingId ? String(bookingId) : undefined,
          message_type: 'booking_confirmation',
          channel: 'sms',
          scheduled_date: todayStr,
          message_content: smsMsg,
          status: 'sent',
          response_data: smsRes
        });
      } catch (err: any) {
        smsError = err?.message || 'SMS পাঠাতে ত্রুটি হয়েছে';
        console.error(`[Confirmation SMS Error] ${cleanPhone}:`, smsError);
      }
    }

    // 2. Send Voice Call if enabled
    if (sendCall) {
      try {
        await triggerAutomasConfirmationCall(cleanPhone);
        callSent = true;
      } catch (err: any) {
        callError = err?.message || 'ভয়েস কল পাঠাতে ত্রুটি হয়েছে';
        console.error(`[Confirmation Call Error] ${cleanPhone}:`, callError);
      }
    }

    let message = '';
    if (smsSent && callSent) {
      message = `ক্লায়েন্টকে (${cleanPhone}) সফলভাবে কনফার্মেশন SMS এবং ভয়েস কল পাঠানো হয়েছে!`;
    } else if (smsSent && !callSent) {
      message = `ক্লায়েন্টকে (${cleanPhone}) কনফার্মেশন SMS পাঠানো হয়েছে! (ভয়েস কল: ${callError || 'ব্যর্থ'})`;
    } else if (!smsSent && callSent) {
      message = `ক্লায়েন্টকে (${cleanPhone}) কনফার্মেশন ভয়েস কল পাঠানো হয়েছে! (SMS: ${smsError || 'ব্যর্থ'})`;
    } else {
      message = `কনফার্মেশন পাঠানো যায়নি: ${smsError || callError || 'ব্যর্থ হয়েছে'}`;
    }

    return res.json({
      success: smsSent || callSent,
      phoneNumber: cleanPhone,
      smsSent,
      callSent,
      message,
      smsError,
      callError
    });
  } catch (globalErr: any) {
    console.error('API /api/booking/send-confirmation error:', globalErr);
    return res.status(500).json({ success: false, error: globalErr.message || 'সার্ভার ত্রুটি' });
  }
});

// API Route: Send Bulk / Broadcast SMS to multiple clients
app.post('/api/sms/broadcast', async (req, res) => {
  try {
    const { recipients, message, messageType = 'broadcast_all_clients' } = req.body;
    if (!Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({ success: false, error: 'কোনো প্রাপক নির্বাচন করা হয়নি' });
    }
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, error: 'মেসেজের বিবরণ প্রয়োজন' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    let sentCount = 0;
    let failedCount = 0;
    const results: Array<{ phone: string; name?: string; status: 'sent' | 'failed'; error?: string }> = [];

    console.log(`[SMS-BROADCAST] Starting broadcast to ${recipients.length} recipients...`);

    for (const r of recipients) {
      const rawPhone = r.phone || r.recipientPhone;
      const clientName = r.name || r.recipientName || 'সম্মানিত ক্লায়েন্ট';
      const bookingId = r.bookingId ? String(r.bookingId) : null;

      if (!rawPhone) {
        failedCount++;
        results.push({ phone: '', name: clientName, status: 'failed', error: 'নম্বর পাওয়া যায়নি' });
        continue;
      }

      const formattedPhone = formatBdPhoneNumber(rawPhone);
      // Personalize message for this recipient
      let personalizedMsg = message
        .split('{clientName}').join(clientName)
        .split('{chitrobornoPhone}').join('01779491166')
        .split('{chitrobornoWhatsApp}').join('01779491166')
        .split('{eventTitle}').join(r.eventTitle || '')
        .trim();

      // Ensure <= 160 characters
      if (personalizedMsg.length > 160) {
        personalizedMsg = personalizedMsg.substring(0, 159).trim() + '…';
      }

      let sendResult: any = null;
      let status: 'sent' | 'failed' = 'sent';
      let errorMsg: string | null = null;

      try {
        sendResult = await sendAutomasSms(formattedPhone, personalizedMsg);
        sentCount++;
        console.log(`[BROADCAST-SUCCESS] Sent to ${clientName} (${formattedPhone})`);
      } catch (err: any) {
        status = 'failed';
        errorMsg = err?.message || 'ডেলিভারি ব্যর্থ হয়েছে';
        failedCount++;
        console.error(`[BROADCAST-FAIL] Failed to send to ${clientName} (${formattedPhone}):`, errorMsg);
      }

      // Record message log
      try {
        await recordMessageLog({
          recipient_phone: formattedPhone || rawPhone,
          recipient_name: clientName,
          recipient_role: 'client',
          booking_id: bookingId,
          assignment_id: null,
          message_type: messageType,
          channel: 'sms',
          scheduled_date: todayStr,
          message_content: personalizedMsg,
          status,
          response_data: sendResult || { error: errorMsg }
        });
      } catch (dbErr) {
        console.warn('[DB-LOG-WARN] Failed to write broadcast log:', dbErr);
      }

      results.push({
        phone: formattedPhone || rawPhone,
        name: clientName,
        status,
        error: errorMsg || undefined
      });

      // Throttling 120ms to avoid gateway rate-limiting
      if (recipients.length > 1) {
        await new Promise(resolve => setTimeout(resolve, 120));
      }
    }

    console.log(`[SMS-BROADCAST-FINISH] Broadcast finished. Total: ${recipients.length}, Sent: ${sentCount}, Failed: ${failedCount}`);

    return res.json({
      success: true,
      total: recipients.length,
      sentCount,
      failedCount,
      results
    });
  } catch (error: any) {
    console.error('[SMS-BROADCAST-ERROR]', error);
    return res.status(500).json({ success: false, error: error.message || 'ব্রডকাস্ট সম্পন্ন হতে সমস্যা হয়েছে' });
  }
});

// API Routes: Get and Update Message Templates
app.get('/api/automation/templates', async (req, res) => {
  try {
    // Try fetching custom templates from Supabase if available
    try {
      const { data, error } = await supabaseBackend
        .from('message_templates')
        .select('*');
      if (!error && Array.isArray(data) && data.length > 0) {
        data.forEach((t: any) => {
          if (t.id && t.template_text) {
            activeTemplates[t.id] = t.template_text;
          }
        });
      }
    } catch (dbErr) {
      console.warn('[TEMPLATES-FETCH-FALLBACK] Using in-memory templates:', dbErr);
    }
    return res.json({ success: true, templates: activeTemplates });
  } catch (e: any) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

app.post('/api/automation/templates', async (req, res) => {
  try {
    const { templates, templateId, templateText } = req.body;
    if (templates && typeof templates === 'object') {
      Object.assign(activeTemplates, templates);
    } else if (templateId && templateText) {
      activeTemplates[templateId] = templateText;
    } else {
      return res.status(400).json({ error: 'Valid templates or templateId and templateText are required' });
    }

    // Try persisting to Supabase if table exists
    try {
      if (templateId && templateText) {
        await supabaseBackend
          .from('message_templates')
          .upsert({
            id: templateId,
            template_text: templateText,
            updated_at: new Date().toISOString()
          });
      } else if (templates) {
        for (const [key, text] of Object.entries(templates)) {
          await supabaseBackend
            .from('message_templates')
            .upsert({
              id: key,
              template_text: text,
              updated_at: new Date().toISOString()
            });
        }
      }
    } catch (dbErr) {
      console.warn('[TEMPLATES-SAVE-FALLBACK] Saved to in-memory template store:', dbErr);
    }

    return res.json({ success: true, templates: activeTemplates });
  } catch (e: any) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

// Helper for automated daily background processing
async function runDailyAutomationJob() {
  const todayStr = new Date().toISOString().split('T')[0];
  console.log(`[CRON] >>> Running Chitroborno Daily Automation for ${todayStr} <<<`);

  try {
    // 1. Fetch bookings
    const { data: bookingsData, error: bError } = await supabaseBackend
      .from('bookings')
      .select('*');
    if (bError) {
      console.error('[CRON-ERROR] Failed to load bookings:', bError);
      return { success: false, error: bError.message };
    }

    // 2. Fetch assignments
    const { data: assignsData } = await supabaseBackend
      .from('assignments')
      .select('*');

    // 3. Fetch worker profiles
    const { data: profilesData } = await supabaseBackend
      .from('profiles')
      .select('*');

    const usersMap = new Map((profilesData || []).map((p: any) => [String(p.id), p]));

    let sentCount = 0;
    let skippedCount = 0;
    let failedCount = 0;

    let tomorrowEventsCount = 0;
    let tenDaysEventsCount = 0;
    let anniversaryCount = 0;
    let oneMonthCount = 0;
    let sixMonthCount = 0;
    let crewDutyCount = 0;

    // Helper to calculate days diff
    const getDaysDiff = (targetStr: string) => {
      const base = new Date();
      base.setHours(0, 0, 0, 0);
      const target = new Date(targetStr);
      target.setHours(0, 0, 0, 0);
      return Math.round((target.getTime() - base.getTime()) / (1000 * 60 * 60 * 24));
    };

    const isAnniversary = (eventStr: string) => {
      const e = new Date(eventStr);
      const now = new Date();
      return e.getFullYear() < now.getFullYear() && e.getMonth() === now.getMonth() && e.getDate() === now.getDate();
    };

    const isMonthsAfter = (eventStr: string, targetMonths: number) => {
      if (!eventStr) return false;
      const e = new Date(eventStr);
      if (isNaN(e.getTime())) return false;
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      if (e.getTime() >= now.getTime()) return false;
      const yearDiff = now.getFullYear() - e.getFullYear();
      const monthDiff = (yearDiff * 12) + (now.getMonth() - e.getMonth());
      if (monthDiff !== targetMonths) return false;
      const eDay = e.getDate();
      const nowDay = now.getDate();
      if (eDay === nowDay) return true;
      const daysInCurrentMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      if (eDay > daysInCurrentMonth && nowDay === daysInCurrentMonth) return true;
      return false;
    };

    // Helper: Check if already sent today
    const wasAlreadySent = async (phone: string, msgType: string, bId?: string, aId?: string) => {
      // 1. Check in-memory logs first
      const memHit = memoryMessageLogs.find(l => 
        l.recipient_phone === phone &&
        l.message_type === msgType &&
        l.scheduled_date === todayStr &&
        l.status === 'sent' &&
        (!bId || String(l.booking_id) === String(bId)) &&
        (!aId || String(l.assignment_id) === String(aId))
      );
      if (memHit) return true;

      // 2. Check Supabase table
      try {
        let q = supabaseBackend
          .from('message_logs')
          .select('id')
          .eq('recipient_phone', phone)
          .eq('message_type', msgType)
          .eq('scheduled_date', todayStr)
          .eq('status', 'sent');

        if (bId) q = q.eq('booking_id', String(bId));
        if (aId) q = q.eq('assignment_id', String(aId));

        const { data } = await q.limit(1);
        return Boolean(data && data.length > 0);
      } catch {
        return false;
      }
    };

    // Process Client Bookings
    for (const b of (bookingsData || [])) {
      const clientPhone = formatBdPhoneNumber(b.client_phone);
      const clientName = b.client_name || b.bride_name || b.groom_name || 'Client';
      const dueAmount = b.due_amount || Math.max(0, (b.total_price || 0) - (b.advance_payment || 0) - (Number(b.paid_amount) || 0));

      const rawEventDates = [
        { date: b.wedding_date, title: `${b.package_name || 'Wedding'} (Wedding)` },
        { date: b.booking_date, title: `${b.package_name || 'Event'} Coverage` },
        { date: b.holud_date, title: `${b.package_name || 'Event'} (Gaye Holud)` },
        { date: b.reception_date, title: `${b.package_name || 'Event'} (Reception)` },
        { date: b.other_event_date, title: `${b.package_name || 'Special'} Event` },
      ].filter(d => Boolean(d.date));

      const seenEventDates = new Set<string>();
      const eventDates: { date: string; title: string }[] = [];
      for (const d of rawEventDates) {
        if (d.date && !seenEventDates.has(d.date)) {
          seenEventDates.add(d.date);
          eventDates.push(d as { date: string; title: string });
        }
      }

      for (const ed of eventDates) {
        if (!ed.date) continue;
        const days = getDaysDiff(ed.date);

        // 10 Days Reminder
        if (days === 10) {
          tenDaysEventsCount++;
          if (clientPhone) {
            const already = await wasAlreadySent(clientPhone, 'client_10_days', b.id);
            if (already) {
              skippedCount++;
            } else {
              const text = renderTemplate(activeTemplates.client_10_days, {
                clientName,
                eventTitle: ed.title,
                eventDate: ed.date
              });
              try {
                const res = await sendAutomasSms(clientPhone, text);
                await recordMessageLog({
                  recipient_phone: clientPhone,
                  recipient_name: clientName,
                  recipient_role: 'client',
                  booking_id: String(b.id),
                  message_type: 'client_10_days',
                  channel: 'sms',
                  scheduled_date: todayStr,
                  message_content: text,
                  status: 'sent',
                  response_data: res
                });
                sentCount++;
              } catch (e: any) {
                failedCount++;
                console.error(`[CRON-SMS-FAIL] 10-day reminder to ${clientPhone}:`, e.message);
              }
            }
          }
        }

        // 1 Day Reminder (Tomorrow)
        if (days === 1) {
          tomorrowEventsCount++;
          if (clientPhone) {
            const already = await wasAlreadySent(clientPhone, 'client_1_day', b.id);
            if (already) {
              skippedCount++;
            } else {
              const text = renderTemplate(activeTemplates.client_1_day, {
                clientName,
                eventTitle: ed.title,
                eventDate: ed.date,
                eventLocation: b.event_location || 'Dhaka',
                dueAmount: Number(dueAmount).toLocaleString()
              });
              try {
                const res = await sendAutomasSms(clientPhone, text);
                await recordMessageLog({
                  recipient_phone: clientPhone,
                  recipient_name: clientName,
                  recipient_role: 'client',
                  booking_id: String(b.id),
                  message_type: 'client_1_day',
                  channel: 'sms',
                  scheduled_date: todayStr,
                  message_content: text,
                  status: 'sent',
                  response_data: res
                });
                sentCount++;
              } catch (e: any) {
                failedCount++;
                console.error(`[CRON-SMS-FAIL] 1-day reminder to ${clientPhone}:`, e.message);
              }
            }
          }
        }

        // Anniversary Wish
        if (isAnniversary(ed.date)) {
          anniversaryCount++;
          if (clientPhone) {
            const already = await wasAlreadySent(clientPhone, 'client_anniversary', b.id);
            if (already) {
              skippedCount++;
            } else {
              const text = renderTemplate(activeTemplates.client_anniversary, {
                clientName
              });
              try {
                const res = await sendAutomasSms(clientPhone, text);
                await recordMessageLog({
                  recipient_phone: clientPhone,
                  recipient_name: clientName,
                  recipient_role: 'client',
                  booking_id: String(b.id),
                  message_type: 'client_anniversary',
                  channel: 'sms',
                  scheduled_date: todayStr,
                  message_content: text,
                  status: 'sent',
                  response_data: res
                });
                sentCount++;
              } catch (e: any) {
                failedCount++;
                console.error(`[CRON-SMS-FAIL] Anniversary wish to ${clientPhone}:`, e.message);
              }
            }
          }
        }
      }

      // Milestone Wishes (1-Month & 6-Months): Strictly for Wedding date, and only for events held from July 2026 onwards (>= '2026-07-01')
      const weddingDate = b.wedding_date || (b.event_type === 'wedding' ? b.booking_date : null);
      if (weddingDate && weddingDate >= '2026-07-01' && clientPhone) {
        // 1-Month Milestone Wish
        if (isMonthsAfter(weddingDate, 1)) {
          oneMonthCount++;
          const already = await wasAlreadySent(clientPhone, 'client_1_month', b.id);
          if (already) {
            skippedCount++;
          } else {
            const text = renderTemplate(activeTemplates.client_1_month, {
              clientName,
              eventTitle: 'শুভ বিবাহ'
            });
            try {
              const res = await sendAutomasSms(clientPhone, text);
              await recordMessageLog({
                recipient_phone: clientPhone,
                recipient_name: clientName,
                recipient_role: 'client',
                booking_id: String(b.id),
                message_type: 'client_1_month',
                channel: 'sms',
                scheduled_date: todayStr,
                message_content: text,
                status: 'sent',
                response_data: res
              });
              sentCount++;
            } catch (e: any) {
              failedCount++;
              console.error(`[CRON-SMS-FAIL] 1-month wish to ${clientPhone}:`, e.message);
            }
          }
        }

        // 6-Month Milestone Wish
        if (isMonthsAfter(weddingDate, 6)) {
          sixMonthCount++;
          const already = await wasAlreadySent(clientPhone, 'client_6_months', b.id);
          if (already) {
            skippedCount++;
          } else {
            const text = renderTemplate(activeTemplates.client_6_months, {
              clientName,
              eventTitle: 'শুভ বিবাহ'
            });
            try {
              const res = await sendAutomasSms(clientPhone, text);
              await recordMessageLog({
                recipient_phone: clientPhone,
                recipient_name: clientName,
                recipient_role: 'client',
                booking_id: String(b.id),
                message_type: 'client_6_months',
                channel: 'sms',
                scheduled_date: todayStr,
                message_content: text,
                status: 'sent',
                response_data: res
              });
              sentCount++;
            } catch (e: any) {
              failedCount++;
              console.error(`[CRON-SMS-FAIL] 6-month wish to ${clientPhone}:`, e.message);
            }
          }
        }
      }
    }

    // Process Crew Duty Assignments
    for (const a of (assignsData || [])) {
      const scheduleDates = (Array.isArray(a.event_schedule) && a.event_schedule.length > 0)
        ? a.event_schedule.map((s: any) => s.date)
        : [a.event_date];

      const workerProfile = usersMap.get(String(a.worker_id));
      const workerPhone = workerProfile ? formatBdPhoneNumber(workerProfile.phone) : null;
      const workerName = workerProfile?.name || 'Photographer/Cinematographer';

      for (const sDate of scheduleDates) {
        if (!sDate) continue;
        const days = getDaysDiff(sDate);
        if (days === 1) {
          crewDutyCount++;
          if (workerPhone) {
            const already = await wasAlreadySent(workerPhone, 'worker_1_day', undefined, a.id);
            if (already) {
              skippedCount++;
            } else {
              const text = renderTemplate(activeTemplates.worker_1_day, {
                workerName,
                eventDate: sDate,
                eventTitle: a.event_title || 'Coverage',
                eventLocation: a.event_location || 'লোকেশন'
              });
              try {
                const res = await sendAutomasSms(workerPhone, text);
                await recordMessageLog({
                  recipient_phone: workerPhone,
                  recipient_name: workerName,
                  recipient_role: 'worker',
                  assignment_id: String(a.id),
                  booking_id: a.booking_id ? String(a.booking_id) : null,
                  message_type: 'worker_1_day',
                  channel: 'sms',
                  scheduled_date: todayStr,
                  message_content: text,
                  status: 'sent',
                  response_data: res
                });
                sentCount++;
              } catch (e: any) {
                failedCount++;
                console.error(`[CRON-SMS-FAIL] Worker duty alert to ${workerPhone}:`, e.message);
              }
            }
          }
        }
      }
    }

    // Admin Daily Summary SMS is disabled as per instruction: "admin ke jate kono sms na pathai"
    const milestoneTotal = oneMonthCount + sixMonthCount;
    const totalUpdatesToday = tomorrowEventsCount + tenDaysEventsCount + anniversaryCount + crewDutyCount + milestoneTotal;
    const adminSummarySent = false;
    console.log(`[CRON-ADMIN] Admin SMS sending is disabled per user preference. Skipping admin summary SMS.`);

    if (totalUpdatesToday === 0) {
      console.log(`[Automation] Check completed: 0 scheduled for today (${todayStr}).`);
    } else {
      console.log(`[Automation] Check completed: ${sentCount} sent, ${skippedCount} already delivered.`);
      if (failedCount > 0) {
        console.warn(`[Automation] Notice: ${failedCount} messages had delivery issues.`);
      }
    }
    return {
      success: true,
      sentCount,
      skippedCount,
      failedCount,
      totalUpdatesToday,
      adminSummarySent,
      stats: {
        tomorrowEventsCount,
        tenDaysEventsCount,
        anniversaryCount,
        crewDutyCount
      }
    };
  } catch (globalErr: any) {
    console.error('[CRON-FATAL] Automation job crashed:', globalErr);
    return { success: false, error: globalErr.message };
  }
}

// API Route: Trigger Daily Automation Now (from Admin UI button or cron webhook)
app.post('/api/automation/run-daily', async (req, res) => {
  try {
    console.log('[API] Manual daily automation triggered from Admin UI');
    const result = await runDailyAutomationJob();
    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

// API Route: Automation Status & Today Summary
app.get('/api/automation/status', async (req, res) => {
  try {
    const todayStr = new Date().toISOString().split('T')[0];
    let dbLogs: any[] = [];
    let dbError: string | null = null;

    try {
      const { data, error } = await supabaseBackend
        .from('message_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) {
        dbError = error.message;
      } else if (data) {
        dbLogs = data;
      }
    } catch (e: any) {
      dbError = e.message;
    }

    // Strictly deduplicate logs across Supabase DB records and in-memory cache
    const seenAutomasIds = new Set<string>();
    const seenFingerprints = new Set<string>();
    const uniqueLogs: any[] = [];

    // Prioritize Supabase DB records first, then in-memory logs
    const allCandidates = [...dbLogs, ...memoryMessageLogs];

    for (const log of allCandidates) {
      const automasId = extractAutomasTransactionId(log);
      if (automasId) {
        if (seenAutomasIds.has(automasId)) {
          continue; // Skip duplicate record with identical Automas Gateway Transaction ID
        }
        seenAutomasIds.add(automasId);
      }

      // Secondary fingerprint: phone + text snippet + scheduled_date + 15-second window
      const phone = log.recipient_phone || '';
      const text = (log.message_content || '').substring(0, 35);
      const datePart = (log.scheduled_date || log.created_at || '').substring(0, 10);
      const timeMs = log.created_at ? new Date(log.created_at).getTime() : 0;
      const timeBucket = Math.floor(timeMs / 15000);
      const fingerprint = `${phone}|${text}|${datePart}|${timeBucket}`;

      if (seenFingerprints.has(fingerprint)) {
        continue;
      }
      seenFingerprints.add(fingerprint);

      uniqueLogs.push(log);
    }

    const combinedLogs = uniqueLogs.sort((a, b) => {
      const timeA = new Date(a.created_at || a.scheduled_date || 0).getTime();
      const timeB = new Date(b.created_at || b.scheduled_date || 0).getTime();
      return timeB - timeA;
    });

    // Compute detailed Automas SMS stats
    const smsLogs = combinedLogs.filter(l => (l.channel || 'sms') === 'sms');
    const sentSmsLogs = smsLogs.filter(l => l.status === 'sent');
    const failedSmsLogs = smsLogs.filter(l => l.status === 'failed');

    const isTodayLog = (l: any) => {
      if (l.scheduled_date === todayStr) return true;
      if (l.created_at && String(l.created_at).startsWith(todayStr)) return true;
      return false;
    };

    const todaySentLogs = sentSmsLogs.filter(isTodayLog);
    const todayFailedLogs = failedSmsLogs.filter(isTodayLog);

    // Compute telecom SMS parts and total costs in BDT
    let totalSmsParts = 0;
    let todaySmsParts = 0;
    for (const log of sentSmsLogs) {
      const parts = calculateSmsParts(log.message_content || '');
      totalSmsParts += parts;
      if (isTodayLog(log)) {
        todaySmsParts += parts;
      }
    }

    const totalSpent = Number((totalSmsParts * automasSmsRate).toFixed(2));
    const todaySpent = Number((todaySmsParts * automasSmsRate).toFixed(2));

    // Grouping by message type for breakdown
    const byType: Record<string, number> = {};
    sentSmsLogs.forEach(l => {
      const type = l.message_type || 'other';
      byType[type] = (byType[type] || 0) + 1;
    });

    const automasStats = {
      ratePerSms: automasSmsRate,
      currency: 'BDT',
      currencySymbol: '৳',
      totalSent: sentSmsLogs.length,
      todaySent: todaySentLogs.length,
      totalSmsParts,
      todaySmsParts,
      totalSpent,
      todaySpent,
      todayFailed: todayFailedLogs.length,
      totalFailed: failedSmsLogs.length,
      lastSent: sentSmsLogs.length > 0 ? sentSmsLogs[0] : null,
      byType,
      gateway: {
        name: 'Automas SMS Gateway',
        status: 'active',
        senderId: AUTOMAS_SENDER_ID,
        rateFormatted: `৳${automasSmsRate.toFixed(2)}/SMS`
      }
    };

    return res.json({
      today: todayStr,
      logsCount: combinedLogs.length,
      logs: combinedLogs,
      automasStats,
      dbStatus: dbError ? 'using_memory_cache' : 'connected',
      error: null
    });
  } catch (e: any) {
    return res.status(500).json({ error: e.message });
  }
});

// API Route: Update Automas SMS Cost Rate
app.post('/api/automation/rate', (req, res) => {
  try {
    const { ratePerSms } = req.body;
    const numRate = parseFloat(ratePerSms);
    if (isNaN(numRate) || numRate <= 0) {
      return res.status(400).json({ success: false, error: 'অনুগ্রহ করে সঠিক রেট প্রদান করুন (যেমন: 0.35)' });
    }
    automasSmsRate = Number(numRate.toFixed(2));
    persistAutomasConfig();
    return res.json({
      success: true,
      ratePerSms: automasSmsRate,
      message: `Automas প্রতি SMS খরচ ৳${automasSmsRate.toFixed(2)} সফলভাবে সেট করা হয়েছে`
    });
  } catch (e: any) {
    return res.status(500).json({ success: false, error: e.message });
  }
});

// API Route: Clear all message logs
app.delete('/api/automation/logs', async (req, res) => {
  try {
    memoryMessageLogs.length = 0;
    persistLogsToDisk();
    if (supabaseBackend) {
      await supabaseBackend.from('message_logs').delete().neq('id', 0);
    }
    return res.json({ success: true, message: 'All message logs cleared' });
  } catch (e: any) {
    console.error('Error clearing logs:', e);
    return res.status(500).json({ success: false, error: e.message });
  }
});

// Setup In-Server Daily Scheduler (Runs automatically at 09:00 AM BD Time, and periodically)
let lastRunDate = '';
function startAutomationScheduler() {
  console.log('[SCHEDULER] Daily Automation Scheduler initialized (checks every 15 minutes)');
  
  const checkAndRun = async () => {
    // Bangladesh is UTC+6
    const now = new Date();
    const bdHour = (now.getUTCHours() + 6) % 24;
    const todayStr = now.toISOString().split('T')[0];

    // Trigger around 09:00 - 11:00 AM BD Time if not run today
    if (bdHour >= 9 && lastRunDate !== todayStr) {
      console.log(`[SCHEDULER] Triggering scheduled automation for date ${todayStr} (BD Hour: ${bdHour})`);
      lastRunDate = todayStr;
      await runDailyAutomationJob();
    }
  };

  // Run initial check after 15 seconds
  setTimeout(checkAndRun, 15000);
  // Check every 15 minutes
  setInterval(checkAndRun, 15 * 60 * 1000);
}

// Vite middleware
async function startServer() {
  console.log('--- STARTING SERVER ---');
  try {
    if (process.env.NODE_ENV !== "production") {
      console.log('Status: Development Mode');
      console.log('Action: Creating Vite server...');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      console.log('Status: Vite server created successfully.');
      app.use(vite.middlewares);
    } else {
      console.log('Status: Production Mode');
      const distPath = path.join(process.cwd(), 'dist');
      app.use(express.static(distPath));
      app.get('*all', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`READY: Server running on http://localhost:${PORT}`);
      // Start background automation scheduler
      startAutomationScheduler();
      // Start heavy background initialization
      initNativeModules().then(success => {
        if (success) loadModels();
      });
    });
  } catch (err) {
    console.error('FATAL ERROR DURING SERVER STARTUP:', err);
    process.exit(1);
  }
}

console.log('Initializing startServer...');
startServer().catch(err => {
  console.error('CRITICAL: unhandled error in startServer:', err);
});
