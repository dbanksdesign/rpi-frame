import express, { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';
import { optimizeImage } from '../utils/optimizeImage';
import { getThumbnail, removeThumbnail } from '../utils/thumbnails';
import { promisify } from 'util';
import { 
  ImageMetadata, 
  Collection,
  getImages, 
  saveImages, 
  addImage, 
  removeImage, 
  toggleImageActive, 
  getSlideshowState, 
  setCurrentImage, 
  setSlideshowDuration,
  getCollections,
  addCollection,
  updateCollection,
  removeCollection,
  addImageToCollection,
  removeImageFromCollection,
  setActiveCollection
} from '../utils/imageStore';
import { getDataRoot } from '../utils/paths';
import { broadcastImagesUpdated, broadcastStateUpdated, broadcastCollectionsUpdated } from '../utils/websocket';

const execPromise = promisify(exec);

export const router = express.Router();

// Configure multer for file uploads
const uploadsDir = path.join(getDataRoot(), 'uploads');
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

// Get all images
router.get('/images', (req: Request, res: Response) => {
  try {
    const images = getImages();
    res.json(images);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch images' });
  }
});

// Get active images only (for slideshow)
router.get('/images/active', (req: Request, res: Response) => {
  try {
    const { collectionId } = req.query;
    let images = getImages().filter(img => img.active);
    
    // Filter by collection if specified
    if (collectionId && typeof collectionId === 'string') {
      images = images.filter(img => 
        img.collectionIds && img.collectionIds.includes(collectionId)
      );
    }
    
    res.json(images);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch active images' });
  }
});

// Get slideshow state (current image and duration)
router.get('/slideshow/state', (req: Request, res: Response) => {
  try {
    const state = getSlideshowState();
    res.json(state);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch slideshow state' });
  }
});

// Set current image in slideshow
router.post('/slideshow/current', (req: Request, res: Response) => {
  try {
    const { imageId } = req.body;
    setCurrentImage(imageId);
    broadcastStateUpdated();
    res.json({ success: true, currentImageId: imageId });
  } catch (error) {
    res.status(500).json({ error: 'Failed to set current image' });
  }
});

// Set slideshow duration
router.post('/slideshow/duration', (req: Request, res: Response) => {
  try {
    const { duration } = req.body;
    if (typeof duration !== 'number' || duration < 1000) {
      return res.status(400).json({ error: 'Duration must be at least 1000ms' });
    }
    setSlideshowDuration(duration);
    broadcastStateUpdated();
    res.json({ success: true, duration });
  } catch (error) {
    res.status(500).json({ error: 'Failed to set slideshow duration' });
  }
});

// Set active collection for slideshow
router.post('/slideshow/collection', (req: Request, res: Response) => {
  try {
    const { collectionId } = req.body;
    setActiveCollection(collectionId);
    broadcastStateUpdated();
    broadcastImagesUpdated(); // Images list changes when collection filter changes
    res.json({ success: true, activeCollectionId: collectionId });
  } catch (error) {
    res.status(500).json({ error: 'Failed to set active collection' });
  }
});

// ========== Collection Management Routes ==========

// Get all collections
router.get('/collections', (req: Request, res: Response) => {
  try {
    const collections = getCollections();
    res.json(collections);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch collections' });
  }
});

// Create new collection
router.post('/collections', (req: Request, res: Response) => {
  try {
    const { name, description } = req.body;
    
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Collection name is required' });
    }
    
    const collection: Collection = {
      id: Date.now() + '-' + Math.round(Math.random() * 1E9),
      name: name.trim(),
      description: description?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    
    addCollection(collection);
    broadcastCollectionsUpdated();
    res.json(collection);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create collection' });
  }
});

// Update collection
router.patch('/collections/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;
    
    const updates: Partial<Omit<Collection, 'id'>> = {};
    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim() === '') {
        return res.status(400).json({ error: 'Collection name cannot be empty' });
      }
      updates.name = name.trim();
    }
    if (description !== undefined) {
      updates.description = description?.trim() || undefined;
    }
    
    const success = updateCollection(id, updates);
    
    if (success) {
      broadcastCollectionsUpdated();
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Collection not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to update collection' });
  }
});

// Delete collection
router.delete('/collections/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const success = removeCollection(id);
    
    if (success) {
      broadcastCollectionsUpdated();
      broadcastImagesUpdated(); // Images may have collection references removed
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Collection not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete collection' });
  }
});

// Add image to collection
router.post('/collections/:collectionId/images/:imageId', (req: Request, res: Response) => {
  try {
    const { collectionId, imageId } = req.params;
    const success = addImageToCollection(imageId, collectionId);
    
    if (success) {
      broadcastImagesUpdated();
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Image not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to add image to collection' });
  }
});

// Remove image from collection
router.delete('/collections/:collectionId/images/:imageId', (req: Request, res: Response) => {
  try {
    const { collectionId, imageId } = req.params;
    const success = removeImageFromCollection(imageId, collectionId);
    
    if (success) {
      broadcastImagesUpdated();
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Image not found or not in collection' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to remove image from collection' });
  }
});

// Upload new image
router.post('/images/upload', upload.single('image'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Downscale to display size so the browser doesn't hold huge decoded bitmaps
    try {
      await optimizeImage(req.file.path);
    } catch (err) {
      console.error('Image optimization failed, rejecting upload:', err);
      if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Could not process image file' });
    }

    const imageMetadata: ImageMetadata = {
      id: req.file.filename,
      filename: req.file.filename,
      originalName: req.file.originalname,
      path: `/uploads/${req.file.filename}`,
      uploadedAt: new Date().toISOString(),
      active: true,
      collectionIds: []
    };

    addImage(imageMetadata);
    broadcastImagesUpdated();
    res.json(imageMetadata);
  } catch (error) {
    res.status(500).json({ error: 'Failed to upload image' });
  }
});

// Small cached WebP preview for the admin grid (the originals are up to 1920px).
router.get('/images/:id/thumb', async (req: Request, res: Response) => {
  const image = getImages().find((img) => img.id === req.params.id);
  if (!image) return res.status(404).json({ error: 'Image not found' });
  try {
    const file = await getThumbnail(getDataRoot(), image.filename);
    // Ids are unique per upload, so a thumbnail never changes under the same URL.
    res.set('Cache-Control', 'public, max-age=604800, immutable');
    res.type('image/webp');
    res.sendFile(file);
  } catch (error) {
    console.error('Thumbnail failed, serving the original:', error);
    res.redirect(302, image.path);
  }
});

// Toggle image active status
router.patch('/images/:id/toggle', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const success = toggleImageActive(id);
    
    if (success) {
      broadcastImagesUpdated();
      res.json({ success: true });
    } else {
      res.status(404).json({ error: 'Image not found' });
    }
  } catch (error) {
    res.status(500).json({ error: 'Failed to toggle image status' });
  }
});

// Delete image
router.delete('/images/:id', (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const images = getImages();
    const image = images.find(img => img.id === id);
    
    if (!image) {
      return res.status(404).json({ error: 'Image not found' });
    }

    // Delete file from filesystem
    const filePath = path.join(getDataRoot(), 'uploads', image.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    removeThumbnail(getDataRoot(), image.filename);

    // Remove from metadata
    removeImage(id);
    broadcastImagesUpdated();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete image' });
  }
});

// Last state we commanded; only a fallback if X can't be queried
let displayState = true;

// Ask X for the real monitor power state ("Monitor is On|Off" in `xset q`)
async function readMonitorState(): Promise<boolean | null> {
  try {
    const { stdout } = await execPromise('DISPLAY=:0 xset q', { timeout: 3000 });
    const match = stdout.match(/Monitor is (On|Off|Standby|Suspend)/i);
    if (!match) return null;
    return match[1].toLowerCase() === 'on';
  } catch {
    return null;
  }
}

// Get display power status
router.get('/display/status', async (req: Request, res: Response) => {
  try {
    const actual = await readMonitorState();
    if (actual !== null) displayState = actual;
    res.json({ isOn: displayState });
  } catch (error) {
    console.error('Failed to get display status:', error);
    res.status(500).json({ error: 'Failed to get display status' });
  }
});

// Toggle display power
router.post('/display/toggle', async (req: Request, res: Response) => {
  try {
    const { power } = req.body; // true for on, false for off
    
    // Use xset with DISPLAY=:0 for X11
    const command = power 
      ? 'DISPLAY=:0 xset dpms force on'
      : 'DISPLAY=:0 xset dpms force off';
    
    await execPromise(command);
    
    displayState = power;
    console.log(`✓ Display ${power ? 'ON' : 'OFF'} using xset`);
    res.json({ success: true, isOn: power, method: 'xset' });
  } catch (error: any) {
    const errorMsg = error?.message || String(error);
    console.error('Failed to toggle display:', errorMsg);
    res.status(500).json({ 
      error: 'Failed to toggle display',
      details: errorMsg
    });
  }
});

export default router;

