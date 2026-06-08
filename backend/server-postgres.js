const express = require('express');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('./db-postgres');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

db.initDatabase();

// Login endpoint
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    
    try {
        const result = await db.query('SELECT * FROM users WHERE username = ', [username]);
        
        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const user = result.rows[0];
        const validPassword = await bcrypt.compare(password, user.password);
        
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            process.env.JWT_SECRET || 'your-secret-key',
            { expiresIn: '24h' }
        );
        
        res.json({ token, user: { id: user.id, username: user.username, email: user.email, role: user.role } });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Server error' });
    }
});

// Get all cases
app.get('/api/cases', async (req, res) => {
    try {
        const result = await db.query(
            SELECT c.*, u.username as assigned_to_name 
            FROM cases c
            LEFT JOIN users u ON c.assigned_to = u.id
            ORDER BY c.created_at DESC
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching cases:', err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Create new case
app.post('/api/cases', async (req, res) => {
    const { case_number, title, description, priority, assigned_to, created_by } = req.body;
    
    try {
        const result = await db.query(
            INSERT INTO cases (case_number, title, description, priority, assigned_to, created_by, status)
             VALUES (\, \, \, \, \, \, 'open')
             RETURNING *,
            [case_number, title, description, priority, assigned_to, created_by]
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error creating case:', err);
        res.status(500).json({ error: 'Could not create case' });
    }
});

// Update case
app.put('/api/cases/:id', async (req, res) => {
    const { id } = req.params;
    const { status, title, description, priority } = req.body;
    
    try {
        const result = await db.query(
            UPDATE cases 
             SET status = COALESCE(\, status),
                 title = COALESCE(\, title),
                 description = COALESCE(\, description),
                 priority = COALESCE(\, priority),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = \
             RETURNING *,
            [status, title, description, priority, id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error updating case:', err);
        res.status(500).json({ error: 'Could not update case' });
    }
});

// Get case notes
app.get('/api/cases/:id/notes', async (req, res) => {
    const { id } = req.params;
    
    try {
        const result = await db.query(
            SELECT cn.*, u.username 
             FROM case_notes cn
             JOIN users u ON cn.user_id = u.id
             WHERE cn.case_id = \
             ORDER BY cn.created_at DESC,
            [id]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching notes:', err);
        res.status(500).json({ error: 'Database error' });
    }
});

// Add case note
app.post('/api/cases/:id/notes', async (req, res) => {
    const { id } = req.params;
    const { user_id, note } = req.body;
    
    try {
        const result = await db.query(
            INSERT INTO case_notes (case_id, user_id, note)
             VALUES (\, \, \)
             RETURNING *,
            [id, user_id, note]
        );
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error adding note:', err);
        res.status(500).json({ error: 'Could not add note' });
    }
});

app.listen(PORT, () => {
    console.log(Backend server running on port \);
});
