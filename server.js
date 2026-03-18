/**
 * Pentagon.ai - Local Proxy Server (Groq AI)
 *
 * Setup:
 *   1. npm install express node-fetch dotenv cors
 *   2. Add your Groq API key to .env: GROQ_API_KEY=your_key
 *   3. node server.js
 *   4. Open http://localhost:3000
 */

require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const fetch   = (...a) => import('node-fetch').then(({ default: f }) => f(...a));
const path    = require('path');

const app  = express();
const PORT = process.env.PORT || 3000;
const KEY  = process.env.GROQ_API_KEY;

if (!KEY || KEY === 'your_groq_api_key_here') {
  console.error('  GROQ_API_KEY missing in .env');
} else {
  console.log('  Groq API key loaded from .env');
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'pentagon-ai.html'));
});

// Groq proxy endpoint
// Browser calls: POST /groq  { "question": "..." }
app.post('/groq', async (req, res) => {
  const question = req.body && req.body.question;
  if (!question) return res.status(400).json({ error: 'Missing question in body' });

  const payload = {
    model: 'llama-3.3-70b-versatile',
    messages: [
      {
        role: 'system',
        content:
          'You are a math answer formatter. Output ONLY the final answer — nothing else. ' +
          'No words, no steps, no explanation, no sentences, no punctuation besides the answer itself. ' +
          'Use LaTeX for math: \\sqrt{}, \\frac{}{}, \\pm. ' +
          'For equations with two roots, output exactly two lines:\n' +
          'x = \\frac{-b + \\sqrt{D}}{2a}\nx = \\frac{-b - \\sqrt{D}}{2a}\n' +
          'For a single value output just the value. ' +
          'For word problems output just the number and unit. ' +
          'NEVER write sentences. NEVER explain. ONLY the answer.'
      },
      { role: 'user', content: question }
    ],
    temperature: 0,
    max_tokens: 256
  };

  try {
    const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + KEY
      },
      body: JSON.stringify(payload)
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: data.error || 'Groq error' });
    }

    const raw = data.choices[0].message.content.trim();

    // Strip any markdown code fences
    const answer = raw.replace(/```[\s\S]*?```/g, '').replace(/`/g, '').trim();
    res.json({ answer });

  } catch (err) {
    console.error('Groq fetch error:', err.message);
    res.status(502).json({ error: 'Could not reach Groq: ' + err.message });
  }
});

app.listen(PORT, () => {
  console.log('\n  Pentagon.ai running at http://localhost:' + PORT);
  console.log('  Groq proxy at POST http://localhost:' + PORT + '/groq\n');
});
