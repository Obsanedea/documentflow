import express from 'express';
import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

/**
 * Create a new project
 */
router.post('/create', async (req, res) => {
  try {
    const { name = 'Untitled Project', files = [], operations = [] } = req.body;
    
    const projectId = uuidv4();
    const project = {
      id: projectId,
      name,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      files: files.map(f => ({
        ...f,
        id: f.id || uuidv4(),
        uploadedAt: new Date().toISOString()
      })),
      operations: operations,
      currentFile: null,
      history: []
    };
    
    const projectsDir = path.join(__dirname, '../../projects');
    await fs.mkdir(projectsDir, { recursive: true });
    
    const projectPath = path.join(projectsDir, `${projectId}.json`);
    await fs.writeFile(projectPath, JSON.stringify(project, null, 2));
    
    res.json({ success: true, project });
  } catch (err) {
    console.error('Create project error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Get project by ID
 */
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const projectPath = path.join(__dirname, '../../projects', `${id}.json`);
    
    const projectData = await fs.readFile(projectPath, 'utf-8');
    const project = JSON.parse(projectData);
    
    res.json({ success: true, project });
  } catch (err) {
    res.status(404).json({ error: 'Project not found' });
  }
});

/**
 * List all projects
 */
router.get('/', async (req, res) => {
  try {
    const projectsDir = path.join(__dirname, '../../projects');
    await fs.mkdir(projectsDir, { recursive: true });
    
    const files = await fs.readdir(projectsDir);
    const projects = [];
    
    for (const file of files) {
      if (file.endsWith('.json')) {
        const filePath = path.join(projectsDir, file);
        const data = await fs.readFile(filePath, 'utf-8');
        const project = JSON.parse(data);
        projects.push({
          id: project.id,
          name: project.name,
          createdAt: project.createdAt,
          updatedAt: project.updatedAt,
          fileCount: project.files?.length || 0,
          pageCount: project.totalPages || 0
        });
      }
    }
    
    // Sort by updated date descending
    projects.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    
    res.json({ success: true, projects });
  } catch (err) {
    console.error('List projects error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Update project
 */
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const projectPath = path.join(__dirname, '../../projects', `${id}.json`);
    const projectData = await fs.readFile(projectPath, 'utf-8');
    const project = JSON.parse(projectData);
    
    // Apply updates
    if (updates.name !== undefined) project.name = updates.name;
    if (updates.files !== undefined) project.files = updates.files;
    if (updates.operations !== undefined) {
      project.operations = updates.operations;
      // Add to history
      project.history.push({
        operation: updates.operations[updates.operations.length - 1],
        timestamp: new Date().toISOString()
      });
    }
    if (updates.currentFile !== undefined) project.currentFile = updates.currentFile;
    if (updates.totalPages !== undefined) project.totalPages = updates.totalPages;
    
    project.updatedAt = new Date().toISOString();
    
    await fs.writeFile(projectPath, JSON.stringify(project, null, 2));
    
    res.json({ success: true, project });
  } catch (err) {
    console.error('Update project error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Delete project
 */
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const projectPath = path.join(__dirname, '../../projects', `${id}.json`);
    
    await fs.unlink(projectPath);
    
    res.json({ success: true, message: 'Project deleted' });
  } catch (err) {
    res.status(404).json({ error: 'Project not found' });
  }
});

/**
 * Add file to project
 */
router.post('/:id/files', async (req, res) => {
  try {
    const { id } = req.params;
    const { file } = req.body;
    
    const projectPath = path.join(__dirname, '../../projects', `${id}.json`);
    const projectData = await fs.readFile(projectPath, 'utf-8');
    const project = JSON.parse(projectData);
    
    project.files.push({
      ...file,
      id: file.id || uuidv4(),
      uploadedAt: new Date().toISOString()
    });
    project.updatedAt = new Date().toISOString();
    
    await fs.writeFile(projectPath, JSON.stringify(project, null, 2));
    
    res.json({ success: true, project });
  } catch (err) {
    console.error('Add file error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Remove file from project
 */
router.delete('/:id/files/:fileId', async (req, res) => {
  try {
    const { id, fileId } = req.params;
    
    const projectPath = path.join(__dirname, '../../projects', `${id}.json`);
    const projectData = await fs.readFile(projectPath, 'utf-8');
    const project = JSON.parse(projectData);
    
    project.files = project.files.filter(f => f.id !== fileId);
    project.updatedAt = new Date().toISOString();
    
    await fs.writeFile(projectPath, JSON.stringify(project, null, 2));
    
    res.json({ success: true, project });
  } catch (err) {
    console.error('Remove file error:', err);
    res.status(500).json({ error: err.message });
  }
});

/**
 * Reorder files in project
 */
router.put('/:id/files/order', async (req, res) => {
  try {
    const { id } = req.params;
    const { order } = req.body; // Array of file IDs in new order
    
    const projectPath = path.join(__dirname, '../../projects', `${id}.json`);
    const projectData = await fs.readFile(projectPath, 'utf-8');
    const project = JSON.parse(projectData);
    
    // Create a map for quick lookup
    const fileMap = new Map(project.files.map(f => [f.id, f]));
    
    // Rebuild files array in new order
    project.files = order.map(fileId => fileMap.get(fileId)).filter(Boolean);
    project.updatedAt = new Date().toISOString();
    
    await fs.writeFile(projectPath, JSON.stringify(project, null, 2));
    
    res.json({ success: true, project });
  } catch (err) {
    console.error('Reorder files error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
