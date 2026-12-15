const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/mensajeController');
const { verificarToken } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.param('id', validarId);
router.use(verificarToken); // todo requiere sesión

router.get('/no-leidos', ctrl.noLeidos);
router.get('/solicitud/:id', ctrl.listar);
router.post('/solicitud/:id', ctrl.crear);

module.exports = router;
