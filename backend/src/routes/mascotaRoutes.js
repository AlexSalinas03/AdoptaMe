const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/mascotaController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.param('id', validarId);

// Públicas: cualquiera puede ver el catálogo
router.get('/', ctrl.listar);
router.get('/:id', ctrl.obtener);

// Solo administradores
router.post('/', verificarToken, soloAdmin, ctrl.crear);
router.put('/:id', verificarToken, soloAdmin, ctrl.actualizar);
router.delete('/:id', verificarToken, soloAdmin, ctrl.eliminar);

module.exports = router;
