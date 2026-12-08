import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';

import pdfRoutes from './routes/pdf.js';
import projectRoutes from './routes/projects.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
// Local development only until document authorization is implemented.
const HOST = '127.0.0.1';

// Middleware
// Frontend and API are served from the same origin; no cross-origin access.

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Static files
app.use('/', express.static(join(__dirname, '../frontend/public')));
app.use('/uploads', express.static(join(__dirname, '../uploads')));
app.use('/temp', express.static(join(__dirname, '../temp')));
app.use('/projects', express.static(join(__dirname, '../projects')));

// API Routes
app.use('/api/pdf', pdfRoutes);
app.use('/api/projects', projectRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Cleanup old files periodically
const cleanupOldFiles = async () => {
  try {
    const now = Date.now();
    const maxAge = 24 * 60 * 60 * 1000; // 24 hours
    
    const dirs = ['../uploads', '../temp', '../projects'];
    for (const dir of dirs) {
      const fullPath = join(__dirname, dir);
      try {
        const entries = await fs.readdir(fullPath);
        for (const entry of entries) {
          if (entry.startsWith('.')) continue;
          const filePath = join(fullPath, entry);
          const stats = await fs.stat(filePath);
          if (now - stats.mtimeMs > maxAge) {
            await fs.unlink(filePath).catch(() => {});
          }
        }
      } catch (e) {
        // Directory might not exist yet
      }
    }
    console.log('Cleanup completed');
  } catch (err) {
    console.error('Cleanup error:', err);
  }
};

// Run cleanup every hour
setInterval(cleanupOldFiles, 60 * 60 * 1000);
// Also run on startup
setTimeout(cleanupOldFiles, 5000);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.listen(PORT, HOST, () => {
  console.log(`DocumentFlow server running on http://localhost:${PORT}`);
  console.log('Ready to process PDF documents');
});

export default app;
