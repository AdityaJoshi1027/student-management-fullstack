const express = require('express');
const controller = require('../controllers/studentController');

const router = express.Router();

// Wrap an async handler so a rejected promise reaches the error middleware.
// Express 4 does not do this automatically.
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// GET /api/students            -> list all
// GET /api/students?search=abc -> search name, roll number or email
router.get('/', wrap(controller.list));

// GET /api/students/:id
router.get('/:id', wrap(controller.getOne));

// POST /api/students
router.post('/', wrap(controller.create));

// PUT /api/students/:id
router.put('/:id', wrap(controller.update));

// DELETE /api/students/:id
router.delete('/:id', wrap(controller.remove));

module.exports = router;
