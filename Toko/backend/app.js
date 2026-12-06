import cors from 'cors';
import express from 'express';

const app = express();

// Izinkan komunikasi beda port (CORS) - WAJIB diletakkan sebelum routes!
app.use(cors());
app.use(express.json());
// ... (kode routes app.use('/api/products', ...) biarkan seperti semula)