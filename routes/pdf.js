const express = require('express');
const router = express.Router();
const { gerarPDF } = require('../controllers/pdfController');

router.get('/:id', gerarPDF);

module.exports = router;
