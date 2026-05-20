const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const DB_PATH = path.join(__dirname, 'centro_automotivo.db');
let db;

function getDB() {
  if (!db) {
    db = new DatabaseSync(DB_PATH);
    db.exec('PRAGMA journal_mode = WAL');
    db.exec('PRAGMA foreign_keys = ON');
  }
  return db;
}

function initDB() {
  const db = getDB();

  db.exec(`
    CREATE TABLE IF NOT EXISTS ordens_servico (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      numero           TEXT    UNIQUE NOT NULL,
      cliente_nome     TEXT    NOT NULL,
      veiculo_modelo   TEXT    NOT NULL,
      veiculo_placa    TEXT    NOT NULL,
      data_abertura    TEXT    NOT NULL,
      descricao        TEXT    DEFAULT '',
      status           TEXT    DEFAULT 'Aberta',
      created_at       DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS pecas (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      ordem_id       INTEGER NOT NULL,
      nome           TEXT    NOT NULL,
      quantidade     REAL    NOT NULL,
      valor_unitario REAL    NOT NULL,
      FOREIGN KEY (ordem_id) REFERENCES ordens_servico(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS servicos (
      id       INTEGER PRIMARY KEY AUTOINCREMENT,
      ordem_id INTEGER NOT NULL,
      descricao TEXT   NOT NULL,
      valor     REAL   NOT NULL,
      FOREIGN KEY (ordem_id) REFERENCES ordens_servico(id) ON DELETE CASCADE
    );
  `);

  console.log('Banco de dados inicializado com sucesso.');
}

module.exports = { getDB, initDB };
