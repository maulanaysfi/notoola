const express = require('express');
const session = require('express-session');
const mysqlStore = require('express-mysql-session')(session);
const bcrypt = require('bcrypt');
const conn = require('./db');
const path = require('path');
const { queryObjects } = require('v8');
const { error } = require('console');
const { lastRun, tree } = require('gulp');
const i18n = require('i18n');
const cookieParser= require('cookie-parser');
require('dotenv').config()

const app = express();
const port = 57575;

const sessionStore = new mysqlStore({}, conn.promise());

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  key: 'notoola_userCookie',
  secret: process.env.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false
}));

i18n.configure({
  locales: ['id', 'en'],
  defaultLocale: 'id',
  queryParameter: 'lang',
  directory: path.join(__dirname, 'locales'),
  cookie: 'lang',
  autoReload: true
});

app.use(express.json());
app.use(cookieParser());
app.use(i18n.init);

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});

app.get('/', (req, res) => {
  if (req.session.loggedin) {
    if (!req.query.lang) {
      return res.redirect('/index');
    }
    res.render('index', { lang: req.query.lang });
  } else {
    res.redirect('/login');
    // res.redirect('/index');
  }
});

app.get('/login', (req, res) => {
  if (req.session.loggedin) {
    res.redirect('/')
  } else {
    res.render('login', { error: null, success: null });
  }
});

app.get('/register', (req, res) => {
  res.render('register', { error : null });
});

app.post('/register', async (req, res) => {
  const { firstName, lastName, email, username, password } = req.body;

  if (!firstName || !email || !username || !password) {
    return res.render('register', { error: "Required fields can't be empty!", success: null});
  }

  const hashed = await bcrypt.hash(password, 12);

  conn.query('INSERT INTO users (firstName, lastName, email, username, password) VALUES (?,?,?,?,?)', [firstName, lastName, email, username, hashed], (err) => {
    if (err) throw err;
    res.render('login', { error: null, success: "Account successfully registered!"});
  });
});

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  conn.query('SELECT * FROM users WHERE username = ?', [username], async (err, results) => {
    if (err) throw err;

    if (results.length > 0 && await bcrypt.compare(password, results[0].password)) {
      req.session.loggedin = true;
      req.session.username = username;
      req.session.firstName = results[0].firstName;
      req.session.userId = results[0].id;
      res.redirect('/index');
    } else {
      res.render('login', { error: "Wrong Credentials!", success: null });
    }
  });
});

app.get('/dashboard', (req, res) => {
  if (req.session.loggedin) {
    res.render('dashboard', { username: req.session.firstName });
  } else {
    res.redirect('/login');
  }
})

app.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

app.get('/profile', (req, res) => {
  if (!req.session.loggedin == true) return res.redirect('/login');

  conn.query('SELECT * FROM users WHERE username = ?', [req.session.username], (err, results) => {
    if (err) throw err;
    if (results.length == 0) return res.redirect('/login');

    res.render('index', { user: results[0], success: null, summaries: null });
  });
});

app.post('/profile', (req, res) => {
  if (!req.session.loggedin == true) return req.redirect('/login');

  const { firstName, lastName, email, username } = req.body;
  const oldUsername = req.session.username;

  conn.query(
    'UPDATE users SET firstName = ?, lastName = ?, email = ?, username = ? WHERE username = ?',
    [firstName, lastName, email, username, oldUsername],
    (err) => {
      if (err) throw err;
      
      Object.assign(req.session, { firstName, lastName, email, username });

      conn.query('SELECT * FROM users WHERE username = ?', [req.session.username], (err, userResults) => {
        if (err) throw err;
        if (userResults.length === 0) return res.redirect('/login');
    
        const user = userResults[0];
    
        if (!req.session.userId) {
          req.session.userId = user.id;
        }
    
        conn.query(
          'SELECT summary, created_at FROM summary_history WHERE user_id = ? ORDER BY created_at DESC',
          [user.id],
          (err, summaryResults) => {
            if (err) throw err;
    
            res.render('index', {
              user,
              summaries: summaryResults,
              success: true
            });
          }
        );
      });
    }
  );
});

app.get('/index', (req, res) => {
  if (!req.session.loggedin) return res.redirect('/login');

  conn.query('SELECT * FROM users WHERE username = ?', [req.session.username], (err, userResults) => {
    if (err) throw err;
    if (userResults.length === 0) return res.redirect('/login');

    const user = userResults[0];

    if (!req.session.userId) {
      req.session.userId = user.id;
    }

    conn.query(
      'SELECT summary, created_at FROM summary_history WHERE user_id = ? ORDER BY created_at DESC',
      [user.id],
      (err, summaryResults) => {
        if (err) throw err;

        res.render('index', {
          user,
          summaries: summaryResults,
          success: null
        });
      }
    );
  });
});


app.post('/api/save-summary', (req, res) => {
  const { summary } = req.body;
  const userId = req.session.userId;

  if (!userId || !summary) {
    console.error('Summary or userId missing', summary, userId);
    return res.status(400).send('missing data!');
  } 

  conn.query(
    'INSERT INTO summary_history (user_id, summary) VALUES (?, ?)',
    [userId, summary],
    (err) => {
      if (err) {
        console.error('DB error:', err);
        return res.status(500).json({ success: false, message: 'DB error' });
      }

      res.json({ success: true });
    }
  );
});