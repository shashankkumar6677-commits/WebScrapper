# Web Scrapper MERN Application

Full-stack Web Scraper application built with **MongoDB, Express.js, React.js, and Node.js (MERN)** for CSE 3395 (Web Application Projects with React).

## Features

- **Database Connectivity & Validation**: Connects Express to MongoDB (`webscraper` database) via Mongoose with validated `User` and `ScrapedData` (`scraped_data` collection) schemas.
- **Authentication**: JWT-based user registration, login, and protected API routes using `bcryptjs` password hashing.
- **Web Scraping**: Extracts page `<title>`, meta description, `h1`–`h3` headings, resolved links, image sources, and text preview using `axios` and `cheerio`, with SSRF URL validation.
- **CRUD Operations**: Insert scraped records (`POST /api/scrape`), retrieve and search saved records (`GET /api/scrape`, `GET /api/scrape/:id`), and delete records (`DELETE /api/scrape/:id`).
- **React Frontend**: Login/Register pages, URL scraper form, live summary stats, saved records list with search filter, full inspection modal, and JSON export.

## Local Setup

### 1. Backend (`server/`)

```powershell
cd server
copy .env.example .env
npm install
npm run dev
```

Default `server/.env`:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/webscraper
JWT_SECRET=your_jwt_secret
CORS_ORIGIN=http://localhost:5173
```

### 2. Frontend (`client/`)

```powershell
cd client
copy .env.example .env
npm install
npm run dev
```

Default `client/.env`:
```env
VITE_API_BASE_URL=http://localhost:5000
```

### 3. Run Automated Tests

```powershell
cd server
npm test
```

## Cloud Deployment

1. **MongoDB Atlas**:
   - Create an M0 cluster and database named `webscraper`.
   - Add a database user and allow network access (`0.0.0.0/0` for Render).
   - Copy the connection string: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/webscraper?retryWrites=true&w=majority`.
2. **Backend on Render**:
   - Deploy `server/` as a Web Service (or use `render.yaml`).
   - Set `MONGODB_URI`, `JWT_SECRET`, and `CORS_ORIGIN` (your deployed frontend URL).
3. **Frontend on Vercel / Render Static Site**:
   - Deploy `client/` with build command `npm run build` and output directory `dist`.
   - Set `VITE_API_BASE_URL` to your deployed Render backend URL.

