import express from 'express';

const router = express.Router();

router.get('/', (_, res) => {
    res.send('Homepage');
});

router.get('/about', (_, res) => {
    res.send('About Page');
});

router.all('/', (_, res) => {
    res.status(405).send('Halaman tidak dapat diakses dengan method tersebut');
});

router.use((_, res) => {
    res.send('Halaman Tidak Ditemukan');
});

export default router

