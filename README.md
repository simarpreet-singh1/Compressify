# Compressify

Compressify is a fast, minimal, privacy-first web application for compressing images and creating or extracting ZIP archives.

By default, **all processing runs directly in your browser** — files are never uploaded to a server. An optional FastAPI + Pillow backend is included in `backend/` if you want server-side optimization (including TIFF/ICO support, Lanczos resampling, progressive JPEGs, and optional EXIF retention).

## Features

- **Real image compression** for JPG, PNG, WebP, GIF, BMP, and AVIF (plus TIFF & ICO via the optional Pillow server)
  - Quality control (1–100%)
  - Real PNG palette quantization via `upng-js` (not a no-op Canvas re-encode)
  - Multi-step downsampling for sharp resized output
  - Resize by max width/height (with aspect ratio lock) or percentage scale
  - Convert between Original, WebP, JPEG (with configurable transparency background), and PNG
  - Option to keep the original file if compression produces a larger file
- **Before / after comparison modal** with draggable split slider, side-by-side view, transparency checkerboard toggle, dimensions, and exact size savings
- **Batch queue** with drag-and-drop multi-file upload, real-time status, live savings summary, retry on failure, individual downloads, and **Download all as ZIP**
- **ZIP Archive tools** powered by `JSZip`
  - **Create ZIP**: drag-and-drop files or add entire folders (preserving directory structure), configurable DEFLATE compression level (0–9), live progress bar, original vs ZIP size stats
  - **Extract ZIP**: inspect archive contents, search/filter files, select individual or multiple files to extract, Zip-Slip path sanitization, and extraction size safety limits
- **Validation & error handling** for unsupported types, empty files, oversized files, and invalid/corrupted archives

## Tech Stack

- **Frontend**: React 18, TypeScript, Tailwind CSS v4, Vite, JSZip, `upng-js`, `lucide-react`
- **Optional Backend**: FastAPI, Pillow, Uvicorn
- **Testing**: Vitest (frontend unit tests)

## Project Structure

```text
.
├── backend/                # Optional FastAPI + Pillow server
│   ├── .env.example
│   ├── main.py
│   └── requirements.txt
├── public/
│   └── favicon.svg
├── src/
│   ├── components/         # Modular React UI components
│   ├── config/             # Environment variable loader
│   ├── services/           # Image compression, Pillow client, JSZip services
│   ├── types/              # Strict TypeScript types
│   ├── utils/              # Formatting, validation, download helpers
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── tests/                  # Automated tests (Vitest)
├── .env.example
├── LICENSE
└── package.json
```

## Getting Started

### 1. Frontend (required)

Prerequisites: Node.js 18+ and npm.

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. Compressify works completely standalone with no backend running.

### 2. Build for Production

```bash
npm run typecheck
npm run build
npm run preview
```

### 3. Run Tests

```bash
npm test
```

### 4. Optional Pillow Backend

Only needed if you want to switch the processing engine from **Browser** to **Pillow**.

Prerequisites: Python 3.10+.

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

Once running, click **Check server** in the Compression Settings sidebar (or refresh the page) to enable the **Pillow** engine option.

## Environment Variables

Frontend (`.env`):

| Variable | Default | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | *(empty)* | Optional Pillow backend URL (e.g. `http://localhost:8000`). Empty keeps the app strictly client-side with zero network requests. |
| `VITE_MAX_IMAGE_SIZE_MB` | `50` | Max single image upload size (MB). |
| `VITE_MAX_ARCHIVE_SIZE_MB` | `200` | Max ZIP file size / single file added to ZIP (MB). |
| `VITE_MAX_EXTRACTED_SIZE_MB` | `300` | Safety cap on total extracted bytes (MB). |
| `VITE_MAX_BATCH_FILES` | `50` | Max images allowed in the compression queue at once. |

Backend (`backend/.env` or shell environment):

| Variable | Default | Description |
| --- | --- | --- |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed frontend origins (comma-separated). |
| `MAX_UPLOAD_MB` | `50` | Max accepted upload size per image request (MB). |

## License

Licensed under the [MIT License](LICENSE).
