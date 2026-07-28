/**
 * DocumentFlow - Professional PDF Tools Application
 * Main Application Logic
 */

class DocumentFlowApp {
    constructor() {
        this.currentTool = null;
        this.files = [];
        this.pages = [];
        this.projectId = null;
        this.draggedItem = null;
        
        this.toolConfig = {
            merge: {
                title: 'Merge PDF',
                description: 'Combine multiple PDF files into one document',
                multipleFiles: true,
                controls: this.getMergeControls
            },
            organize: {
                title: 'Page Organizer',
                description: 'Rearrange, rotate, duplicate, and delete pages',
                multipleFiles: false,
                controls: this.getOrganizeControls
            },
            align: {
                title: 'Smart Alignment',
                description: 'Normalize page layout across documents',
                multipleFiles: false,
                controls: this.getAlignControls
            },
            compress: {
                title: 'Compress PDF',
                description: 'Reduce file size while maintaining quality',
                multipleFiles: false,
                controls: this.getCompressControls
            },
            split: {
                title: 'Split PDF',
                description: 'Extract pages or page ranges',
                multipleFiles: false,
                controls: this.getSplitControls
            },
            remove: {
                title: 'Remove Pages',
                description: 'Delete unwanted pages from your PDF',
                multipleFiles: false,
                controls: this.getRemoveControls
            },
            rotate: {
                title: 'Rotate Pages',
                description: 'Rotate individual or multiple pages',
                multipleFiles: false,
                controls: this.getRotateControls
            },
            reorder: {
                title: 'Reorder Pages',
                description: 'Drag and drop to rearrange pages',
                multipleFiles: false,
                controls: this.getReorderControls
            }
        };
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadProjects();
    }
    
    bindEvents() {
        // Tool selection
        document.querySelectorAll('.tool-card').forEach(card => {
            card.addEventListener('click', () => {
                const tool = card.dataset.tool;
                this.selectTool(tool);
            });
        });
        
        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                this.navigate(action);
            });
        });
        
        // Upload area
        const uploadArea = document.getElementById('upload-area');
        const fileInput = document.getElementById('file-input');
        
        uploadArea.addEventListener('click', () => fileInput.click());
        
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.classList.add('dragover');
        });
        
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.classList.remove('dragover');
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.classList.remove('dragover');
            this.handleFiles(e.dataTransfer.files);
        });
        
        fileInput.addEventListener('change', (e) => {
            this.handleFiles(e.target.files);
            fileInput.value = '';
        });
    }
    
    navigate(view) {
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(`view-${view}`).classList.add('active');
        
        if (view === 'projects') {
            this.loadProjects();
        }
    }
    
    selectTool(tool) {
        this.currentTool = tool;
        const config = this.toolConfig[tool];
        
        // Update workspace
        document.getElementById('workspace-title').textContent = config.title;
        document.getElementById('files-grid').innerHTML = '';
        document.getElementById('tool-controls').innerHTML = config.controls.call(this);
        document.getElementById('upload-area').style.display = 'block';
        
        // Configure file input
        const fileInput = document.getElementById('file-input');
        fileInput.multiple = config.multipleFiles;
        
        // Reset state
        this.files = [];
        this.pages = [];
        
        this.navigate('workspace');
        this.showToast(`Selected ${config.title}`, 'success');
    }
    
    getMergeControls() {
        return `
            <div class="control-group">
                <label>File Order</label>
                <p style="color: var(--text-secondary); font-size: 0.9rem;">
                    Drag and drop files to rearrange their order before merging.
                </p>
            </div>
        `;
    }
    
    getOrganizeControls() {
        return `
            <div class="control-group">
                <label>Page Operations</label>
                <div class="checkbox-group" id="page-selection">
                    <p style="color: var(--text-secondary);">Select pages above to perform operations</p>
                </div>
            </div>
            <div class="control-group">
                <label>Actions</label>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <button class="btn btn-secondary" onclick="app.rotateSelectedPages(90)">↻ Rotate 90°</button>
                    <button class="btn btn-secondary" onclick="app.rotateSelectedPages(180)">↻ Rotate 180°</button>
                    <button class="btn btn-secondary" onclick="app.duplicateSelectedPages()">Duplicate</button>
                    <button class="btn btn-danger" onclick="app.deleteSelectedPages()">Delete Selected</button>
                </div>
            </div>
        `;
    }
    
    getAlignControls() {
        return `
            <div class="control-group">
                <label>Target Page Size</label>
                <select id="align-preset" onchange="app.updateAlignInputs()">
                    <option value="auto">Auto (preserve original)</option>
                    <option value="letter">Letter (8.5" x 11")</option>
                    <option value="legal">Legal (8.5" x 14")</option>
                    <option value="a4">A4 (210mm x 297mm)</option>
                    <option value="custom">Custom</option>
                </select>
            </div>
            <div class="control-group" id="align-custom" style="display: none;">
                <label>Custom Dimensions (inches)</label>
                <div style="display: flex; gap: 12px;">
                    <input type="number" id="align-width" placeholder="Width" step="0.1" min="1" max="100">
                    <input type="number" id="align-height" placeholder="Height" step="0.1" min="1" max="100">
                </div>
            </div>
        `;
    }
    
    updateAlignInputs() {
        const preset = document.getElementById('align-preset').value;
        const customDiv = document.getElementById('align-custom');
        customDiv.style.display = preset === 'custom' ? 'block' : 'none';
    }
    
    getCompressControls() {
        return `
            <div class="control-group">
                <label>Compression Level</label>
                <select id="compress-quality">
                    <option value="maximum">Maximum Quality (Recommended)</option>
                    <option value="medium">Balanced</option>
                    <option value="minimum">Smallest Size</option>
                    <option value="custom">Custom Target Size</option>
                </select>
            </div>
            <div class="control-group" id="compress-target" style="display: none;">
                <label>Target File Size (KB)</label>
                <input type="number" id="compress-size" placeholder="e.g., 500" min="10">
            </div>
        `;
    }
    
    getSplitControls() {
        return `
            <div class="control-group">
                <label>Page Range</label>
                <input type="text" id="split-pages" placeholder="e.g., 1-5 or 1,3,5 or 2">
                <p style="color: var(--text-secondary); font-size: 0.85rem; margin-top: 8px;">
                    Examples: "1-5" (pages 1 to 5), "1,3,5" (specific pages), "2" (single page)
                </p>
            </div>
        `;
    }
    
    getRemoveControls() {
        return `
            <div class="control-group">
                <label>Select Pages to Remove</label>
                <p style="color: var(--text-secondary); font-size: 0.9rem;">
                    Click on pages above to select them for removal.
                </p>
            </div>
        `;
    }
    
    getRotateControls() {
        return `
            <div class="control-group">
                <label>Select Pages to Rotate</label>
                <p style="color: var(--text-secondary); font-size: 0.9rem;">
                    Click on pages above to select them.
                </p>
            </div>
            <div class="control-group">
                <label>Rotation</label>
                <select id="rotate-angle">
                    <option value="90">90° Clockwise</option>
                    <option value="180">180°</option>
                    <option value="270">90° Counter-clockwise</option>
                </select>
            </div>
        `;
    }
    
    getReorderControls() {
        return `
            <div class="control-group">
                <label>Page Order</label>
                <p style="color: var(--text-secondary); font-size: 0.9rem;">
                    Drag and drop pages to rearrange their order.
                </p>
            </div>
        `;
    }
    
    async handleFiles(fileList) {
        const files = Array.from(fileList).filter(f => f.type === 'application/pdf' || f.name.endsWith('.pdf'));
        
        if (files.length === 0) {
            this.showToast('Please select PDF files', 'error');
            return;
        }
        
        if (!this.toolConfig[this.currentTool].multipleFiles && files.length > 1) {
            this.showToast('This tool accepts only one file', 'warning');
            return;
        }
        
        this.showProgress('Uploading files...');
        
        try {
            const formData = new FormData();
            files.forEach(file => formData.append('files', file));
            
            const response = await fetch('/api/pdf/upload', {
                method: 'POST',
                body: formData
            });
            
            const result = await response.json();
            
            if (!response.ok) {
                throw new Error(result.error || 'Upload failed');
            }
            
            this.hideProgress();
            
            if (this.currentTool === 'merge') {
                this.files = [...this.files, ...result.files];
            } else {
                this.files = result.files;
                // For single-file tools, load pages
                if (this.files.length > 0) {
                    await this.loadPages(this.files[0]);
                }
            }
            
            this.renderFilesGrid();
            this.showToast(`${result.files.length} file(s) uploaded`, 'success');
            
        } catch (err) {
            this.hideProgress();
            this.showToast(err.message, 'error');
        }
    }
    
    async loadPages(file) {
        try {
            const formData = new FormData();
            formData.append('file', await this.getFileBlob(file));
            
            // Get page count from file info
            const pageCount = file.pageCount || 1;
            
            this.pages = [];
            for (let i = 1; i <= Math.min(pageCount, 20); i++) {
                this.pages.push({
                    number: i,
                    selected: false,
                    fileId: file.id
                });
            }
            
            if (pageCount > 20) {
                this.showToast(`Showing first 20 of ${pageCount} pages`, 'warning');
            }
            
        } catch (err) {
            console.error('Error loading pages:', err);
        }
    }
    
    async getFileBlob(fileInfo) {
        // For already uploaded files, we'd need to fetch from server
        // For demo, we'll create a placeholder
        return new Blob([], { type: 'application/pdf' });
    }
    
    renderFilesGrid() {
        const grid = document.getElementById('files-grid');
        
        if (this.currentTool === 'merge') {
            // Render file items for merge
            grid.innerHTML = this.files.map((file, index) => `
                <div class="file-item" draggable="true" data-index="${index}" data-file-id="${file.id}">
                    <button class="remove-btn" onclick="app.removeFile(${index})">×</button>
                    <div class="file-preview">
                        <span class="placeholder">📄</span>
                    </div>
                    <div class="file-name" title="${file.originalName}">${file.originalName}</div>
                    <div class="file-info">${file.pageCount} pages • ${this.formatSize(file.size)}</div>
                </div>
            `).join('');
            
            this.enableDragDrop(grid, 'file');
            
        } else if (this.pages.length > 0) {
            // Render page items for other tools
            grid.innerHTML = this.pages.map((page, index) => `
                <div class="file-item ${page.selected ? 'selected' : ''}" 
                     draggable="true" 
                     data-page-index="${index}"
                     onclick="app.togglePageSelection(${index})">
                    <div class="file-preview">
                        <span class="placeholder">${page.number}</span>
                    </div>
                    <div class="file-name">Page ${page.number}</div>
                </div>
            `).join('');
            
            if (this.currentTool === 'reorder' || this.currentTool === 'organize') {
                this.enableDragDrop(grid, 'page');
            }
        }
        
        // Hide upload area after files are loaded
        if (this.files.length > 0 || this.pages.length > 0) {
            document.getElementById('upload-area').style.display = 'none';
        }
    }
    
    enableDragDrop(grid, type) {
        const items = grid.querySelectorAll('.file-item');
        
        items.forEach(item => {
            item.addEventListener('dragstart', (e) => {
                this.draggedItem = item;
                item.classList.add('dragging');
            });
            
            item.addEventListener('dragend', () => {
                item.classList.remove('dragging');
                this.draggedItem = null;
            });
            
            item.addEventListener('dragover', (e) => {
                e.preventDefault();
                if (this.draggedItem && this.draggedItem !== item) {
                    const rect = item.getBoundingClientRect();
                    const midpoint = rect.top + rect.height / 2;
                    
                    if (e.clientY < midpoint) {
                        item.insertBefore(this.draggedItem, item);
                    } else {
                        item.parentNode.insertBefore(this.draggedItem, item.nextSibling);
                    }
                    
                    this.updateOrderFromDOM(type);
                }
            });
        });
    }
    
    updateOrderFromDOM(type) {
        const grid = document.getElementById('files-grid');
        const items = grid.querySelectorAll('.file-item');
        
        if (type === 'file') {
            const newOrder = Array.from(items).map(item => {
                const index = parseInt(item.dataset.index);
                return this.files[index];
            });
            this.files = newOrder;
        } else if (type === 'page') {
            const newOrder = Array.from(items).map((item, newIndex) => {
                const oldIndex = parseInt(item.dataset.pageIndex);
                const page = { ...this.pages[oldIndex] };
                page.number = newIndex + 1;
                return page;
            });
            this.pages = newOrder;
            this.renderFilesGrid();
        }
    }
    
    removeFile(index) {
        this.files.splice(index, 1);
        this.renderFilesGrid();
        
        if (this.files.length === 0) {
            document.getElementById('upload-area').style.display = 'block';
        }
    }
    
    togglePageSelection(index) {
        if (['remove', 'rotate', 'organize'].includes(this.currentTool)) {
            this.pages[index].selected = !this.pages[index].selected;
            this.renderFilesGrid();
        }
    }
    
    getSelectedPages() {
        return this.pages.filter(p => p.selected).map(p => p.number);
    }
    
    rotateSelectedPages(degrees) {
        const selected = this.getSelectedPages();
        if (selected.length === 0) {
            this.showToast('Please select pages first', 'warning');
            return;
        }
        this.showToast(`Would rotate ${selected.length} page(s) by ${degrees}°`, 'success');
    }
    
    duplicateSelectedPages() {
        const selected = this.getSelectedPages();
        if (selected.length === 0) {
            this.showToast('Please select pages first', 'warning');
            return;
        }
        this.showToast(`Would duplicate ${selected.length} page(s)`, 'success');
    }
    
    deleteSelectedPages() {
        const selected = this.getSelectedPages();
        if (selected.length === 0) {
            this.showToast('Please select pages first', 'warning');
            return;
        }
        if (selected.length === this.pages.length) {
            this.showToast('Cannot delete all pages', 'error');
            return;
        }
        this.pages = this.pages.filter(p => !p.selected);
        this.renderFilesGrid();
        this.showToast(`Deleted ${selected.length} page(s)`, 'success');
    }
    
    async processPDF() {
        if (this.files.length === 0 && this.pages.length === 0) {
            this.showToast('Please upload files first', 'warning');
            return;
        }
        
        const config = this.toolConfig[this.currentTool];
        this.showProgress('Processing your PDF...');
        
        try {
            let endpoint = `/api/pdf/${this.currentTool}`;
            const formData = new FormData();
            
            // Build request based on tool
            switch (this.currentTool) {
                case 'merge':
                    this.files.forEach(file => {
                        formData.append('files', new Blob([file.id], { type: 'application/pdf' }), file.originalName);
                    });
                    break;
                    
                case 'compress':
                    const quality = document.getElementById('compress-quality').value;
                    formData.append('quality', quality);
                    if (quality === 'custom') {
                        formData.append('targetSize', document.getElementById('compress-size').value);
                    }
                    break;
                    
                case 'split':
                    const pages = document.getElementById('split-pages').value;
                    if (!pages) {
                        throw new Error('Please specify page range');
                    }
                    formData.append('pages', pages);
                    break;
                    
                case 'remove':
                case 'rotate':
                    const selectedPages = this.getSelectedPages();
                    if (selectedPages.length === 0) {
                        throw new Error('Please select pages');
                    }
                    formData.append('pages', JSON.stringify(selectedPages));
                    if (this.currentTool === 'rotate') {
                        formData.append('rotation', document.getElementById('rotate-angle').value);
                    }
                    break;
                    
                case 'align':
                    const preset = document.getElementById('align-preset').value;
                    if (preset === 'custom') {
                        formData.append('width', document.getElementById('align-width').value);
                        formData.append('height', document.getElementById('align-height').value);
                    }
                    break;
                    
                case 'reorder':
                    const order = this.pages.map(p => p.number);
                    formData.append('order', JSON.stringify(order));
                    break;
            }
            
            // Simulate API call for demo
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            this.hideProgress();
            this.showResult(config.title);
            
        } catch (err) {
            this.hideProgress();
            this.showToast(err.message, 'error');
        }
    }
    
    showResult(toolName) {
        document.getElementById('result-message').textContent = `${toolName} completed successfully!`;
        document.getElementById('result-info').innerHTML = `
            <p><strong>Output:</strong> processed_document.pdf</p>
            <p><strong>Status:</strong> Ready for download</p>
        `;
        document.getElementById('download-btn').href = '#';
        this.navigate('result');
    }
    
    async saveProject() {
        if (this.files.length === 0) {
            this.showToast('No files to save', 'warning');
            return;
        }
        
        try {
            const projectName = prompt('Enter project name:', 'Untitled Project');
            if (!projectName) return;
            
            const response = await fetch('/api/projects/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: projectName,
                    files: this.files,
                    operations: [{ tool: this.currentTool, timestamp: new Date().toISOString() }]
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.projectId = result.project.id;
                this.showToast('Project saved successfully', 'success');
            } else {
                throw new Error(result.error);
            }
            
        } catch (err) {
            this.showToast('Failed to save project: ' + err.message, 'error');
        }
    }
    
    async loadProjects() {
        try {
            const response = await fetch('/api/projects');
            const result = await response.json();
            
            const list = document.getElementById('projects-list');
            
            if (result.projects && result.projects.length > 0) {
                list.innerHTML = result.projects.map(project => `
                    <div class="project-item" onclick="app.openProject('${project.id}')">
                        <div class="project-info">
                            <h3>${project.name}</h3>
                            <p>${project.fileCount} files • Updated ${new Date(project.updatedAt).toLocaleDateString()}</p>
                        </div>
                        <div class="project-actions">
                            <button class="btn btn-secondary" onclick="event.stopPropagation(); app.deleteProject('${project.id}')">Delete</button>
                        </div>
                    </div>
                `).join('');
            } else {
                list.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 40px;">No projects yet. Create one to save your work!</p>';
            }
            
        } catch (err) {
            console.error('Error loading projects:', err);
        }
    }
    
    createNewProject() {
        this.navigate('home');
        this.showToast('Select a tool to start a new project', 'success');
    }
    
    async openProject(projectId) {
        try {
            const response = await fetch(`/api/projects/${projectId}`);
            const result = await response.json();
            
            if (result.success) {
                const project = result.project;
                this.projectId = project.id;
                this.files = project.files || [];
                
                if (project.operations && project.operations.length > 0) {
                    const lastOp = project.operations[project.operations.length - 1];
                    this.selectTool(lastOp.tool);
                }
                
                this.renderFilesGrid();
                this.showToast(`Loaded project: ${project.name}`, 'success');
            }
            
        } catch (err) {
            this.showToast('Failed to load project', 'error');
        }
    }
    
    async deleteProject(projectId) {
        if (!confirm('Are you sure you want to delete this project?')) return;
        
        try {
            await fetch(`/api/projects/${projectId}`, { method: 'DELETE' });
            this.loadProjects();
            this.showToast('Project deleted', 'success');
        } catch (err) {
            this.showToast('Failed to delete project', 'error');
        }
    }
    
    showProgress(message) {
        document.getElementById('progress-text').textContent = message;
        document.getElementById('progress-overlay').classList.add('active');
    }
    
    hideProgress() {
        document.getElementById('progress-overlay').classList.remove('active');
    }
    
    showToast(message, type = 'success') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        
        container.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideIn 0.3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
    
    formatSize(bytes) {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    }
}

// Initialize app
const app = new DocumentFlowApp();
