const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/ordensController');

router.get('/',    ctrl.listarOrdens);
router.post('/',   ctrl.criarOrdem);
router.get('/:id', ctrl.buscarOrdem);
router.put('/:id', ctrl.atualizarOrdem);
router.delete('/:id', ctrl.deletarOrdem);

router.post('/:id/pecas',              ctrl.adicionarPeca);
router.delete('/:id/pecas/:pecaId',    ctrl.removerPeca);

router.post('/:id/servicos',             ctrl.adicionarServico);
router.delete('/:id/servicos/:servicoId', ctrl.removerServico);

module.exports = router;
