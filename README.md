# ☁️ CloudBox — Premium File Storage

A secure, modern, and feature-rich cloud file storage application built with **Node.js**, **Express**, and **MongoDB GridFS**. Upload, manage, preview, and download your files with a gorgeous dark-themed dashboard.

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue)

---

## ✨ Features

- **🔐 JWT Authentication** — Secure user registration & login with hashed passwords (bcrypt)
- **📁 Multi-File Upload** — Drag & drop or click to upload multiple files at once
- **🖼️ Image Compression** — Automatic image optimization using Sharp (resize + compress)
- **🔍 Search & Filter** — Real-time file search with type-based filtering (Images, Docs, Videos, Audio)
- **👁️ File Preview** — In-browser preview for images, videos, audio, PDFs, and text files
- **📊 Storage Analytics** — Visual dashboard showing storage usage and file type breakdown
- **🛡️ Security** — Rate limiting, magic-number file validation, protected API routes
- **👤 User Profile** — Click your avatar to view account details
- **📱 Responsive Design** — Glassmorphism UI that works on all screen sizes

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB Atlas (GridFS for file storage) |
| **Auth** | JWT, bcryptjs |
| **File Processing** | Multer, Sharp, file-type |
| **Frontend** | Vanilla HTML/CSS/JS |
| **Design** | Glassmorphism, Outfit & Plus Jakarta Sans fonts |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18+ installed — [Download](https://nodejs.org/)
- **MongoDB Atlas** account (free tier works) — [Sign Up](https://www.mongodb.com/atlas)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/cloudbox.git
   cd cloudbox
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Create `.env` file** in the root directory
   ```env
   MONGO_URI=your_mongodb_atlas_connection_string
   PORT=5000
   MAX_FILE_SIZE=10485760
   JWT_SECRET=your_secret_key_here
   JWT_EXPIRES_IN=7d
   ```

4. **Start the server**
   ```bash
   npm start
   ```

5. **Open in browser**
   ```
   http://localhost:5000
   ```

---

## 📂 Project Structure

```
cloudbox/
├── config/
│   └── db.js              # MongoDB connection
├── controllers/
│   ├── authController.js   # Register, Login, Profile
│   └── fileController.js   # Upload, Download, Delete, List
├── middleware/
│   ├── auth.js             # JWT token verification
│   ├── errorHandler.js     # Global error handling
│   ├── imageProcessor.js   # Image compression (Sharp)
│   └── upload.js           # Multer + file validation
├── models/
│   └── User.js             # User schema (Mongoose)
├── routes/
│   ├── authRoutes.js       # Auth API routes
│   └── fileRoutes.js       # File API routes
├── public/
│   ├── index.html          # Main dashboard
│   └── login.html          # Login/Register page
├── server.js               # Express app entry point
├── .env                    # Environment variables (not in git)
├── .gitignore
├── package.json
└── README.md
```

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `POST` | `/api/auth/register` | Register new user | ❌ |
| `POST` | `/api/auth/login` | Login & get token | ❌ |
| `GET` | `/api/auth/profile` | Get user profile | ✅ |

### Files
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| `GET` | `/api/files` | List all files (search, filter, sort) | ❌ |
| `POST` | `/api/files/upload` | Upload single file | ✅ |
| `POST` | `/api/files/upload-multiple` | Upload multiple files | ✅ |
| `GET` | `/api/files/:id` | Download/stream a file | ❌ |
| `DELETE` | `/api/files/:id` | Delete a file | ✅ |

---

## 🔒 Security Features

- **Password Hashing** — bcrypt with salt rounds
- **JWT Tokens** — Secure session management (7-day expiry)
- **Rate Limiting** — 100 requests per 15 minutes (API), 10 uploads per minute
- **File Validation** — Magic number verification (not just extension-based)
- **Protected Routes** — Upload and delete require authentication

---

## 📸 Screenshots

> _Add screenshots of your running application here_

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License.

---

## 👨‍💻 Author

**Rishav** — Built as part of a Virtual Internship Program

---

> ⭐ If you found this project helpful, give it a star on GitHub!
