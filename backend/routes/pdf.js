import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';

import * as pdfService from '../services/pdfService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../../uploads');
    await fs.mkdir(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueId = uuidv4();
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueId}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});

/**
 * Upload single or multiple PDF files
 */
router.post('/upload', upload.array('files', 50), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const files = [];
    for (const file of req.files) {
      const validation = await pdfService.validatePDF(file.path);
      if (!validation.valid) {
        await fs.unlink(file.path).catch(() => {});
        return res.status(400).json({ error: validation.error });
      }
      
      files.push({
        id: file.filename.replace('.pdf', ''),
        originalName: file.originalname,
        path: file.path,
        pageCount: validation.pageCount,
        size: validation.size
      });
    }

    res.json({ files });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Merge multiple PDFs
 */
router.post('/merge', upload.array('files', 50), async (req, res) => {
  try {
    const { order } = req.body; // Optional order array
    
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    let filePaths = req.files.map(f => f.path);
    
    // Apply custom order if provided
    if (order && Array.isArray(order)) {
      const fileMap = new Map(req.files.map((f, i) => [f.originalname, f.path]));
      filePaths = order.map(name => fileMap.get(name));
    }

    const outputId = uuidv4();
    const outputPath = path.join(__dirname, '../../temp', `${outputId}.pdf`);
    
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await pdfService.mergePDFs(filePaths, outputPath);
    
    const stats = await fs.stat(outputPath);
    
    res.json({
      success: true,
      fileId: outputId,
      downloadUrl: `/temp/${outputId}.pdf`,
      size: stats.size,
      message: 'PDFs merged successfully'
    });

    // Cleanup input files after processing
    for (const file of req.files) {
      setTimeout(() => fs.unlink(file.path).catch(() => {}), 60000);
    }
  } catch (err) {
    console.error('Merge error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Compress PDF
 */
router.post('/compress', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { quality = 'medium', targetSize } = req.body;
    const outputId = uuidv4();
    const outputPath = path.join(__dirname, '../../temp', `${outputId}.pdf`);
    
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    
    const targetSizeKB = targetSize ? parseInt(targetSize) : null;
    await pdfService.compressPDF(req.file.path, outputPath, quality, targetSizeKB);
    
    const stats = await fs.stat(outputPath);
    const originalStats = await fs.stat(req.file.path);
    
    res.json({
      success: true,
      fileId: outputId,
      downloadUrl: `/temp/${outputId}.pdf`,
      originalSize: originalStats.size,
      compressedSize: stats.size,
      reduction: Math.round((1 - stats.size / originalStats.size) * 100) + '%',
      message: 'PDF compressed successfully'
    });

    setTimeout(() => fs.unlink(req.file.path).catch(() => {}), 60000);
  } catch (err) {
    console.error('Compress error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Split PDF by page range
 */
router.post('/split', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { pages } = req.body; // e.g., "1-5" or "1,3,5"
    
    if (!pages) {
      return res.status(400).json({ error: 'Page range required' });
    }

    const outputId = uuidv4();
    const outputPath = path.join(__dirname, '../../temp', `${outputId}.pdf`);
    
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await pdfService.splitPDF(req.file.path, outputPath, pages);
    
    const stats = await fs.stat(outputPath);
    
    res.json({
      success: true,
      fileId: outputId,
      downloadUrl: `/temp/${outputId}.pdf`,
      size: stats.size,
      message: 'PDF split successfully'
    });

    setTimeout(() => fs.unlink(req.file.path).catch(() => {}), 60000);
  } catch (err) {
    console.error('Split error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Remove pages from PDF
 */
router.post('/remove-pages', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { pages } = req.body; // JSON array like "[2,4,6]"
    const pagesToRemove = typeof pages === 'string' ? JSON.parse(pages) : pages;
    
    if (!Array.isArray(pagesToRemove) || pagesToRemove.length === 0) {
      return res.status(400).json({ error: 'Pages to remove required' });
    }

    const outputId = uuidv4();
    const outputPath = path.join(__dirname, '../../temp', `${outputId}.pdf`);
    
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await pdfService.removePages(req.file.path, outputPath, pagesToRemove);
    
    const stats = await fs.stat(outputPath);
    
    res.json({
      success: true,
      fileId: outputId,
      downloadUrl: `/temp/${outputId}.pdf`,
      size: stats.size,
      message: 'Pages removed successfully'
    });

    setTimeout(() => fs.unlink(req.file.path).catch(() => {}), 60000);
  } catch (err) {
    console.error('Remove pages error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Rotate pages in PDF
 */
router.post('/rotate', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { pages, rotation } = req.body;
    const pagesToRotate = typeof pages === 'string' ? JSON.parse(pages) : pages;
    const rotationDegrees = parseInt(rotation) || 90;
    
    if (!Array.isArray(pagesToRotate) || pagesToRotate.length === 0) {
      return res.status(400).json({ error: 'Pages to rotate required' });
    }

    const outputId = uuidv4();
    const outputPath = path.join(__dirname, '../../temp', `${outputId}.pdf`);
    
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await pdfService.rotatePages(req.file.path, outputPath, pagesToRotate, rotationDegrees);
    
    const stats = await fs.stat(outputPath);
    
    res.json({
      success: true,
      fileId: outputId,
      downloadUrl: `/temp/${outputId}.pdf`,
      size: stats.size,
      message: 'Pages rotated successfully'
    });

    setTimeout(() => fs.unlink(req.file.path).catch(() => {}), 60000);
  } catch (err) {
    console.error('Rotate error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Reorder pages in PDF
 */
router.post('/reorder', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { order } = req.body; // JSON array like "[1,3,2,4]"
    const newOrder = typeof order === 'string' ? JSON.parse(order) : order;
    
    if (!Array.isArray(newOrder) || newOrder.length === 0) {
      return res.status(400).json({ error: 'Page order required' });
    }

    const outputId = uuidv4();
    const outputPath = path.join(__dirname, '../../temp', `${outputId}.pdf`);
    
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await pdfService.reorderPages(req.file.path, outputPath, newOrder);
    
    const stats = await fs.stat(outputPath);
    
    res.json({
      success: true,
      fileId: outputId,
      downloadUrl: `/temp/${outputId}.pdf`,
      size: stats.size,
      message: 'Pages reordered successfully'
    });

    setTimeout(() => fs.unlink(req.file.path).catch(() => {}), 60000);
  } catch (err) {
    console.error('Reorder error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Smart Page Alignment
 */
router.post('/align', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { width, height } = req.body;
    const targetWidth = width ? parseFloat(width) : null;
    const targetHeight = height ? parseFloat(height) : null;

    const outputId = uuidv4();
    const outputPath = path.join(__dirname, '../../temp', `${outputId}.pdf`);
    
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await pdfService.smartAlign(req.file.path, outputPath, targetWidth, targetHeight);
    
    const stats = await fs.stat(outputPath);
    
    res.json({
      success: true,
      fileId: outputId,
      downloadUrl: `/temp/${outputId}.pdf`,
      size: stats.size,
      message: 'Pages aligned successfully'
    });

    setTimeout(() => fs.unlink(req.file.path).catch(() => {}), 60000);
  } catch (err) {
    console.error('Align error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Get PDF info/metadata
 */
router.post('/info', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const info = await pdfService.getPDFInfo(req.file.path);
    const pageCount = await pdfService.getPageCount(req.file.path);
    const stats = await fs.stat(req.file.path);
    
    res.json({
      success: true,
      info: {
        ...info,
        pageCount,
        size: stats.size,
        filename: req.file.originalname
      }
    });

    setTimeout(() => fs.unlink(req.file.path).catch(() => {}), 60000);
  } catch (err) {
    console.error('Info error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Generate page preview
 */
router.post('/preview', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { page = 1, width = 200 } = req.body;
    const pageNum = parseInt(page);
    
    const previewId = uuidv4();
    const previewPath = path.join(__dirname, '../../temp', `${previewId}.png`);
    
    await fs.mkdir(path.dirname(previewPath), { recursive: true });
    await pdfService.generatePreview(req.file.path, previewPath, pageNum, parseInt(width));
    
    res.json({
      success: true,
      previewUrl: `/temp/${previewId}.png`,
      page: pageNum
    });

    setTimeout(() => fs.unlink(req.file.path).catch(() => {}), 60000);
    setTimeout(() => fs.unlink(previewPath).catch(() => {}), 300000); // 5 min for previews
  } catch (err) {
    console.error('Preview error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
