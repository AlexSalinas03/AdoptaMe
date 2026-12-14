const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/solicitudController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.param('id', validarId);
router.use(verificarToken); // todo requiere sesión

router.get('/', ctrl.listar);
router.get('/:id', ctrl.obtener);
router.post('/', ctrl.crear);
router.put('/:id', ctrl.actualizar);                         // el dueño edita su solicitud pendiente
router.put('/:id/resolver', soloAdmin, ctrl.resolver);       // el admin aprueba o rechaza
router.delete('/:id', ctrl.eliminar);

module.exports = router;
