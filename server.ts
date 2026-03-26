import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import '@tensorflow/tfjs-node'; // Use C++ backend for speed and accuracy
import * as faceapi from '@vladmandic/face-api';
import { Canvas, Image, ImageData, loadImage } from 'canvas';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';

// Monkey patch for face-api.js in Node
faceapi.env.monkeyPatch({ Canvas: Canvas as any, Image: Image as any, ImageData: ImageData as any });

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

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

// Start loading models in the background
loadModels();

// Store active scans in memory
const activeScans = new Map<string, Float32Array>();

app.post('/api/init-scan', upload.single('selfie'), async (req, res) => {
  try {
    if (!modelsLoaded) {
      await loadModels();
    }

    const selfieFile = req.file;
    if (!selfieFile) {
      return res.status(400).json({ error: 'No selfie provided' });
    }

    // 1. Process Selfie with slightly lower confidence to ensure it detects the face
    const selfieImg = await loadImage(selfieFile.buffer);
    const selfieDetection = await faceapi.detectSingleFace(selfieImg as any, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4 }))
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!selfieDetection) {
      return res.status(400).json({ error: 'No face detected in selfie. Please try another clear photo.' });
    }

    const selfieId = crypto.randomUUID();
    activeScans.set(selfieId, selfieDetection.descriptor);

    // Auto-cleanup after 15 minutes
    setTimeout(() => activeScans.delete(selfieId), 15 * 60 * 1000);

    res.json({ selfieId });
  } catch (error) {
    console.error('Init scan error:', error);
    res.status(500).json({ error: 'Internal server error during selfie analysis' });
  }
});

app.post('/api/scan-batch', upload.array('galleryImages', 20), async (req, res) => {
  try {
    const { selfieId } = req.body;
    const descriptor = activeScans.get(selfieId);

    if (!descriptor) {
      return res.status(400).json({ error: 'Invalid or expired scan session' });
    }

    // 0.55 is the optimal distance threshold for SsdMobilenetv1
    const faceMatcher = new faceapi.FaceMatcher(descriptor, 0.55);
    const matchedIds: string[] = [];
    const errors: any[] = [];
    let processedCount = 0;

    const files = req.files as Express.Multer.File[];

    if (!files || files.length === 0) {
      return res.json({ matchedIds, processedCount: 0, errors: ['No files received'] });
    }

    await Promise.all(files.map(async (file) => {
      try {
        const img = await loadImage(file.buffer);

        // Lower confidence to 0.3 to catch faces in different lighting/angles in the gallery
        const detections = await faceapi.detectAllFaces(img as any, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
          .withFaceLandmarks()
          .withFaceDescriptors();

        processedCount++;

        for (const d of detections) {
          const bestMatch = faceMatcher.findBestMatch(d.descriptor);
          if (bestMatch.label !== 'unknown') {
            matchedIds.push(file.originalname); // originalname contains the file.id
            break; // Found the person in this image
          }
        }
      } catch (err: any) {
        errors.push({ id: file.originalname, error: err.message });
        console.error(`Error processing image ${file.originalname}:`, err);
      }
    }));

    res.json({ matchedIds, processedCount, errors });
  } catch (error) {
    console.error('Batch scan error:', error);
    res.status(500).json({ error: 'Internal server error during batch scanning' });
  }
});

// Vite middleware
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
