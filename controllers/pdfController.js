const PDFDocument = require('pdfkit');
const { getDB } = require('../database/db');

const MARGIN = 50;
const PW     = 595.28; // A4 width
const CW     = PW - MARGIN * 2; // content width

function fmtMoney(v) {
  return 'R$ ' + Number(v || 0)
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function fmtDate(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

function drawHRule(doc, y, color = '#cccccc', w = 0.5) {
  doc.moveTo(MARGIN, y).lineTo(PW - MARGIN, y).strokeColor(color).lineWidth(w).stroke();
}

function sectionTitle(doc, title) {
  if (doc.y > 670) doc.addPage();
  doc.fontSize(11).font('Helvetica-Bold').fillColor('#1565c0').text(title.toUpperCase(), MARGIN, doc.y);
  const ly = doc.y + 2;
  drawHRule(doc, ly, '#1565c0', 1);
  doc.y = ly + 10;
}

// Column defs for parts table
const PC = { nome: MARGIN, qtd: MARGIN + 250, unit: MARGIN + 310, sub: MARGIN + 395 };

function pecaHeader(doc) {
  const y = doc.y;
  doc.fontSize(9).font('Helvetica-Bold').fillColor('#555');
  doc.text('PEÇA / DESCRIÇÃO', PC.nome, y, { width: 245 });
  doc.text('QTD',               PC.qtd,  y, { width: 55, align: 'center' });
  doc.text('VL. UNIT.',         PC.unit, y, { width: 80, align: 'right' });
  doc.text('SUBTOTAL',          PC.sub,  y, { width: PW - MARGIN - PC.sub, align: 'right' });
  doc.y = y + 14;
  drawHRule(doc, doc.y);
  doc.y += 6;
}

function pecaRow(doc, nome, qtd, unit, sub, bold = false) {
  if (doc.y > 700) doc.addPage();
  const y = doc.y;
  doc.fontSize(9).font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000');
  doc.text(nome, PC.nome, y, { width: 245 });
  doc.text(qtd,  PC.qtd,  y, { width: 55, align: 'center' });
  doc.text(unit, PC.unit, y, { width: 80, align: 'right' });
  doc.text(sub,  PC.sub,  y, { width: PW - MARGIN - PC.sub, align: 'right' });
  doc.y = y + 16;
}

// Column defs for services table
const SC = { desc: MARGIN, val: MARGIN + 390 };

function servicoHeader(doc) {
  const y = doc.y;
  doc.fontSize(9).font('Helvetica-Bold').fillColor('#555');
  doc.text('DESCRIÇÃO DO SERVIÇO', SC.desc, y, { width: 335 });
  doc.text('VALOR', SC.val, y, { width: PW - MARGIN - SC.val, align: 'right' });
  doc.y = y + 14;
  drawHRule(doc, doc.y);
  doc.y += 6;
}

function servicoRow(doc, desc, val, bold = false) {
  if (doc.y > 700) doc.addPage();
  const y = doc.y;
  doc.fontSize(9).font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000');
  doc.text(desc, SC.desc, y, { width: 335 });
  doc.text(val,  SC.val,  y, { width: PW - MARGIN - SC.val, align: 'right' });
  doc.y = y + 16;
}

function normalizeNum(v) { return typeof v === 'bigint' ? Number(v) : Number(v || 0); }

// GET /api/pdf/:id
const gerarPDF = (req, res) => {
  try {
    const db = getDB();
    const id = Number(req.params.id);

    const ordem = db.prepare(`SELECT * FROM ordens_servico WHERE id = ?`).get(id);
    if (!ordem) return res.status(404).json({ error: 'Ordem não encontrada.' });

    const pecas    = db.prepare(`SELECT * FROM pecas    WHERE ordem_id = ? ORDER BY id`).all(id);
    const servicos = db.prepare(`SELECT * FROM servicos WHERE ordem_id = ? ORDER BY id`).all(id);

    const total_pecas    = pecas.reduce((a, p) => a + normalizeNum(p.quantidade) * normalizeNum(p.valor_unitario), 0);
    const total_servicos = servicos.reduce((a, s) => a + normalizeNum(s.valor), 0);
    const total_geral    = total_pecas + total_servicos;

    const doc = new PDFDocument({ margin: MARGIN, size: 'A4' });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="OS-${ordem.numero}.pdf"`);
    doc.pipe(res);

    // ── HEADER ──────────────────────────────────────────────────
    doc.fontSize(22).font('Helvetica-Bold').fillColor('#0d47a1')
       .text('CENTRO AUTOMOTIVO', MARGIN, MARGIN, { align: 'center' });
    doc.moveDown(0.2);
    doc.fontSize(11).font('Helvetica').fillColor('#555')
       .text('Ordem de Serviço', { align: 'center' });
    doc.moveDown(0.6);
    drawHRule(doc, doc.y, '#0d47a1', 1.5);
    doc.y += 12;

    // Número + Status
    const STATUS_COLORS = {
      'Aberta':       '#1565c0',
      'Em andamento': '#e65100',
      'Concluída':    '#2e7d32',
      'Cancelada':    '#b71c1c'
    };
    const statusColor = STATUS_COLORS[ordem.status] || '#555';

    const numY = doc.y;
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#000').text(`Nº ${ordem.numero}`, MARGIN, numY);
    doc.fontSize(11).font('Helvetica-Bold').fillColor(statusColor)
       .text(`● ${ordem.status}`, MARGIN, numY, { align: 'right' });
    doc.y = numY + 22;
    drawHRule(doc, doc.y);
    doc.y += 14;

    // ── DADOS DO CLIENTE ────────────────────────────────────────
    sectionTitle(doc, 'Dados do Cliente');

    const cY = doc.y;
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#555').text('Cliente:', MARGIN, cY, { width: 80 });
    doc.font('Helvetica').fillColor('#000').text(String(ordem.cliente_nome), MARGIN + 82, cY, { width: 280 });

    doc.font('Helvetica-Bold').fillColor('#555').text('Abertura:', MARGIN + 380, cY, { width: 80 });
    doc.font('Helvetica').fillColor('#000').text(fmtDate(String(ordem.data_abertura)), MARGIN + 462, cY, { width: 90 });

    doc.y = cY + 18;

    // ── DADOS DO VEÍCULO ────────────────────────────────────────
    sectionTitle(doc, 'Dados do Veículo');

    const vY = doc.y;
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#555').text('Modelo:', MARGIN, vY, { width: 80 });
    doc.font('Helvetica').fillColor('#000').text(String(ordem.veiculo_modelo), MARGIN + 82, vY, { width: 260 });

    doc.font('Helvetica-Bold').fillColor('#555').text('Placa:', MARGIN + 360, vY, { width: 60 });
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#000')
       .text(String(ordem.veiculo_placa), MARGIN + 422, vY - 1, { width: 130 });

    doc.y = vY + 22;

    // ── DESCRIÇÃO ───────────────────────────────────────────────
    if (String(ordem.descricao || '').trim()) {
      sectionTitle(doc, 'Descrição do Serviço');
      doc.fontSize(10).font('Helvetica').fillColor('#333')
         .text(String(ordem.descricao), MARGIN, doc.y, { width: CW, align: 'justify' });
      doc.moveDown(0.8);
    }

    // ── PEÇAS ───────────────────────────────────────────────────
    sectionTitle(doc, 'Peças Utilizadas');

    if (pecas.length > 0) {
      pecaHeader(doc);
      pecas.forEach(p => {
        const qtd = normalizeNum(p.quantidade);
        const uni = normalizeNum(p.valor_unitario);
        pecaRow(doc,
          String(p.nome),
          qtd % 1 === 0 ? String(qtd) : qtd.toFixed(2),
          fmtMoney(uni),
          fmtMoney(qtd * uni)
        );
      });
      drawHRule(doc, doc.y);
      doc.y += 6;
      pecaRow(doc, 'TOTAL PEÇAS', '', '', fmtMoney(total_pecas), true);
    } else {
      doc.fontSize(9).font('Helvetica').fillColor('#aaa').text('Nenhuma peça cadastrada.', MARGIN, doc.y);
      doc.moveDown(0.6);
    }

    doc.moveDown(0.8);

    // ── SERVIÇOS ────────────────────────────────────────────────
    sectionTitle(doc, 'Serviços / Mão de Obra');

    if (servicos.length > 0) {
      servicoHeader(doc);
      servicos.forEach(s => servicoRow(doc, String(s.descricao), fmtMoney(normalizeNum(s.valor))));
      drawHRule(doc, doc.y);
      doc.y += 6;
      servicoRow(doc, 'TOTAL MÃO DE OBRA', fmtMoney(total_servicos), true);
    } else {
      doc.fontSize(9).font('Helvetica').fillColor('#aaa').text('Nenhum serviço cadastrado.', MARGIN, doc.y);
      doc.moveDown(0.6);
    }

    doc.moveDown(1);

    // ── TOTAL GERAL ─────────────────────────────────────────────
    drawHRule(doc, doc.y, '#0d47a1', 1.5);
    doc.y += 10;
    doc.fontSize(15).font('Helvetica-Bold').fillColor('#0d47a1')
       .text(`VALOR TOTAL: ${fmtMoney(total_geral)}`, MARGIN, doc.y, { align: 'right' });
    doc.moveDown(3);

    // ── RODAPÉ ──────────────────────────────────────────────────
    drawHRule(doc, doc.y, '#ccc');
    doc.y += 8;
    doc.fontSize(8).font('Helvetica').fillColor('#aaa')
       .text(
         `Documento gerado em ${new Date().toLocaleString('pt-BR')}   ·   ${ordem.numero}`,
         MARGIN, doc.y, { align: 'center', width: CW }
       );

    doc.end();
  } catch (err) {
    if (!res.headersSent) res.status(500).json({ error: err.message });
  }
};

module.exports = { gerarPDF };
