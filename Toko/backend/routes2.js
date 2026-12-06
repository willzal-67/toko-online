import express from 'express';

const router = express.Router();

router.get('/hello', (req, res) => {
    const { lang } = req.query;

    if (lang === 'id') {
        return res.send('Hai, Stranger!');
    }

    res.send('Hello Stranger')
});

router.get('/hello/:name', (req, res) => {
    const { name } = req.params;
    const { lang } = req.query;

    if (lang === 'id') {
        return res.send(`Hai, ${name}!`);
    }

    res.send(`Hello ${name}`)
});

export default router

