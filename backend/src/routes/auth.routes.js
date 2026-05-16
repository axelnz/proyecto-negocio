const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { protect } = require('../middlewares/auth.middleware');
const rateLimit = require('express-rate-limit');

// Rate limiting específico para intentos de login
const loginLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hora
    max: 5, // Limita cada IP a 5 peticiones de login por hora
    message: { success: false, error: 'Demasiados intentos de inicio de sesión desde esta IP, por favor intente de nuevo después de una hora.' },
    standardHeaders: true,
    legacyHeaders: false,
});

// Rutas Públicas de Auth
router.post('/login', loginLimiter, authController.login);

// Rutas Protegidas de Auth (requieren Token)
router.get('/me', protect, authController.getMe);

module.exports = router;
