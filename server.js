const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

// Database Setup
const db = new sqlite3.Database('./expenses.db', (err) => {
    if (err) {
        console.error('Error opening database:', err.message);
    } else {
        console.log('Connected to the SQLite database.');
        db.serialize(() => {
            db.run(`CREATE TABLE IF NOT EXISTS transactions (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                amount INTEGER NOT NULL,
                category TEXT NOT NULL,
                date TEXT NOT NULL,
                type TEXT NOT NULL DEFAULT 'expense'
            )`);
            db.run(`CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )`);
        });
    }
});

// API Endpoints
// API Endpoints
// Get all transactions
app.get('/api/transactions', (req, res) => {
    db.all('SELECT * FROM transactions ORDER BY date DESC', [], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

// Add a transaction
app.post('/api/transactions', (req, res) => {
    const { id, title, amount, category, date, type } = req.body;
    const sql = 'INSERT INTO transactions (id, title, amount, category, date, type) VALUES (?, ?, ?, ?, ?, ?)';
    db.run(sql, [id, title, amount, category, date, type || 'expense'], function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.status(201).json({ message: 'Success', id });
    });
});

// Delete a transaction
app.delete('/api/transactions/:id', (req, res) => {
    const id = req.params.id;
    db.run('DELETE FROM transactions WHERE id = ?', id, function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json({ message: 'Deleted', changes: this.changes });
    });
});

// Delete all transactions (Reset)
app.delete('/api/transactions', (req, res) => {
    db.run('DELETE FROM transactions', [], function(err) {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        console.log('Database reset: All transactions deleted');
        res.json({ message: 'All transactions deleted', changes: this.changes });
    });
});

// Serve the main app
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
