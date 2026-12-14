const express = require('express');
const router = express.Router();
const { resumen } = require('../controllers/estadisticasController');

router.get('/', resumen); // público (solo son conteos)

module.exports = router;
