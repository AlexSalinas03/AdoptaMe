const express = require('express');
const router = express.Router();
const { registro, login, perfil } = require('../controllers/authController');
const { verificarToken } = require('../middlewares/auth');

router.post('/registro', registro);          // público
router.post('/login', login);                // público
router.get('/perfil', verificarToken, perfil); // requiere sesión

module.exports = router;
