const express = require('express');
const router = express.Router();
const { registro, login, perfil, cambiarPassword } = require('../controllers/authController');
const { verificarToken } = require('../middlewares/auth');

router.post('/registro', registro);          // público
router.post('/login', login);                // público
router.get('/perfil', verificarToken, perfil); // requiere sesión
router.put('/password', verificarToken, cambiarPassword); // requiere sesión y la contraseña actual

module.exports = router;
