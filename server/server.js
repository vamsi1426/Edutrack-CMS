require('dotenv').config();
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');
const pdfParse = require('pdf-parse');
const axios = require('axios');
const ytSearch = require('yt-search');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Initialize Groq Client
const openai = new OpenAI({ 
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1"
});

// --- Endpoints ---

// 1. Health Check
app.get('/', (req, res) => {
    res.send('Edutrack AI Server is Running');
});

// 2. Extract Text from PDF URL
app.post('/api/extract-text', async (req, res) => {
    try {
        const { pdfUrl } = req.body;
        if (!pdfUrl) return res.status(400).json({ error: 'No PDF URL provided' });

        console.log('Downloading PDF from:', pdfUrl);
        // Download PDF with timeout
        const response = await axios.get(pdfUrl, { 
            responseType: 'arraybuffer',
            timeout: 30000, // 30 second timeout
            maxContentLength: 50 * 1024 * 1024 // 50MB max
        });
        const buffer = Buffer.from(response.data);
        console.log('PDF downloaded, size:', buffer.length, 'bytes');

        // Extract Text
        const data = await pdfParse(buffer);
        console.log('Text extracted, length:', data.text.length, 'characters');
        
        // Clean text (remove excessive whitespace)
        const cleanedText = data.text.replace(/\s+/g, ' ').trim().slice(0, 50000); // Limit size for Firestore

        res.json({ text: cleanedText });
    } catch (error) {
        console.error("Extraction Error:", error.message);
        console.error("Error details:", error.response?.status, error.response?.statusText);
        res.status(500).json({ error: 'Failed to extract text', details: error.message });
    }
});

// 3. Smart Search (RAG)
app.post('/api/smart-search', async (req, res) => {
    try {
        const { query, context } = req.body;
        
        if (!query) return res.status(400).json({ error: 'No query provided' });

        const prompt = `You are a helpful AI study assistant for engineering students — like a smart senior student or tutor.
Answer the student's question in a natural, clear way based on the context from their course materials if available.

${context ? `CONTEXT FROM COURSE MATERIALS:\n${context.slice(0, 30000)}` : ''}

STUDENT QUESTION: ${query}

GUIDELINES:
- Be conversational and natural, NOT like a template or textbook.
- Adapt your format to the question: short questions get short answers, complex ones get more detail.
- Use bullet points or numbered lists ONLY when it genuinely helps (like listing steps or items), not for everything.
- Use **bold** only for truly important terms, not every phrase.
- Never use === or --- separators. Never use ALL CAPS headings.
- If the question is simple (e.g. "what is AI"), give a clear 2-3 sentence answer then expand naturally.
- Write like you are explaining to a classmate, not writing a formal report.
- If context has relevant info, use it. Otherwise answer from general knowledge naturally.
`;

        const chatCompletion = await openai.chat.completions.create({
            messages: [{ role: 'user', content: prompt }],
            model: 'llama-3.3-70b-versatile',
        });

        const text = chatCompletion.choices[0]?.message?.content || "";
        res.json({ answer: text });

    } catch (error) {
        console.error("AI Error:", error);
        res.status(500).json({ error: 'AI generation failed' });
    }
});

// 4. YouTube Video Search (no API key required)
app.get('/api/youtube-search', async (req, res) => {
    try {
        const { query } = req.query;
        if (!query) return res.status(400).json({ error: 'No query provided' });

        const result = await ytSearch(`${query} lecture tutorial explained`);
        const videos = (result.videos || []).slice(0, 3).map(v => ({
            id:        v.videoId,
            title:     v.title,
            channel:   v.author?.name || 'Unknown',
            thumbnail: v.thumbnail,
            url:       v.url,
            duration:  v.timestamp,
            views:     v.views
        }));

        res.json({ videos });
    } catch (error) {
        console.error('YouTube Search Error:', error);
        res.status(500).json({ error: 'YouTube search failed', videos: [] });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
