require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const pdfParse = require('pdf-parse');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Initialize Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'YOUR_API_KEY_HERE');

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

        // Download PDF
        const response = await axios.get(pdfUrl, { responseType: 'arraybuffer' });
        const buffer = Buffer.from(response.data);

        // Extract Text
        const data = await pdfParse(buffer);
        
        // Clean text (remove excessive whitespace)
        const cleanedText = data.text.replace(/\s+/g, ' ').trim().slice(0, 50000); // Limit size for Firestore

        res.json({ text: cleanedText });
    } catch (error) {
        console.error("Extraction Error:", error);
        res.status(500).json({ error: 'Failed to extract text' });
    }
});

// 3. Smart Search (RAG)
app.post('/api/smart-search', async (req, res) => {
    try {
        const { query, context } = req.body;
        
        if (!query) return res.status(400).json({ error: 'No query provided' });

        const model = genAI.getGenerativeModel({ model: "gemini-pro" });

        const prompt = `
You are an expert academic tutor for engineering students.
Answer the following question based ONLY on the provided Context (Study Materials).
If the context doesn't contain the answer, say "I couldn't find specific information in your course materials, but here is a general explanation: " and then provide a general academic answer.

CONTEXT:
${context ? context.slice(0, 30000) : "No specific context provided."}

QUESTION:
${query}

INSTRUCTIONS:
1. Explain the concept clearly as if for an exam.
2. Provide key points, definitions, and advantages if applicable.
3. Keep the tone professional and encouraging.
4. Format with Markdown (bold headings, bullet points).
`;

        const result = await model.generateContent(prompt);
        const response = await result.response;
        const text = response.text();

        res.json({ answer: text });

    } catch (error) {
        console.error("AI Error:", error);
        res.status(500).json({ error: 'AI generation failed' });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
