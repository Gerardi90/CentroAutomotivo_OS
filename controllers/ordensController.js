const { getDB } = require('../database/db');

function gerarNumeroOS() {
  const db = getDB();
  const hoje = new Date();
  const ano  = hoje.getFullYear();
  const mes  = String(hoje.getMonth() + 1).padStart(2, '0');
  const prefixo = `OS-${ano}${mes}-`;

  const ultima = db
    .prepare(`SELECT numero FROM ordens_servico WHERE numero LIKE ? ORDER BY id DESC LIMIT 1`)
    .get(`${prefixo}%`);

  if (!ultima) return `${prefixo}0001`;
  const seq = parseInt(ultima.numero.replace(prefixo, ''), 10) + 1;
  return `${prefixo}${String(seq).padStart(4, '0')}`;
}

function calcularTotais(pecas, servicos) {
  const total_pecas    = pecas.reduce((a, p) => a + p.quantidade * p.valor_unitario, 0);
  const total_servicos = servicos.reduce((a, s) => a + s.valor, 0);
  return { total_pecas, total_servicos, total_geral: total_pecas + total_servicos };
}

// GET /api/ordens
const listarOrdens = (req, res) => {
  try {
    const db = getDB();
    const ordens = db.prepare(`
      SELECT
        o.*,
        COALESCE((SELECT SUM(p.quantidade * p.valor_unitario) FROM pecas p WHERE p.ordem_id = o.id), 0) AS total_pecas,
        COALESCE((SELECT SUM(s.valor) FROM servicos s WHERE s.ordem_id = o.id), 0) AS total_servicos
      FROM ordens_servico o
      ORDER BY o.created_at DESC
    `).all();

    res.json(
      ordens.map(o => ({
        ...o,
        id:             Number(o.id),
        total_pecas:    Number(o.total_pecas),
        total_servicos: Number(o.total_servicos),
        total_geral:    Number(o.total_pecas) + Number(o.total_servicos)
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/ordens/:id
const buscarOrdem = (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;

    const ordem = db.prepare(`SELECT * FROM ordens_servico WHERE id = ?`).get(Number(id));
    if (!ordem) return res.status(404).json({ error: 'Ordem não encontrada.' });

    const pecas    = db.prepare(`SELECT * FROM pecas    WHERE ordem_id = ? ORDER BY id`).all(Number(id));
    const servicos = db.prepare(`SELECT * FROM servicos WHERE ordem_id = ? ORDER BY id`).all(Number(id));

    res.json({
      ...ordem,
      id:     Number(ordem.id),
      pecas:    pecas.map(normalizeRow),
      servicos: servicos.map(normalizeRow),
      ...calcularTotais(pecas, servicos)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/ordens
const criarOrdem = (req, res) => {
  try {
    const db = getDB();
    const { cliente_nome, veiculo_modelo, veiculo_placa, data_abertura, descricao, status } = req.body;

    if (!cliente_nome?.trim())   return res.status(400).json({ error: 'Nome do cliente é obrigatório.' });
    if (!veiculo_modelo?.trim()) return res.status(400).json({ error: 'Modelo do veículo é obrigatório.' });
    if (!veiculo_placa?.trim())  return res.status(400).json({ error: 'Placa do veículo é obrigatória.' });
    if (!data_abertura)          return res.status(400).json({ error: 'Data de abertura é obrigatória.' });

    const placaNorm = veiculo_placa.trim().toUpperCase().replace(/[-\s]/g, '');
    if (!/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placaNorm)) {
      return res.status(400).json({ error: 'Placa inválida. Use o formato ABC-1234 (antiga) ou ABC1D23 (Mercosul).' });
    }

    const numero = gerarNumeroOS();
    const result = db.prepare(`
      INSERT INTO ordens_servico (numero, cliente_nome, veiculo_modelo, veiculo_placa, data_abertura, descricao, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(numero, cliente_nome.trim(), veiculo_modelo.trim(), placaNorm, data_abertura, descricao?.trim() || '', status || 'Aberta');

    const newId = Number(result.lastInsertRowid);
    const novaOrdem = db.prepare(`SELECT * FROM ordens_servico WHERE id = ?`).get(newId);
    res.status(201).json({ ...novaOrdem, id: newId, pecas: [], servicos: [], total_pecas: 0, total_servicos: 0, total_geral: 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// PUT /api/ordens/:id
const atualizarOrdem = (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;

    const ordem = db.prepare(`SELECT * FROM ordens_servico WHERE id = ?`).get(Number(id));
    if (!ordem) return res.status(404).json({ error: 'Ordem não encontrada.' });

    const {
      cliente_nome   = ordem.cliente_nome,
      veiculo_modelo = ordem.veiculo_modelo,
      veiculo_placa  = ordem.veiculo_placa,
      data_abertura  = ordem.data_abertura,
      descricao      = ordem.descricao,
      status         = ordem.status
    } = req.body;

    if (!cliente_nome?.trim())   return res.status(400).json({ error: 'Nome do cliente é obrigatório.' });
    if (!veiculo_modelo?.trim()) return res.status(400).json({ error: 'Modelo do veículo é obrigatório.' });
    if (!veiculo_placa?.trim())  return res.status(400).json({ error: 'Placa do veículo é obrigatória.' });

    const placaNorm = veiculo_placa.trim().toUpperCase().replace(/[-\s]/g, '');

    db.prepare(`
      UPDATE ordens_servico
      SET cliente_nome=?, veiculo_modelo=?, veiculo_placa=?, data_abertura=?, descricao=?, status=?
      WHERE id=?
    `).run(cliente_nome.trim(), veiculo_modelo.trim(), placaNorm, data_abertura, descricao?.trim() ?? '', status, Number(id));

    const pecas    = db.prepare(`SELECT * FROM pecas    WHERE ordem_id = ? ORDER BY id`).all(Number(id));
    const servicos = db.prepare(`SELECT * FROM servicos WHERE ordem_id = ? ORDER BY id`).all(Number(id));
    const updated  = db.prepare(`SELECT * FROM ordens_servico WHERE id = ?`).get(Number(id));

    res.json({
      ...updated,
      id:     Number(updated.id),
      pecas:    pecas.map(normalizeRow),
      servicos: servicos.map(normalizeRow),
      ...calcularTotais(pecas, servicos)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/ordens/:id
const deletarOrdem = (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;

    const ordem = db.prepare(`SELECT id FROM ordens_servico WHERE id = ?`).get(Number(id));
    if (!ordem) return res.status(404).json({ error: 'Ordem não encontrada.' });

    db.prepare(`DELETE FROM ordens_servico WHERE id = ?`).run(Number(id));
    res.json({ message: 'Ordem excluída com sucesso.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/ordens/:id/pecas
const adicionarPeca = (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { nome, quantidade, valor_unitario } = req.body;

    if (!nome?.trim())                                return res.status(400).json({ error: 'Nome da peça é obrigatório.' });
    if (!quantidade  || Number(quantidade)   <= 0)   return res.status(400).json({ error: 'Quantidade deve ser maior que zero.' });
    if (!valor_unitario || Number(valor_unitario) <= 0) return res.status(400).json({ error: 'Valor unitário deve ser maior que zero.' });

    const ordem = db.prepare(`SELECT id FROM ordens_servico WHERE id = ?`).get(Number(id));
    if (!ordem) return res.status(404).json({ error: 'Ordem não encontrada.' });

    const result = db.prepare(`INSERT INTO pecas (ordem_id, nome, quantidade, valor_unitario) VALUES (?, ?, ?, ?)`)
      .run(Number(id), nome.trim(), Number(quantidade), Number(valor_unitario));

    const peca = db.prepare(`SELECT * FROM pecas WHERE id = ?`).get(Number(result.lastInsertRowid));
    res.status(201).json(normalizeRow(peca));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/ordens/:id/pecas/:pecaId
const removerPeca = (req, res) => {
  try {
    const db = getDB();
    const { id, pecaId } = req.params;

    const peca = db.prepare(`SELECT id FROM pecas WHERE id = ? AND ordem_id = ?`).get(Number(pecaId), Number(id));
    if (!peca) return res.status(404).json({ error: 'Peça não encontrada.' });

    db.prepare(`DELETE FROM pecas WHERE id = ?`).run(Number(pecaId));
    res.json({ message: 'Peça removida com sucesso.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/ordens/:id/servicos
const adicionarServico = (req, res) => {
  try {
    const db = getDB();
    const { id } = req.params;
    const { descricao, valor } = req.body;

    if (!descricao?.trim())         return res.status(400).json({ error: 'Descrição do serviço é obrigatória.' });
    if (!valor || Number(valor) <= 0) return res.status(400).json({ error: 'Valor do serviço deve ser maior que zero.' });

    const ordem = db.prepare(`SELECT id FROM ordens_servico WHERE id = ?`).get(Number(id));
    if (!ordem) return res.status(404).json({ error: 'Ordem não encontrada.' });

    const result = db.prepare(`INSERT INTO servicos (ordem_id, descricao, valor) VALUES (?, ?, ?)`)
      .run(Number(id), descricao.trim(), Number(valor));

    const servico = db.prepare(`SELECT * FROM servicos WHERE id = ?`).get(Number(result.lastInsertRowid));
    res.status(201).json(normalizeRow(servico));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// DELETE /api/ordens/:id/servicos/:servicoId
const removerServico = (req, res) => {
  try {
    const db = getDB();
    const { id, servicoId } = req.params;

    const servico = db.prepare(`SELECT id FROM servicos WHERE id = ? AND ordem_id = ?`).get(Number(servicoId), Number(id));
    if (!servico) return res.status(404).json({ error: 'Serviço não encontrado.' });

    db.prepare(`DELETE FROM servicos WHERE id = ?`).run(Number(servicoId));
    res.json({ message: 'Serviço removido com sucesso.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Converts potential BigInt fields to Number so JSON serialization works
function normalizeRow(row) {
  if (!row) return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = typeof v === 'bigint' ? Number(v) : v;
  }
  return out;
}

module.exports = {
  listarOrdens,
  buscarOrdem,
  criarOrdem,
  atualizarOrdem,
  deletarOrdem,
  adicionarPeca,
  removerPeca,
  adicionarServico,
  removerServico
};
