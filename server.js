const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Initialize database
const db = new sqlite3.Database('./contacts.db');

// Create tables if they don't exist
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT)`);
  db.run(`CREATE TABLE IF NOT EXISTS persons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    phones TEXT,
    category TEXT,
    rating REAL,
    notes TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    type TEXT,
    start TEXT,
    end TEXT,
    notes TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS exceptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    personId INTEGER,
    type TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    personIds TEXT,
    eventId INTEGER,
    datetime TEXT,
    type TEXT,
    notes TEXT,
    recurrence TEXT,
    reminder TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS criteria (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    weight INTEGER,
    category TEXT,
    desc TEXT
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS evaluations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    personId INTEGER,
    scores TEXT,
    computed REAL,
    updatedAt TEXT
  )`);
});

// Sync endpoint - receives all data from client
app.post('/sync', (req, res) => {
  const { categories, persons, events, exceptions, schedules, criteria, evaluations } = req.body;
  
  // Clear existing data
  db.serialize(() => {
    db.run('DELETE FROM categories');
    db.run('DELETE FROM persons');
    db.run('DELETE FROM events');
    db.run('DELETE FROM exceptions');
    db.run('DELETE FROM schedules');
    db.run('DELETE FROM criteria');
    db.run('DELETE FROM evaluations');
    
    // Insert new data
    const insertCategories = db.prepare('INSERT INTO categories (name) VALUES (?)');
    categories.forEach(cat => insertCategories.run(cat));
    insertCategories.finalize();
    
    const insertPersons = db.prepare('INSERT INTO persons (id, name, phones, category, rating, notes) VALUES (?, ?, ?, ?, ?, ?)');
    persons.forEach(p => insertPersons.run(p.id, p.name, JSON.stringify(p.phones), p.category, p.rating, p.notes));
    insertPersons.finalize();
    
    const insertEvents = db.prepare('INSERT INTO events (id, name, type, start, end, notes) VALUES (?, ?, ?, ?, ?, ?)');
    events.forEach(ev => insertEvents.run(ev.id, ev.name, ev.type, ev.start, ev.end, ev.notes));
    insertEvents.finalize();
    
    const insertExceptions = db.prepare('INSERT INTO exceptions (id, personId, type) VALUES (?, ?, ?)');
    exceptions.forEach(ex => insertExceptions.run(ex.id, ex.personId, ex.type));
    insertExceptions.finalize();
    
    const insertSchedules = db.prepare('INSERT INTO schedules (id, personIds, eventId, datetime, type, notes, recurrence, reminder) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    schedules.forEach(s => insertSchedules.run(
      s.id, 
      JSON.stringify(s.personIds), 
      s.eventId, 
      s.datetime, 
      s.type, 
      s.notes, 
      JSON.stringify(s.recurrence || {}),
      JSON.stringify(s.reminder || {})
    ));
    insertSchedules.finalize();
    
    const insertCriteria = db.prepare('INSERT INTO criteria (id, name, weight, category, desc) VALUES (?, ?, ?, ?, ?)');
    criteria.forEach(c => insertCriteria.run(c.id, c.name, c.weight, c.category, c.desc));
    insertCriteria.finalize();
    
    const insertEvaluations = db.prepare('INSERT INTO evaluations (id, personId, scores, computed, updatedAt) VALUES (?, ?, ?, ?, ?)');
    evaluations.forEach(ev => insertEvaluations.run(
      ev.id, 
      ev.personId, 
      JSON.stringify(ev.scores || {}), 
      ev.computed, 
      ev.updatedAt
    ));
    insertEvaluations.finalize();
    
    res.json({ success: true, message: 'تمت مزامنة البيانات بنجاح' });
  });
});

// Export endpoint - sends all data to client
app.get('/export', (req, res) => {
  db.serialize(() => {
    const result = {};
    
    db.all('SELECT name FROM categories', [], (err, categories) => {
      if (err) throw err;
      result.categories = categories.map(c => c.name);
      
      db.all('SELECT * FROM persons', [], (err, persons) => {
        if (err) throw err;
        result.persons = persons.map(p => ({
          id: p.id,
          name: p.name,
          phones: JSON.parse(p.phones),
          category: p.category,
          rating: p.rating,
          notes: p.notes
        }));
        
        db.all('SELECT * FROM events', [], (err, events) => {
          if (err) throw err;
          result.events = events.map(e => ({
            id: e.id,
            name: e.name,
            type: e.type,
            start: e.start,
            end: e.end,
            notes: e.notes
          }));
          
          db.all('SELECT * FROM exceptions', [], (err, exceptions) => {
            if (err) throw err;
            result.exceptions = exceptions.map(ex => ({
              id: ex.id,
              personId: ex.personId,
              type: ex.type
            }));
            
            db.all('SELECT * FROM schedules', [], (err, schedules) => {
              if (err) throw err;
              result.schedules = schedules.map(s => ({
                id: s.id,
                personIds: JSON.parse(s.personIds),
                eventId: s.eventId,
                datetime: s.datetime,
                type: s.type,
                notes: s.notes,
                recurrence: JSON.parse(s.recurrence),
                reminder: JSON.parse(s.reminder)
              }));
              
              db.all('SELECT * FROM criteria', [], (err, criteria) => {
                if (err) throw err;
                result.criteria = criteria.map(c => ({
                  id: c.id,
                  name: c.name,
                  weight: c.weight,
                  category: c.category,
                  desc: c.desc
                }));
                
                db.all('SELECT * FROM evaluations', [], (err, evaluations) => {
                  if (err) throw err;
                  result.evaluations = evaluations.map(ev => ({
                    id: ev.id,
                    personId: ev.personId,
                    scores: JSON.parse(ev.scores),
                    computed: ev.computed,
                    updatedAt: ev.updatedAt
                  }));
                  
                  res.json(result);
                });
              });
            });
          });
        });
      });
    });
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});