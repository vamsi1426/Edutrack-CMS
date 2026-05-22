import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Search, Sparkles, Youtube, ExternalLink, BookOpen, Layers, Calendar, Bot, FileText, Download, ChevronRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, collection, where, getDocs, query as firestoreQuery } from 'firebase/firestore';

// ---- Inline markdown renderer: **bold**, *italic*, `code` ----
const renderInline = (text) => {
    const parts = [];
    const regex = /\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`/g;
    let last = 0, match, key = 0;
    while ((match = regex.exec(text)) !== null) {
        if (match.index > last) parts.push(text.slice(last, match.index));
        if (match[1]) parts.push(<strong key={key++} className="font-bold text-gray-900">{match[1]}</strong>);
        else if (match[2]) parts.push(<em key={key++} className="italic text-gray-600">{match[2]}</em>);
        else if (match[3]) parts.push(<code key={key++} className="bg-gray-100 text-indigo-700 px-1 py-0.5 rounded text-xs font-mono">{match[3]}</code>);
        last = regex.lastIndex;
    }
    if (last < text.length) parts.push(text.slice(last));
    return parts.length > 0 ? parts : text;
};

// ---- Block markdown renderer ----
const MarkdownRenderer = ({ text }) => {
    if (!text) return null;
    const lines = text.split('\n');
    const elements = [];
    let i = 0;
    while (i < lines.length) {
        const line = lines[i].trim();
        if (!line) { i++; continue; }

        // Skip pure separator lines like ==== or ----
        if (/^[=-]{3,}$/.test(line)) { i++; continue; }

        // ALL CAPS line → section heading
        if (line === line.toUpperCase() && /[A-Z]{3,}/.test(line) && !line.startsWith('#')) {
            elements.push(
                <h3 key={i} className="text-sm font-black text-indigo-800 mt-5 mb-2 flex items-center gap-2">
                    <span className="w-1 h-4 bg-indigo-500 rounded-full inline-block shrink-0" />
                    {line.replace(/[=:-]+$/, '').trim()}
                </h3>
            );
        } else if (line.startsWith('## ')) {
            elements.push(
                <h3 key={i} className="text-sm font-black text-indigo-800 mt-5 mb-2 flex items-center gap-2">
                    <span className="w-1 h-4 bg-indigo-500 rounded-full inline-block shrink-0" />
                    {renderInline(line.replace(/^## /, ''))}
                </h3>
            );
        } else if (line.startsWith('# ')) {
            elements.push(
                <h2 key={i} className="text-base font-black text-gray-900 mt-4 mb-2">
                    {renderInline(line.replace(/^# /, ''))}
                </h2>
            );
        } else if (/^\*\*[^*]+\*\*[=:\s]*$/.test(line)) {
            elements.push(
                <h3 key={i} className="text-xs font-black text-gray-700 mt-5 mb-1.5 uppercase tracking-widest">
                    {line.replace(/\*\*/g, '').replace(/[=:]+$/, '').trim()}
                </h3>
            );
        } else if (/^[*-]\s/.test(line)) {
            const items = [];
            while (i < lines.length && /^[*-]\s/.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^[*-]\s/, ''));
                i++;
            }
            elements.push(
                <ul key={`ul-${i}`} className="space-y-1.5 my-3 ml-1">
                    {items.map((item, bi) => (
                        <li key={bi} className="flex items-start gap-2 text-gray-700 text-sm leading-relaxed">
                            <span className="mt-2 w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                            <span>{renderInline(item)}</span>
                        </li>
                    ))}
                </ul>
            );
            continue;
        } else if (/^\d+\.\s/.test(line)) {
            const items = [];
            while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
                items.push(lines[i].trim().replace(/^\d+\.\s/, ''));
                i++;
            }
            elements.push(
                <ol key={`ol-${i}`} className="space-y-2 my-3 ml-1">
                    {items.map((item, ni) => (
                        <li key={ni} className="flex items-start gap-3 text-gray-700 text-sm leading-relaxed">
                            <span className="shrink-0 w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black flex items-center justify-center mt-0.5">{ni + 1}</span>
                            <span>{renderInline(item)}</span>
                        </li>
                    ))}
                </ol>
            );
            continue;
        } else {
            elements.push(
                <p key={i} className="text-gray-700 text-sm leading-relaxed my-1.5">
                    {renderInline(line)}
                </p>
            );
        }
        i++;
    }
    return <div className="space-y-0.5">{elements}</div>;
};

const StudentSmartSearch = () => {
    const { currentUser } = useAuth();
    const [query, setQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [results, setResults] = useState(null);
    const [videoResults, setVideoResults] = useState([]);
    const [studentProfile, setStudentProfile] = useState(null);

    useEffect(() => {
        const fetchProfile = async () => {
            if (currentUser) {
                const docSnap = await getDoc(doc(db, 'users', currentUser.uid));
                if (docSnap.exists()) setStudentProfile(docSnap.data());
            }
        };
        fetchProfile();
    }, [currentUser]);

    const studentContext = {
        course:   studentProfile?.course          || 'General',
        branch:   studentProfile?.branch          || 'Common',
        semester: studentProfile?.currentSemester || '1',
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!query.trim()) return;
        setIsSearching(true);
        setResults(null);
        setVideoResults([]);

        try {
            const year    = studentProfile?.currentYear?.toString() || '1';
            const section = studentProfile?.section || 'A';

            const q = firestoreQuery(
                collection(db, 'study_materials'),
                where('year',    '==', year),
                where('section', '==', section)
            );
            const querySnap = await getDocs(q);
            const allDocs   = querySnap.docs.map(d => ({ id: d.id, ...d.data() }));

            const stopWords = ['what','is','the','how','to','for','and','are','in','of','on','a','an','why'];
            const params = query.toLowerCase().split(' ').filter(w => w.trim().length > 1 && !stopWords.includes(w.trim()));

            const scoredDocs = allDocs.map(d => {
                let metaScore = 0;
                let textScore = 0;
                const text = (d.extractedText || '').toLowerCase();
                const meta = `${d.topic} ${d.subject} ${d.description || ''}`.toLowerCase();
                params.forEach(word => {
                    if (meta.includes(word)) metaScore += 10;
                    if (text.includes(word)) textScore += (text.split(word).length - 1);
                });
                return { ...d, score: metaScore + textScore, metaScore };
            });
            // Only show PDFs where topic/subject actually mentions the searched keyword
            const relevantDocs = scoredDocs
                .filter(d => d.metaScore > 0)
                .sort((a, b) => b.score - a.score)
                .slice(0, 3);

            // Always call AI — use PDF context if available, else answer from general knowledge
            let aiSummary = '';
            const contextText = relevantDocs.length > 0
                ? relevantDocs.map(d => `Source: ${d.topic} (${d.subject})\nContent: ${d.extractedText}`).join('\n\n')
                : null;
            try {
                const res = await fetch('http://localhost:5000/api/smart-search', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ query, context: contextText })
                });
                if (res.ok) {
                    const data = await res.json();
                    aiSummary = data.answer;
                } else {
                    aiSummary = 'Unable to generate AI explanation. Please check if the local server is running.';
                }
            } catch (err) {
                console.error('AI Server Error:', err);
                aiSummary = "Error connecting to AI Server. Please ensure 'node server.js' is running.";
            }


            // Fetch real YouTube videos in parallel (non-blocking — appear after AI answer loads)
            fetch(`http://localhost:5000/api/youtube-search?query=${encodeURIComponent(query)}`)
                .then(r => r.ok ? r.json() : { videos: [] })
                .then(data => setVideoResults(data.videos || []))
                .catch(() => setVideoResults([]));

            setResults({
                summary:      aiSummary,
                internalPDFs: relevantDocs.map(d => ({
                    title:   d.fileName || d.topic,
                    subject: d.subject,
                    author:  d.authorName || 'Faculty',
                    fileUrl: d.fileUrl
                })),
                externalLinks: [
                    {
                        title:  `${query} — Wikipedia`,
                        desc:   'Open encyclopaedia — theory & definitions',
                        url:    `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(query)}`,
                        source: 'Wikipedia',
                        icon:   <div className="w-9 h-9 rounded-lg bg-gray-900 text-white flex items-center justify-center font-black text-sm shrink-0">W</div>
                    },
                    {
                        title:  `${query} — YouTube`,
                        desc:   'Watch video lectures & tutorials',
                        url:    `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}+lecture+explained`,
                        source: 'YouTube',
                        icon:   <div className="w-9 h-9 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0"><Youtube size={18} /></div>
                    }
                ]
            });

        } catch (error) {
            console.error('Search Error:', error);
        } finally {
            setIsSearching(false);
        }
    };

    return (
        <DashboardLayout role="student">
            <div className="max-w-5xl mx-auto space-y-8 pb-20">

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                            <Sparkles className="text-indigo-600" /> Smart Search &amp; Assistant
                        </h1>
                        <p className="text-gray-500 mt-1">AI-powered study assistant scoped to your syllabus.</p>
                        <div className="flex gap-4 mt-4 text-xs font-bold text-gray-500 uppercase tracking-wider">
                            <span className="bg-gray-50 px-3 py-1 rounded border border-gray-100 flex items-center gap-2">
                                <Layers size={14} /> {studentContext.course} - {studentContext.branch}
                            </span>
                            <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded border border-indigo-100 flex items-center gap-2">
                                <Calendar size={14} /> Semester {studentContext.semester}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="relative">
                    <form onSubmit={handleSearch} className="relative z-10">
                        <div className="relative bg-white rounded-2xl shadow-xl shadow-indigo-100/50 flex items-center p-2 border border-indigo-50 transition-all focus-within:ring-4 focus-within:ring-indigo-100 focus-within:border-indigo-200">
                            <Search className="ml-4 text-gray-400 w-6 h-6" />
                            <input
                                type="text"
                                className="w-full p-4 text-lg outline-none text-gray-700 placeholder:text-gray-400 bg-transparent"
                                placeholder="Ask a topic (e.g., 'Explain OSI Model', 'Java Inheritance')"
                                value={query}
                                onChange={e => setQuery(e.target.value)}
                            />
                            <button
                                type="submit"
                                disabled={isSearching || !query.trim()}
                                className={`px-8 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-all flex items-center gap-2 ${isSearching ? 'opacity-80 cursor-wait' : ''}`}
                            >
                                {isSearching ? (
                                    <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Analyzing...</>
                                ) : 'Search'}
                            </button>
                        </div>
                    </form>
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] h-20 bg-indigo-500 blur-[80px] opacity-20 -z-0" />
                </div>

                {/* Results */}
                <AnimatePresence>
                    {results && !isSearching && (
                        <Motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            className="space-y-8"
                        >
                            {/* 1. AI Overview */}
                            <div className="bg-white rounded-2xl border border-indigo-100 shadow-sm overflow-hidden">
                                <div className="bg-gradient-to-r from-indigo-50 to-white px-6 py-4 border-b border-indigo-50 flex items-center gap-3">
                                    <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg"><Bot size={20} /></div>
                                    <h3 className="font-bold text-indigo-900">AI Quick Overview</h3>
                                </div>
                                <div className="p-6 md:p-8">
                                    <MarkdownRenderer text={results.summary} />

                                    {/* YouTube Video Cards — inline like ChatGPT */}
                                    {videoResults.length > 0 && (
                                        <div className="mt-6 pt-5 border-t border-gray-100">
                                            <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                                <Youtube size={13} className="text-red-500" /> Related Videos
                                            </p>
                                            <div className="flex flex-col gap-3">
                                                {videoResults.map((vid, idx) => (
                                                    <a
                                                        key={idx}
                                                        href={vid.url}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="flex items-start gap-3 p-3 rounded-xl border border-gray-100 hover:bg-gray-50 hover:border-red-100 transition-all group"
                                                    >
                                                        {/* Thumbnail */}
                                                        <div className="relative shrink-0 w-28 h-16 rounded-lg overflow-hidden bg-gray-100">
                                                            {vid.thumbnail ? (
                                                                <img src={vid.thumbnail} alt={vid.title} className="w-full h-full object-cover" />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center bg-red-50">
                                                                    <Youtube size={24} className="text-red-400" />
                                                                </div>
                                                            )}
                                                            {/* Play overlay */}
                                                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/30">
                                                                <div className="w-7 h-7 bg-red-600 rounded-full flex items-center justify-center">
                                                                    <svg viewBox="0 0 24 24" className="w-3 h-3 fill-white ml-0.5"><path d="M8 5v14l11-7z"/></svg>
                                                                </div>
                                                            </div>
                                                            {vid.duration && (
                                                                <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] font-bold px-1 py-0.5 rounded">{vid.duration}</span>
                                                            )}
                                                        </div>
                                                        {/* Info */}
                                                        <div className="flex-1 min-w-0">
                                                            <h4 className="text-sm font-semibold text-gray-800 line-clamp-2 group-hover:text-red-600 transition-colors leading-tight">{vid.title}</h4>
                                                            <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
                                                                <Youtube size={10} className="text-red-400" />
                                                                {vid.channel}
                                                                {vid.views && <span className="text-gray-300">• {Number(vid.views).toLocaleString()} views</span>}
                                                            </p>
                                                        </div>
                                                        <ExternalLink size={12} className="text-gray-300 group-hover:text-red-400 shrink-0 mt-1 transition-colors" />
                                                    </a>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    <div className="mt-5 pt-4 border-t border-gray-100">
                                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Source: RAG Engine • Syllabus</span>
                                    </div>
                                </div>
                            </div>

                            {/* 2. Faculty Materials + Web Resources side by side */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                                {/* Faculty Materials — 2/3 width */}
                                <div className="lg:col-span-2 space-y-4">
                                    <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                        <BookOpen className="text-gray-400" size={18} /> Faculty Uploaded Materials
                                    </h3>
                                    {results.internalPDFs.length > 0 ? (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {results.internalPDFs.map((pdf, idx) => (
                                                <div key={idx} className="bg-white p-5 rounded-xl border border-gray-200 hover:border-indigo-300 hover:shadow-md transition-all group">
                                                    <div className="flex justify-between items-start mb-3">
                                                        <div className="p-2 bg-red-50 text-red-500 rounded-lg group-hover:bg-red-100 transition-colors">
                                                            <FileText size={20} />
                                                        </div>
                                                        <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-[10px] font-bold">PDF</span>
                                                    </div>
                                                    <h4 className="font-bold text-gray-900 leading-tight mb-1 group-hover:text-indigo-600 transition-colors text-sm">{pdf.title}</h4>
                                                    <p className="text-xs text-gray-500">{pdf.subject}</p>
                                                    <div className="mt-4 flex items-center justify-between text-xs font-medium text-gray-400 border-t border-gray-50 pt-3">
                                                        <span>By {pdf.author}</span>
                                                        <a href={pdf.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            Download <Download size={12} className="ml-1" />
                                                        </a>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="p-8 bg-gray-50 rounded-xl border border-dashed border-gray-200 text-center text-gray-400 text-sm">
                                            No relevant faculty materials found.
                                        </div>
                                    )}
                                </div>

                                {/* Web Resources — 1/3 width */}
                                <div className="space-y-4">
                                    <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                        <ExternalLink className="text-gray-400" size={18} /> Web Resources
                                    </h3>
                                    <div className="space-y-3">
                                        {results.externalLinks.map((link, idx) => (
                                            <a
                                                key={idx}
                                                href={link.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-all group"
                                            >
                                                {link.icon}
                                                <div className="overflow-hidden flex-1 min-w-0">
                                                    <h4 className="font-bold text-sm text-gray-800 truncate group-hover:text-blue-600 transition-colors">{link.source}</h4>
                                                    <p className="text-xs text-gray-400 mt-0.5 truncate">{link.desc}</p>
                                                </div>
                                                <ChevronRight size={16} className="text-gray-300 group-hover:text-gray-500 shrink-0" />
                                            </a>
                                        ))}
                                    </div>
                                </div>

                            </div>
                        </Motion.div>
                    )}
                </AnimatePresence>

                {/* Empty State */}
                {!results && !isSearching && (
                    <div className="text-center py-20">
                        <div className="inline-block p-4 rounded-full bg-indigo-50 text-indigo-300 mb-4">
                            <Sparkles size={48} />
                        </div>
                        <h2 className="text-xl font-bold text-gray-400">Ready to assist with your studies</h2>
                        <p className="text-gray-300">Try searching for concepts from your syllabus.</p>
                    </div>
                )}

            </div>
        </DashboardLayout>
    );
};

export default StudentSmartSearch;
