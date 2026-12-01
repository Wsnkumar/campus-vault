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
const STUDENTS_FILE = path.join(ROOT, 'data', 'students.json');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

const readDB = () => { try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return []; } };
const readStudents = () => { try { return JSON.parse(fs.readFileSync(STUDENTS_FILE, 'utf8')); } catch { return []; } };
const writeStudents = (rows) => fs.writeFileSync(STUDENTS_FILE, JSON.stringify(rows, null, 2));
const studentSessions = new Map();
const hashPassword = (password, salt = crypto.randomBytes(16).toString('hex')) => ({ salt, hash: crypto.scryptSync(password, salt, 64).toString('hex') });
const verifyPassword = (password, record) => { try { const actual = crypto.scryptSync(password, record.salt, 64); return crypto.timingSafeEqual(actual, Buffer.from(record.hash, 'hex')); } catch { return false; } };
const writeDB = (rows) => fs.writeFileSync(DB_FILE, JSON.stringify(rows, null, 2));
const sessions = new Set();
const storage = multer.diskStorage({ destination: (_req, _file, cb) => cb(null, UPLOAD_DIR), filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`) });
const upload = multer({ storage, limits: { fileSize: Number(process.env.MAX_UPLOAD_MB || 20) * 1024 * 1024 }, fileFilter: (_req, file, cb) => { const ext = path.extname(file.originalname).toLowerCase(); const allowed = ['.pdf','.doc','.docx','.ppt','.pptx','.txt','.jpg','.jpeg','.png']; cb(allowed.includes(ext) ? null : new Error('Unsupported file type.'), allowed.includes(ext)); } });
const auth = (req, res, next) => { const token = req.headers.authorization?.replace(/^Bearer\s+/i, ''); if (!token || !sessions.has(token)) return res.status(401).json({ error: 'Admin login required.' }); next(); };

app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'Campus Vault API' }));
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  const expectedUser = process.env.ADMIN_USERNAME || 'admin';
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedPass) return res.status(503).json({ error: 'Admin password is not configured. Set ADMIN_PASSWORD in server .env.' });
  if (username !== expectedUser || password !== expectedPass) return res.status(401).json({ error: 'Incorrect username or password.' });
  const token = crypto.randomBytes(32).toString('hex'); sessions.add(token); res.json({ token, username: expectedUser });
});
app.post('/api/admin/logout', auth, (req, res) => { const token = req.headers.authorization?.replace(/^Bearer\s+/i, ''); sessions.delete(token); res.json({ ok: true }); });
app.post('/api/student/register', (req, res) => {
  const { fullName, rollNumber, email, departmentCode, password } = req.body || {};
  if (!fullName?.trim() || !rollNumber?.trim() || !email?.trim() || !departmentCode || !password) return res.status(400).json({ error: 'Please fill all registration fields.' });
  if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
  const students = readStudents(); const normalizedEmail = String(email).trim().toLowerCase(); const normalizedRoll = String(rollNumber).trim().toLowerCase();
  if (students.some(s => s.email === normalizedEmail || s.rollNumber.toLowerCase() === normalizedRoll)) return res.status(409).json({ error: 'Email or roll number is already registered.' });
  const credential = hashPassword(password); const student = { id: crypto.randomUUID(), fullName: String(fullName).trim(), rollNumber: String(rollNumber).trim(), email: normalizedEmail, departmentCode: String(departmentCode), createdAt: new Date().toISOString(), ...credential };
  students.push(student); writeStudents(students); const token = crypto.randomBytes(32).toString('hex'); studentSessions.set(token, student.id); const { salt, hash, ...profile } = student; res.status(201).json({ token, student: profile });
});
app.post('/api/student/login', (req, res) => {
  const { emailOrRoll, password } = req.body || {}; if (!emailOrRoll || !password) return res.status(400).json({ error: 'Enter email/roll number and password.' });
  const value = String(emailOrRoll).trim().toLowerCase(); const student = readStudents().find(s => s.email === value || s.rollNumber.toLowerCase() === value);
  if (!student || !verifyPassword(password, student)) return res.status(401).json({ error: 'Invalid student login details.' });
  const token = crypto.randomBytes(32).toString('hex'); studentSessions.set(token, student.id); const { salt, hash, ...profile } = student; res.json({ token, student: profile });
});
app.get('/api/student/me', (req, res) => { const token = req.headers.authorization?.replace(/^Bearer\s+/i, ''); const id = token && studentSessions.get(token); if (!id) return res.status(401).json({ error: 'Student login required.' }); const student = readStudents().find(s => s.id === id); if (!student) return res.status(401).json({ error: 'Student account not found.' }); const { salt, hash, ...profile } = student; res.json(profile); });
app.post('/api/student/logout', (req, res) => { const token = req.headers.authorization?.replace(/^Bearer\s+/i, ''); if (token) studentSessions.delete(token); res.json({ ok: true }); });
app.get('/api/resources', (_req, res) => res.json(readDB().map(({ storedName, ...publicRow }) => publicRow)));
app.post('/api/resources', auth, upload.array('files', 10), (req, res) => {
  if (!req.files?.length) return res.status(400).json({ error: 'Choose at least one file first.' });
  const rows = req.files.map((file) => ({ id: crypto.randomUUID(), departmentCode: req.body.departmentCode, departmentName: req.body.departmentName, semester: req.body.semester, subject: req.body.subject || 'All subjects', type: req.body.type || 'Other', name: file.originalname, fileSize: `${(file.size / 1024).toFixed(1)} KB`, uploadedAt: new Date().toLocaleString(), storedName: file.filename }));
  const db = readDB(); db.unshift(...rows); writeDB(db); res.status(201).json(rows.map(({ storedName, ...publicRow }) => publicRow));
});
app.get('/api/files/:id/download', (req, res) => { const row = readDB().find((r) => r.id === req.params.id); if (!row) return res.status(404).json({ error: 'File not found.' }); const p = path.join(UPLOAD_DIR, row.storedName); if (!fs.existsSync(p)) return res.status(404).json({ error: 'File missing from server storage.' }); res.download(p, row.name); });
app.delete('/api/resources/:id', auth, (req, res) => { const db = readDB(); const row = db.find((r) => r.id === req.params.id); if (!row) return res.status(404).json({ error: 'Resource not found.' }); const p = path.join(UPLOAD_DIR, row.storedName); try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {} writeDB(db.filter((r) => r.id !== req.params.id)); res.json({ ok: true }); });
app.post('/api/ai/chat', async (req, res) => {
  const { question, department, semester, subject, history = [] } = req.body || {};
  if (!question?.trim()) return res.status(400).json({ error: 'Please enter a question.' });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'AI is not configured. Add GEMINI_API_KEY in server .env.' });
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const context = [department && `Department: ${department}`, semester && `Semester: ${semester}`, subject && `Subject: ${subject}`].filter(Boolean).join('\n');
  const systemText = `You are Campus Vault, a student study assistant. Explain in clear, simple language, use examples, and format exam answers when asked. If context is supplied, prioritize it and say when information is not included rather than inventing syllabus facts.\n${context}`;
  const recent = Array.isArray(history) ? history.slice(-8).map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.text || '').slice(0, 4000) }] })) : [];
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: systemText }] }, contents: [...recent, { role: 'user', parts: [{ text: question }] }], generationConfig: { temperature: 0.45, maxOutputTokens: 1500 } }) });
    const data = await response.json(); if (!response.ok) return res.status(response.status).json({ error: data?.error?.message || 'AI request failed.' });
    const answer = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim(); if (!answer) return res.status(502).json({ error: 'AI returned an empty answer. Try again.' }); res.json({ answer, model });
  } catch (error) { res.status(502).json({ error: `AI connection failed: ${error.message}` }); }
});
const DIST = path.resolve('dist');
if (fs.existsSync(DIST)) { app.use(express.static(DIST)); app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html'))); }
app.use((err, _req, res, _next) => { console.error(err.message); res.status(err instanceof multer.MulterError ? 413 : 400).json({ error: err.message || 'Request failed.' }); });
app.listen(PORT, () => console.log(`Campus Vault API listening on http://localhost:${PORT}`));
