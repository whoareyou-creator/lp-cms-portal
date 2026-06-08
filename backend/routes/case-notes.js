/**
 * Case Notes Management
 * Handles notes, updates, and comments on cases
 */

const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const db = require('../db');
const { authMiddleware } = require('../middleware/auth');

/**
 * Middleware to verify authentication
 */
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

/**
 * GET /api/case-notes - Get all case notes
 */
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { case_id, caseId } = req.query;
    let query = 'SELECT * FROM case_notes';
    const params = [];

    if (case_id || caseId) {
      query += ' WHERE case_id = ?';
      params.push(case_id || caseId);
    }

    query += ' ORDER BY created_at DESC LIMIT 100';
    const result = await db.query(query, params);
    res.json({
      success: true,
      notes: result.rows || []
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Failed to fetch notes' });
  }
});

/**
 * POST /api/case-notes - Add note to case
 */
router.post('/', authMiddleware, async (req, res) => {
  const { caseId, case_id, content, noteType, note_type, severity = 'normal' } = req.body;
  const resolvedCaseId = caseId || case_id;
  const resolvedNoteType = noteType || note_type || 'update';

  if (!resolvedCaseId || !content) {
    return res.status(400).json({ error: 'caseId and content required' });
  }

  try {
    const result = await db.run(
      `INSERT INTO case_notes (case_id, content, note_type, severity, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
      [resolvedCaseId, content, resolvedNoteType, severity, req.user.id]
    );

    res.json({
      success: true,
      noteId: result.lastID,
      message: 'Note added successfully'
    });
  } catch (err) {
    console.error('Error creating note:', err);
    res.status(500).json({ error: 'Failed to create note' });
  }
});

/**
 * GET /api/case-notes/:caseId - Get all notes for a case
 */
router.get('/:caseId', authMiddleware, async (req, res) => {
  const { limit = 50, offset = 0, type } = req.query;

  try {
    const schemaResult = await db.query("PRAGMA table_info(case_notes)");
    const schemaColumns = (schemaResult.rows || []).map((col) => col.name);
    const hasCreatedBy = schemaColumns.includes('created_by');

    let query;
    if (hasCreatedBy) {
      query = `
        SELECT cn.*, u.username, u.first_name, u.last_name
        FROM case_notes cn
        LEFT JOIN users u ON cn.created_by = u.id
        WHERE cn.case_id = ?
      `;
    } else {
      query = `
        SELECT cn.*
        FROM case_notes cn
        WHERE cn.case_id = ?
      `;
    }

    const params = [req.params.caseId];

    if (type) {
      query += ' AND cn.note_type = ?';
      params.push(type);
    }

    query += ' ORDER BY cn.created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const result = await db.query(query, params);

    let countQuery = 'SELECT COUNT(*) as total FROM case_notes WHERE case_id = ?';
    const countParams = [req.params.caseId];

    if (type) {
      countQuery += ' AND note_type = ?';
      countParams.push(type);
    }

    const countResult = await db.query(countQuery, countParams);
    const total = countResult.rows[0]?.total || 0;

    res.json({
      notes: result.rows || [],
      total,
      limit: parseInt(limit),
      offset: parseInt(offset),
    });
  } catch (err) {
    console.error('Error fetching notes:', err);
    res.status(500).json({ error: 'Failed to fetch notes' });
  }
});

/**
 * PUT /api/case-notes/:noteId - Update note
 */
router.put('/:noteId', authMiddleware, async (req, res) => {
  const { content, severity } = req.body;

  try {
    // First check if user is the author
    const noteResult = await db.query('SELECT created_by FROM case_notes WHERE id = ?', [req.params.noteId]);
    
    if (noteResult.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    const note = noteResult.rows[0];
    if (note.created_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to edit this note' });
    }

    let updateQuery = 'UPDATE case_notes SET ';
    const params = [];

    if (content) {
      updateQuery += 'content = ? ';
      params.push(content);
    }

    if (severity) {
      if (params.length > 0) updateQuery += ', ';
      updateQuery += 'severity = ? ';
      params.push(severity);
    }

    if (content || severity) {
      updateQuery += ', updated_at = CURRENT_TIMESTAMP ';
    }

    updateQuery += 'WHERE id = ?';
    params.push(req.params.noteId);

    await db.run(updateQuery, params);

    res.json({
      success: true,
      message: 'Note updated successfully'
    });
  } catch (err) {
    console.error('Error updating note:', err);
    res.status(500).json({ error: 'Failed to update note' });
  }
});

/**
 * DELETE /api/case-notes/:noteId - Delete note
 */
router.delete('/:noteId', authMiddleware, async (req, res) => {
  try {
    // First check if user is the author
    const noteResult = await db.query('SELECT created_by FROM case_notes WHERE id = ?', [req.params.noteId]);
    
    if (noteResult.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    const note = noteResult.rows[0];
    if (note.created_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this note' });
    }

    await db.run('DELETE FROM case_notes WHERE id = ?', [req.params.noteId]);

    res.json({
      success: true,
      message: 'Note deleted successfully'
    });
  } catch (err) {
    console.error('Error deleting note:', err);
    res.status(500).json({ error: 'Failed to delete note' });
  }
});

/**
 * GET /api/case-notes/:caseId/summary - Get case notes summary
 */
router.get('/:caseId/summary', authMiddleware, async (req, res) => {
  try {
    const result = await db.query(`
      SELECT 
        note_type,
        COUNT(*) as count,
        MAX(created_at) as last_updated
      FROM case_notes
      WHERE case_id = ?
      GROUP BY note_type
    `, [req.params.caseId]);

    res.json({
      summary: result.rows || []
    });
  } catch (err) {
    console.error('Error fetching notes summary:', err);
    res.status(500).json({ error: 'Failed to fetch notes summary' });
  }
});

module.exports = router;
