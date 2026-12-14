const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/usuarioController');
const { verificarToken, soloAdmin } = require('../middlewares/auth');
const validarId = require('../middlewares/validarId');

router.param('id', validarId);   // valida el :id en todas las rutas que lo usen
router.use(verificarToken);      // todo lo de usuarios requiere sesión

router.get('/', soloAdmin, ctrl.listar);
router.get('/:id', soloAdmin, ctrl.obtener);
router.put('/:id', ctrl.actualizar);          // admin o el mismo usuario (se valida en el controlador)
router.delete('/:id', soloAdmin, ctrl.eliminar);

module.exports = router;
