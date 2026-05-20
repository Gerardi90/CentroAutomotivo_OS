const express = require('express');
const cors    = require('cors');
const path    = require('path');
const { initDB } = require('./database/db');

const ordensRoutes = require('./routes/ordens');
const pdfRoutes    = require('./routes/pdf');

const app  = express();
const PORT = process.env.PORT || 3000;

initDB();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/ordens', ordensRoutes);
app.use('/api/pdf',    pdfRoutes);

// SPA fallback
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n  Centro Automotivo OS rodando em: http://localhost:${PORT}\n`);
});
