"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const db_1 = require("../db");
const uuid_1 = require("uuid");
const router = (0, express_1.Router)();
// GET all projects
router.get('/', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const projects = await db.all('SELECT * FROM projects ORDER BY created_at DESC');
        res.json(projects);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET single project
router.get('/:id', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const project = await db.get('SELECT * FROM projects WHERE id = ?', [req.params.id]);
        if (!project) {
            return res.status(404).json({ error: 'Project not found' });
        }
        res.json(project);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// CREATE project
router.post('/', async (req, res) => {
    try {
        const { name, description, expected_input, expected_output } = req.body;
        if (!name) {
            return res.status(400).json({ error: 'Project name is required' });
        }
        const id = (0, uuid_1.v4)();
        const db = (0, db_1.getDb)();
        await db.run('INSERT INTO projects (id, name, description, expected_input, expected_output) VALUES (?, ?, ?, ?, ?)', [id, name, description || '', expected_input || '', expected_output || '']);
        const project = await db.get('SELECT * FROM projects WHERE id = ?', [id]);
        res.status(201).json(project);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// UPDATE project
router.put('/:id', async (req, res) => {
    try {
        const { name, description, expected_input, expected_output } = req.body;
        if (!name) {
            return res.status(400).json({ error: 'Project name is required' });
        }
        const db = (0, db_1.getDb)();
        const result = await db.run('UPDATE projects SET name = ?, description = ?, expected_input = ?, expected_output = ? WHERE id = ?', [name, description || '', expected_input || '', expected_output || '', req.params.id]);
        if (result.changes === 0) {
            return res.status(404).json({ error: 'Project not found' });
        }
        const project = await db.get('SELECT * FROM projects WHERE id = ?', [req.params.id]);
        res.json(project);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// TOGGLE project active state
router.put('/:id/toggle', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const project = await db.get('SELECT * FROM projects WHERE id = ?', [req.params.id]);
        if (!project) {
            return res.status(404).json({ error: 'Project not found' });
        }
        const newActive = project.active === 0 ? 1 : 0;
        await db.run('UPDATE projects SET active = ? WHERE id = ?', [newActive, req.params.id]);
        res.json({ id: req.params.id, active: newActive });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// DELETE project
router.delete('/:id', async (req, res) => {
    try {
        const db = (0, db_1.getDb)();
        const result = await db.run('DELETE FROM projects WHERE id = ?', [req.params.id]);
        if (result.changes === 0) {
            return res.status(404).json({ error: 'Project not found' });
        }
        res.json({ message: 'Project deleted successfully' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.default = router;
