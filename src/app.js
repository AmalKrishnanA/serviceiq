require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const { errorHandler } = require('./middleware/errorHandler');
const { checkOllamaHealth } = require('./services/ollamaService');

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Light rate limit on auth endpoints
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
app.use('/auth', authLimiter);

// Routes
app.use('/auth', require('./routes/auth'));
app.use('/vehicles', require('./routes/vehicles'));
app.use('/jobs', require('./routes/jobs'));
app.use('/checklists', require('./routes/checklists'));
app.use('/signoffs', require('./routes/signoffs'));

// Health check — also reports Ollama status
app.get('/health', async (req, res) => {
  const ollama = await checkOllamaHealth().catch(err => ({ reachable: false, error: err.message }));
  res.json({ status: 'ok', ollama });
});

app.use(errorHandler);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`ServiceIQ backend running on port ${PORT}`);
  console.log(`Ollama endpoint: ${process.env.OLLAMA_BASE_URL || 'http://localhost:11434'}`);
});

module.exports = app;
