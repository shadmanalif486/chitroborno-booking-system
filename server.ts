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

const upload = multer({ storage: multer.memoryStorage() });

let modelsLoaded = false;
const MODELS_DIR = path.join(process.cwd(), 'models');

const modelFiles = [
  'ssd_mobilenetv1_model-weights_manifest.json',
  'ssd_mobilenetv1_model.weights.bin',
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model.weights.bin',
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model.weights.bin'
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
