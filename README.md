# Centro Automotivo — Sistema de Ordens de Serviço

Sistema web completo para gerenciamento de ordens de serviço de um centro automotivo.

## Funcionalidades

- **Criar Ordem de Serviço** com número gerado automaticamente (ex: `OS-202604-0001`)
- **Dados completos**: cliente, veículo (modelo + placa), data de abertura, status, descrição
- **Adicionar peças** com nome, quantidade e valor unitário — subtotal calculado automaticamente
- **Adicionar serviços** de mão de obra com descrição e valor
- **Totais automáticos**: total peças, total mão de obra e valor total
- **Listar** todas as ordens com filtro por status e busca por cliente/placa/número
- **Visualizar detalhes** completos de cada ordem
- **Editar** dados da ordem (cliente, veículo, status, descrição)
- **Excluir** ordem de serviço
- **Gerar PDF** da OS com layout profissional (pronto para impressão)

## Requisitos

- **Node.js 22 ou superior** (o módulo `node:sqlite` é embutido no Node.js 22+)
  - Testado com Node.js v24
  - **Não requer** nenhum compilador C++

## Instalação e Execução

```bash
# 1. Entrar na pasta do projeto
cd CentroAutomotivo_OS

# 2. Instalar dependências
npm install

# 3. Iniciar o servidor
npm start
```

Acesse no navegador: **http://localhost:3000**

### Modo desenvolvimento (reinicia ao salvar arquivos)

```bash
npm run dev
```

## Estrutura do Projeto

```
CentroAutomotivo_OS/
├── server.js                    # Servidor Express (entry point)
├── package.json
├── database/
│   └── db.js                    # Inicialização do banco SQLite
├── controllers/
│   ├── ordensController.js      # Lógica de negócio das ordens
│   └── pdfController.js         # Geração de PDF com PDFKit
├── routes/
│   ├── ordens.js                # Rotas REST da API
│   └── pdf.js                   # Rota de geração de PDF
└── public/                      # Frontend SPA
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

## API REST

| Método | Rota                                 | Descrição                    |
|--------|--------------------------------------|------------------------------|
| GET    | `/api/ordens`                        | Listar todas as OS           |
| POST   | `/api/ordens`                        | Criar nova OS                |
| GET    | `/api/ordens/:id`                    | Buscar detalhes de uma OS    |
| PUT    | `/api/ordens/:id`                    | Atualizar OS                 |
| DELETE | `/api/ordens/:id`                    | Excluir OS                   |
| POST   | `/api/ordens/:id/pecas`              | Adicionar peça               |
| DELETE | `/api/ordens/:id/pecas/:pecaId`      | Remover peça                 |
| POST   | `/api/ordens/:id/servicos`           | Adicionar serviço            |
| DELETE | `/api/ordens/:id/servicos/:servicoId`| Remover serviço              |
| GET    | `/api/pdf/:id`                       | Gerar PDF da OS              |

## Banco de Dados

Utiliza **SQLite embutido no Node.js** (`node:sqlite`) — sem instalação adicional.

O arquivo `database/centro_automotivo.db` é criado automaticamente na primeira execução.

## Porta padrão

O servidor roda na porta **3000**. Para mudar, defina a variável de ambiente:

```bash
PORT=8080 npm start
```
