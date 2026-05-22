import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { motion, AnimatePresence } from 'framer-motion'; // eslint-disable-line
import { UploadCloud, FileText, Trash2, CheckCircle, AlertCircle, BookOpen, Clock, Loader2, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, where, addDoc, deleteDoc, doc, onSnapshot, serverTimestamp, getDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../firebase/config';

const StaffStudyMaterial = () => {
    const { currentUser } = useAuth();
    
    // 1. Context Selection State
    const [selectedSubject, setSelectedSubject] = useState('');
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedSection, setSelectedSection] = useState('');
    
    // 2. Upload Form State
    const [topic, setTopic] = useState('');
    const [description, setDescription] = useState('');
    const [file, setFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    // 3. Materials Data State
    const [materials, setMaterials] = useState([]);
    const [message, setMessage] = useState({ type: '', text: '' });
    
    // Academic Data for Dropdowns
    const [assignedSubjects, setAssignedSubjects] = useState(['Java', 'DBMS', 'OS']); // Fallback defaults
    const assignedYears = ['1', '2', '3', '4'];
    const assignedSections = ['A', 'B', 'C'];

    // Load Materials and Academic Structure
    useEffect(() => {
        if (!currentUser) return;

        // 1. Fetch Academic Structure
        const fetchStructure = async () => {
            const docSnap = await getDoc(doc(db, 'institution', 'academic_structure'));
            if (docSnap.exists()) {
                const data = docSnap.data();
                // Extract unique subjects
                const subs = data.subjects?.map(s => s.name) || [];
                setAssignedSubjects([...new Set(subs)]);
            }
        };
        fetchStructure();

        // 2. Listen for Realtime Updates
        const q = query(
            collection(db, "study_materials"),
            where("uploadedBy", "==", currentUser.uid)
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetched = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            // Sort by Date Descending
            fetched.sort((a, b) => (b.uploadedAt?.toMillis() || 0) - (a.uploadedAt?.toMillis() || 0));
            setMaterials(fetched);
        }, (error) => {
            console.error("Error fetching materials:", error);
        });

        return () => unsubscribe();
    }, [currentUser]);

    // Helper: Show Message
    const showMessage = (type, text) => {
        setMessage({ type, text });
        setTimeout(() => setMessage({ type: '', text: '' }), 4000);
    };

    // Helper: Format File Size
    const formatSize = (bytes) => {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    };

    // Check Context
    const isContextSelected = selectedSubject && selectedYear && selectedSection;

    // Handlers
    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            const selectedFile = e.target.files[0];
            if (selectedFile.type !== 'application/pdf') {
                showMessage('error', 'Only PDF files are allowed.');
                return;
            }
            if (selectedFile.size > 10 * 1024 * 1024) { // 10MB limit
                showMessage('error', 'File size exceeds 10MB limit.');
                return;
            }
            setFile(selectedFile);
        }
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        
        if (!isContextSelected) {
            showMessage('error', 'Please select Subject, Year, and Section first.');
            return;
        }
        if (!topic || !file) {
            showMessage('error', 'Topic name and PDF file are required.');
            return;
        }

        setIsUploading(true);
        setUploadProgress(0);
        console.log("Starting Firebase Storage Upload for:", file.name);

        try {
            // 1. Upload to Firebase Storage
            const fileExtension = file.name.split('.').pop();
            const fileName = `materials/${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExtension}`;
            const storageRef = ref(storage, fileName);
            const uploadTask = uploadBytesResumable(storageRef, file);

            const downloadURL = await new Promise((resolve, reject) => {
                uploadTask.on(
                    'state_changed',
                    (snapshot) => {
                        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                        setUploadProgress(Math.round(progress));
                    },
                    (error) => {
                        console.error("Firebase Storage Error:", error);
                        reject(new Error("File upload failed."));
                    },
                    async () => {
                        // Upload completed successfully
                        const url = await getDownloadURL(uploadTask.snapshot.ref);
                        resolve(url);
                    }
                );
            });

            console.log("Upload Success. URL:", downloadURL);

            // 2. Extract Text for Smart Search (RAG) - OPTIONAL, don't fail upload if this errors
            let extractedText = "";
            console.log("Attempting Text Extraction...");
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout for extraction

                const extractResponse = await fetch('http://localhost:5000/api/extract-text', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pdfUrl: downloadURL }),
                    signal: controller.signal
                });
                clearTimeout(timeoutId);

                if (extractResponse.ok) {
                    const data = await extractResponse.json();
                    extractedText = data.text || "";
                    console.log("✅ Text Extraction Success. Length:", extractedText.length);
                } else {
                    console.warn("⚠️ Text extraction failed on server:", extractResponse.status, "- Continuing without extracted text");
                }
            } catch (extErr) {
                console.warn("⚠️ Text extraction skipped/failed:", extErr.message, "- Upload will continue");
                // Don't throw - extraction is optional
            }

            // 3. Save Metadata to Firestore
            await addDoc(collection(db, "study_materials"), {
                subject: selectedSubject,
                year: selectedYear,
                section: selectedSection,
                topic: topic,
                description: description,
                fileName: file.name,
                fileSize: file.size,
                fileUrl: downloadURL,
                extractedText: extractedText,
                uploadedBy: currentUser.uid,
                uploadedAt: serverTimestamp(),
                authorName: currentUser.displayName || 'Staff'
            });

            // Reset Form
            setTopic('');
            setDescription('');
            setFile(null);
            setUploadProgress(0);
            showMessage('success', 'Study material uploaded successfully!');

        } catch (error) {
            console.error("Upload Flow Error:", error);
            showMessage('error', `Failed: ${error.message}`);
        } finally {
            setIsUploading(false);
        }
    };

    const handleDelete = async (item) => {
        if (!window.confirm('Are you sure you want to delete this material?')) return;

        try {
            await deleteDoc(doc(db, "study_materials", item.id));
            // Note: For this project scope, deleting the database reference is sufficient.
            // Ideally, we would also delete the file from Firebase Storage here.
            showMessage('success', 'Material deleted.');
        } catch (error) {
            console.error("Delete Error:", error);
            showMessage('error', 'Failed to delete material.');
        }
    };

    // Filter materials based on current selection for easier management
    const visibleMaterials = materials.filter(m => 
        (!selectedSubject || m.subject === selectedSubject) &&
        (!selectedYear || m.year === selectedYear)
    );

    return (
        <DashboardLayout role="staff">
            <div className="max-w-7xl mx-auto space-y-8 pb-20">
                {/* Header */}
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Study Materials</h1>
                    <p className="text-gray-500">Upload and distribute course resources to students.</p>
                </div>

                {/* 1. Context Selection Panel */}
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Assigned Subject</label>
                            <select 
                                value={selectedSubject} 
                                onChange={e => setSelectedSubject(e.target.value)} 
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            >
                                <option value="">Select Subject</option>
                                {assignedSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Year</label>
                            <select 
                                value={selectedYear} 
                                onChange={e => setSelectedYear(e.target.value)} 
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            >
                                <option value="">Select Year</option>
                                {assignedYears.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Section</label>
                            <select 
                                value={selectedSection} 
                                onChange={e => setSelectedSection(e.target.value)} 
                                className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                            >
                                <option value="">Select Section</option>
                                {assignedSections.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                {/* 2. Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                    
                    {/* Left: Upload Form */}
                    <div className="lg:col-span-1">
                        <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-white p-6 rounded-2xl shadow-lg shadow-gray-200/50 border border-indigo-100 relative overflow-hidden"
                        >
                            {/* Decorative Background Blob */}
                            <div className="absolute top-0 right-0 -mt-10 -mr-10 w-32 h-32 bg-indigo-50 rounded-full blur-2xl opacity-60 pointer-events-none"></div>

                            <h2 className="text-lg font-bold text-gray-900 mb-6 flex items-center gap-2 relative z-10">
                                <div className="p-2 bg-indigo-100 text-indigo-600 rounded-lg">
                                    <UploadCloud size={20} />
                                </div>
                                Upload Material
                            </h2>

                            <form onSubmit={handleUpload} className="space-y-5 relative z-10">
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1.5">Topic / Chapter Name <span className="text-red-500">*</span></label>
                                    <input 
                                        type="text" 
                                        value={topic}
                                        onChange={e => setTopic(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 outline-none transition-all placeholder:text-gray-400 font-medium" 
                                        placeholder="e.g. Introduction to OOP" 
                                        disabled={!isContextSelected || isUploading}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-1.5">Description</label>
                                    <textarea 
                                        value={description}
                                        onChange={e => setDescription(e.target.value)}
                                        className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-50 outline-none transition-all resize-none h-24 placeholder:text-gray-400" 
                                        placeholder="Brief summary..."
                                        disabled={!isContextSelected || isUploading}
                                    ></textarea>
                                </div>

                                {/* Drag Drop Area */}
                                <div className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all ${
                                    isUploading ? 'bg-gray-50 border-gray-200' : 'border-indigo-200 hover:bg-indigo-50/50 hover:border-indigo-400 cursor-pointer'
                                }`}>
                                    <input 
                                        type="file" 
                                        accept="application/pdf"
                                        onChange={handleFileChange}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                                        disabled={!isContextSelected || isUploading}
                                    />
                                    
                                    {file ? (
                                        <div className="flex flex-col items-center">
                                            <div className="w-12 h-12 bg-red-100 text-red-500 rounded-xl flex items-center justify-center mb-2 shadow-sm">
                                                <FileText size={24} />
                                            </div>
                                            <p className="text-sm font-bold text-gray-900 truncate max-w-[200px]">{file.name}</p>
                                            <p className="text-xs text-gray-500 mt-1">{formatSize(file.size)}</p>
                                        </div>
                                    ) : (
                                        <>
                                            <UploadCloud className="mx-auto h-10 w-10 text-indigo-300 mb-3" />
                                            <p className="text-sm font-medium text-gray-600">
                                                <span className="text-indigo-600 font-bold hover:underline">Click to browse</span> or drag PDF
                                            </p>
                                            <p className="text-xs text-gray-400 mt-2">Max 10MB</p>
                                        </>
                                    )}

                                    {/* Progress Overlay */}
                                    {isUploading && (
                                        <div className="absolute inset-0 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center rounded-xl z-20">
                                            <Loader2 size={32} className="text-indigo-600 animate-spin mb-2" />
                                            <p className="text-sm font-bold text-indigo-700">Uploading {uploadProgress}%</p>
                                        </div>
                                    )}
                                </div>

                                <button 
                                    type="submit"
                                    disabled={isUploading}
                                    className={`w-full py-3.5 rounded-xl font-bold text-white shadow-lg transition-all flex items-center justify-center gap-2 ${
                                        isUploading
                                        ? 'bg-gray-300 cursor-not-allowed shadow-none'
                                        : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-indigo-200 hover:scale-[1.02]'
                                    }`}
                                >
                                    {isUploading ? 'Uploading...' : 'Publish Material'}
                                </button>
                            </form>
                        </motion.div>
                    </div>

                    {/* Right: Uploaded List */}
                    <div className="lg:col-span-2 space-y-6">
                        <AnimatePresence mode="wait">
                            {message.text && (
                                <motion.div 
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className={`px-4 py-3 rounded-xl border flex items-center justify-between ${
                                        message.type === 'error' ? 'bg-red-50 border-red-100 text-red-700' : 'bg-green-50 border-green-100 text-green-700'
                                    }`}
                                >
                                    <div className="flex items-center gap-2 text-sm font-medium">
                                        {message.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle size={16} />}
                                        {message.text}
                                    </div>
                                    <button onClick={() => setMessage({ type: '', text: '' })}><X size={14} /></button>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="p-5 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
                                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                    <BookOpen size={18} className="text-gray-400" />
                                    Library {visibleMaterials.length > 0 && <span className="bg-gray-200 text-gray-700 text-xs px-2 py-0.5 rounded-full">{visibleMaterials.length}</span>}
                                </h3>
                                {!selectedSubject && <span className="text-xs text-orange-500 font-medium bg-orange-50 px-2 py-1 rounded-md border border-orange-100">Select Subject to Filter</span>}
                            </div>
                            
                            {visibleMaterials.length === 0 ? (
                                <div className="p-12 text-center text-gray-400 flex flex-col items-center">
                                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                                        <UploadCloud size={32} className="text-gray-300" />
                                    </div>
                                    <p className="font-medium text-gray-900">No materials found</p>
                                    <p className="text-sm mt-1">Select a context or upload your first file.</p>
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-100">
                                    {visibleMaterials.map((item) => (
                                        <motion.div 
                                            key={item.id}
                                            initial={{ opacity: 0 }}
                                            animate={{ opacity: 1 }}
                                            className="p-4 hover:bg-gray-50 transition-colors group flex items-start gap-4"
                                        >
                                            <a 
                                                href={item.fileUrl} 
                                                target="_blank" 
                                                rel="noopener noreferrer"
                                                className="w-12 h-12 rounded-xl bg-red-50 text-red-500 flex items-center justify-center flex-shrink-0 border border-red-100 shadow-sm hover:scale-105 transition-transform"
                                            >
                                                <FileText size={24} />
                                            </a>
                                            
                                            <div className="flex-1 min-w-0">
                                                <div className="flex justify-between items-start">
                                                    <div>
                                                        <a href={item.fileUrl} target="_blank" rel="noopener noreferrer" className="hover:text-indigo-600 transition-colors">
                                                            <h4 className="font-bold text-gray-900 truncate pr-4">{item.topic}</h4>
                                                        </a>
                                                        <p className="text-sm text-indigo-600 font-medium mb-1">{item.subject} <span className="text-gray-300 mx-1">•</span> {item.year}-{item.section}</p>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs text-gray-400 flex items-center bg-gray-100 px-2 py-1 rounded-md border border-gray-200">
                                                            <Clock size={10} className="mr-1" />
                                                            {item.uploadedAt?.toDate().toLocaleDateString()}
                                                        </span>
                                                        <button 
                                                            onClick={() => handleDelete(item)}
                                                            className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                            title="Delete"
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </div>
                                                </div>
                                                
                                                {item.description && (
                                                    <p className="text-sm text-gray-500 line-clamp-2 mt-1">{item.description}</p>
                                                )}
                                                
                                                <div className="flex items-center gap-3 mt-3">
                                                    <span className="text-xs font-mono text-gray-400 bg-gray-50 px-1.5 py-0.5 rounded border border-gray-200 uppercase">
                                                        {(item.fileName && item.fileName.split('.').length > 1) ? item.fileName.split('.').pop() : 'FILE'}
                                                    </span>
                                                    <span className="text-xs text-gray-400">{formatSize(item.fileSize)}</span>
                                                </div>
                                            </div>
                                        </motion.div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

export default StaffStudyMaterial;
