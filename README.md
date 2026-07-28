# DocumentFlow - Professional PDF Document Preparation Platform

A production-quality web application for professional PDF document preparation featuring merge, split, compress, organize, and smart alignment tools.

## Features

### Core Tools
1. **Merge PDF** - Combine multiple PDF files into one with drag-and-drop reordering
2. **Page Organizer** - Rearrange, rotate, duplicate, and delete pages
3. **Smart Page Alignment** - Normalize page layout across documents
4. **PDF Compression** - Reduce file size with quality options (Maximum/Balanced/Minimum/Custom)
5. **Split PDF** - Extract pages or page ranges
6. **Remove Pages** - Delete unwanted pages
7. **Rotate Pages** - Rotate individual or multiple pages (90°, 180°, 270°)
8. **Reorder Pages** - Drag-and-drop page reordering

### Key Capabilities
- Drag-and-drop file uploading
- Live progress indicators
- Page previews
- Undo before download
- Secure temporary file handling
- Automatic file cleanup after 24 hours
- Responsive design for desktop, tablet, and mobile
- Project saving and resumption

## Architecture

```
documentflow/
├── backend/
│   ├── server.js          # Express server
│   ├── routes/
│   │   ├── pdf.js         # PDF processing endpoints
│   │   └── projects.js    # Project management endpoints
│   ├── services/
│   │   └── pdfService.js  # PDF operations using system tools
│   ├── middleware/        # Authentication, validation (extensible)
│   └── utils/             # Helper functions
├── frontend/
│   └── public/
│       ├── index.html     # Main HTML
│       ├── styles/
│       │   └── main.css   # Stylesheet
│       └── js/
│           └── app.js     # Frontend application logic
├── uploads/               # Temporary upload storage
├── temp/                  # Processing output storage
├── projects/              # Saved project data
└── package.json
```

## Installation

### Prerequisites
- Node.js 18+ 
- Linux system with:
  - `poppler-utils` (pdfinfo, pdfunite, pdfseparate)
  - `qpdf`
  - `ghostscript`

### Install System Dependencies (Debian/Ubuntu)
```bash
apt-get update
apt-get install -y ghostscript qpdf poppler-utils
```

### Install Node Dependencies
```bash
npm install
```

### Start the Server
```bash
npm start
```

The application will be available at `http://localhost:3000`

## API Endpoints

### PDF Operations
- `POST /api/pdf/upload` - Upload PDF files
- `POST /api/pdf/merge` - Merge multiple PDFs
- `POST /api/pdf/compress` - Compress PDF
- `POST /api/pdf/split` - Split PDF by page range
- `POST /api/pdf/remove-pages` - Remove specific pages
- `POST /api/pdf/rotate` - Rotate pages
- `POST /api/pdf/reorder` - Reorder pages
- `POST /api/pdf/align` - Smart page alignment
- `POST /api/pdf/info` - Get PDF metadata
- `POST /api/pdf/preview` - Generate page preview

### Project Management
- `GET /api/projects` - List all projects
- `GET /api/projects/:id` - Get project details
- `POST /api/projects/create` - Create new project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project
- `POST /api/projects/:id/files` - Add file to project
- `DELETE /api/projects/:id/files/:fileId` - Remove file from project
- `PUT /api/projects/:id/files/order` - Reorder files in project

## Security & Privacy

- Files are stored temporarily and automatically deleted after 24 hours
- No permanent storage of uploaded documents
- Secure random filenames using UUID
- File type validation (PDF only)
- File size limits (50MB per file)

## Performance Considerations

- Uses native system tools (Ghostscript, QPDF, Poppler) for optimal performance
- Preserves text as text (not converted to images unless necessary)
- Maintains searchable PDFs
- Produces documents suitable for official submissions

## Extensibility

The modular architecture supports easy addition of:
- AI-powered document checking
- Payment systems
- OCR capabilities
- Digital signatures
- Cloud storage integration
- Organization-specific workflows

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

## License

MIT License
