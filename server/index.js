import express from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// Load .env from this server folder, regardless of the terminal's working directory.
const SERVER_DIR = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(SERVER_DIR, '.env') });
const app = express();
const PORT = Number(process.env.API_PORT || 5000);
const ROOT = SERVER_DIR;
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const DB_FILE = path.join(ROOT, 'data', 'resources.json');
const RESULTS_FILE = path.join(ROOT, 'data', 'results.json');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

const readDB = () => { try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return []; } };
const writeDB = (rows) => fs.writeFileSync(DB_FILE, JSON.stringify(rows, null, 2));
const readResults = () => { try { return JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8')); } catch { return []; } };
const writeResults = (rows) => fs.writeFileSync(RESULTS_FILE, JSON.stringify(rows, null, 2));
const sessions = new Set();
const storage = multer.diskStorage({ destination: (_req, _file, cb) => cb(null, UPLOAD_DIR), filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`) });
const upload = multer({ storage, limits: { fileSize: Number(process.env.MAX_UPLOAD_MB || 20) * 1024 * 1024 }, fileFilter: (_req, file, cb) => { const ext = path.extname(file.originalname).toLowerCase(); const allowed = ['.pdf','.doc','.docx','.ppt','.pptx','.txt','.jpg','.jpeg','.png']; cb(allowed.includes(ext) ? null : new Error('Unsupported file type.'), allowed.includes(ext)); } });
const auth = (req, res, next) => { const token = req.headers.authorization?.replace(/^Bearer\s+/i, ''); if (!token || !sessions.has(token)) return res.status(401).json({ error: 'Admin login required.' }); next(); };

app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'VIET Campus Vault API' }));
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  const expectedUser = process.env.ADMIN_USERNAME || 'admin';
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedPass) return res.status(503).json({ error: 'Admin password is not configured. Set ADMIN_PASSWORD in server .env.' });
  if (username !== expectedUser || password !== expectedPass) return res.status(401).json({ error: 'Incorrect username or password.' });
  const token = crypto.randomBytes(32).toString('hex'); sessions.add(token); res.json({ token, username: expectedUser });
});
app.post('/api/admin/logout', auth, (req, res) => { const token = req.headers.authorization?.replace(/^Bearer\s+/i, ''); sessions.delete(token); res.json({ ok: true }); });
app.get('/api/resources', (_req, res) => res.json(readDB().map(({ storedName, ...publicRow }) => publicRow)));
app.get('/api/results', (_req, res) => res.json(readResults()));
app.post('/api/results', auth, (req, res) => {
  const { departmentCode, year, semester, regulation, title, url } = req.body || {};
  if (!departmentCode || !year || !semester || !title?.trim() || !url?.trim()) return res.status(400).json({ error: 'Complete all result link fields.' });
  let parsed; try { parsed = new URL(url.trim()); } catch { return res.status(400).json({ error: 'Enter a valid website URL.' }); }
  if (!['http:', 'https:'].includes(parsed.protocol)) return res.status(400).json({ error: 'Only http and https links are allowed.' });
  const row = { id: crypto.randomUUID(), departmentCode, year, semester, regulation: regulation || 'R23', title: title.trim(), url: parsed.toString(), createdAt: new Date().toISOString() };
  const rows = readResults(); rows.unshift(row); writeResults(rows); res.status(201).json(row);
});
app.delete('/api/results/:id', auth, (req, res) => { const rows = readResults(); const next = rows.filter((r) => r.id !== req.params.id); if (next.length === rows.length) return res.status(404).json({ error: 'Result link not found.' }); writeResults(next); res.json({ ok: true }); });
app.post('/api/resources', auth, upload.array('files', 10), (req, res) => {
  if (!req.files?.length) return res.status(400).json({ error: 'Choose at least one file first.' });
  const rows = req.files.map((file) => ({ id: crypto.randomUUID(), departmentCode: req.body.departmentCode, departmentName: req.body.departmentName, semester: req.body.semester, regulation: req.body.regulation || "R23", subject: req.body.subject || 'All subjects', type: req.body.type || 'Other', name: file.originalname, mimeType: file.mimetype, fileSize: `${(file.size / 1024).toFixed(1)} KB`, uploadedAt: new Date().toLocaleString(), storedName: file.filename }));
  const db = readDB(); db.unshift(...rows); writeDB(db); res.status(201).json(rows.map(({ storedName, ...publicRow }) => publicRow));
});
app.get('/api/files/:id/download', (req, res) => { const row = readDB().find((r) => r.id === req.params.id); if (!row) return res.status(404).json({ error: 'File not found.' }); const p = path.join(UPLOAD_DIR, row.storedName); if (!fs.existsSync(p)) return res.status(404).json({ error: 'File missing from server storage.' }); res.download(p, row.name); });
app.get('/api/files/:id/view', (req, res) => { const row = readDB().find((r) => r.id === req.params.id); if (!row) return res.status(404).json({ error: 'File not found.' }); const p = path.join(UPLOAD_DIR, row.storedName); if (!fs.existsSync(p)) return res.status(404).json({ error: 'File missing from server storage.' }); const ext = path.extname(row.name).toLowerCase(); const mime = row.mimeType || ({'.pdf':'application/pdf','.txt':'text/plain','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'}[ext] || 'application/octet-stream'); res.setHeader('Content-Type', mime); res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(row.name)}`); res.sendFile(p); });
app.delete('/api/resources/:id', auth, (req, res) => { const db = readDB(); const row = db.find((r) => r.id === req.params.id); if (!row) return res.status(404).json({ error: 'Resource not found.' }); const p = path.join(UPLOAD_DIR, row.storedName); try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {} writeDB(db.filter((r) => r.id !== req.params.id)); res.json({ ok: true }); });
const DIST = path.resolve('dist');
if (fs.existsSync(DIST)) { app.use(express.static(DIST)); app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html'))); }
app.use((err, _req, res, _next) => { console.error(err.message); res.status(err instanceof multer.MulterError ? 413 : 400).json({ error: err.message || 'Request failed.' }); });
app.listen(PORT, () => console.log(`Campus Vault API listening on http://localhost:${PORT}`));
