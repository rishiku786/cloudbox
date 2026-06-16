# Project 3: File Uploader — Full Stack API with MongoDB GridFS

## Goal

Build a complete **File Uploader API** with a stunning frontend interface. The backend uses **Node.js + Express + Multer + MongoDB GridFS** to handle file uploads, storage, retrieval, and deletion. The frontend provides a premium, dark-themed drag-and-drop upload experience.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Node.js + Express.js |
| **File Handling** | Multer (multipart/form-data) |
| **Database** | MongoDB with GridFS (via `multer-gridfs-storage` + `gridfs-stream`) |
| **Frontend** | Vanilla HTML + CSS + JavaScript (premium dark UI) |
| **Validation** | Custom middleware for file type, size, and error handling |

---

## Proposed Architecture

```mermaid
graph LR
    Client["🌐 Frontend UI"] -->|POST /api/upload| Server["Express Server"]
    Server -->|Multer Middleware| GridFS["MongoDB GridFS"]
    Client -->|GET /api/files| Server
    Client -->|GET /api/files/:id| Server
    Server -->|Stream| GridFS
    Client -->|DELETE /api/files/:id| Server
    Server -->|Delete| GridFS
```

---

## Proposed Changes

### Backend — API Server

#### [NEW] `package.json`
- Project metadata and dependencies:
  - `express`, `mongoose`, `multer`, `multer-gridfs-storage`, `dotenv`, `cors`, `morgan`

#### [NEW] `.env`
- `MONGO_URI` — MongoDB connection string
- `PORT` — Server port (default 5000)

#### [NEW] `server.js`
- Express app setup with middleware (cors, morgan, json parser)
- MongoDB connection via Mongoose
- GridFS bucket initialization on connection open
- Mount routes from `/api`

#### [NEW] `config/db.js`
- MongoDB connection helper using Mongoose
- GridFSBucket initialization and export

#### [NEW] `middleware/upload.js`
- Multer middleware configured with `multer-gridfs-storage`
- File filter for allowed types (images, PDFs, docs, text, zip)
- File size limit (10MB default)
- Proper error handling for Multer-specific errors

#### [NEW] `middleware/errorHandler.js`
- Global error handling middleware
- Handles Multer errors (file too large, invalid type)
- Handles MongoDB errors
- Returns consistent JSON error responses

#### [NEW] `routes/fileRoutes.js`
- `POST /api/upload` — Upload single file
- `POST /api/upload/multiple` — Upload multiple files (up to 5)
- `GET /api/files` — List all files with metadata
- `GET /api/files/:id` — Get single file info
- `GET /api/files/download/:id` — Stream/download file
- `GET /api/files/image/:id` — Render image (for image files)
- `DELETE /api/files/:id` — Delete file from GridFS

#### [NEW] `controllers/fileController.js`
- Business logic for each route
- Proper validation (check file exists, valid ObjectId, etc.)
- GridFSBucket streaming for downloads
- Metadata extraction (filename, size, upload date, content type)

---

### Frontend — Premium Upload UI

#### [NEW] `public/index.html`
- Premium dark-themed single-page application
- Drag-and-drop upload zone with animated borders
- File list with preview thumbnails for images
- Upload progress bar with percentage
- File actions (download, delete, preview)
- Responsive glassmorphism design
- Toast notifications for success/error
- File type icons and badges
- Animated transitions and micro-interactions

---

## File Structure

```
project 2/
├── .env
├── .gitignore
├── package.json
├── server.js
├── config/
│   └── db.js
├── middleware/
│   ├── upload.js
│   └── errorHandler.js
├── routes/
│   └── fileRoutes.js
├── controllers/
│   └── fileController.js
└── public/
    └── index.html
```

---

## Key Design Decisions

> [!IMPORTANT]
> **GridFS vs Regular File Storage:** GridFS is used because it stores files directly in MongoDB, splitting them into chunks (255KB each). This means no external file system dependency, easy replication, and files larger than 16MB BSON limit can be stored.

> [!NOTE]
> **Multer-GridFS-Storage:** This package bridges Multer and GridFS, allowing seamless upload directly to MongoDB without touching the local filesystem.

---

## User Review Required

> [!IMPORTANT]
> **MongoDB Connection:** You'll need a MongoDB instance running. Options:
> 1. **Local MongoDB** — Install MongoDB Community locally
> 2. **MongoDB Atlas** (Free tier) — Cloud-hosted, no local install needed
> 
> Which do you prefer? The `.env` file will be configured accordingly.

> [!WARNING]
> **Dependencies:** This project requires `npm install` to set up Node.js packages. Make sure Node.js (v18+) is installed on your system.

---

## Verification Plan

### Automated Tests
- Test all API endpoints using the frontend UI
- Verify upload, list, download, and delete operations

### Manual Verification
1. Start server with `npm run dev`
2. Open `http://localhost:5000` in browser
3. Upload files via drag-and-drop and file picker
4. Verify files appear in the file list
5. Download a file and verify contents
6. Delete a file and verify removal
7. Test error cases (oversized file, invalid type)
