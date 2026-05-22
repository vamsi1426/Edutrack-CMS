import React, { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { Search, Filter, FileText, Download, Eye, BookOpen, Layers, Calendar, ChevronDown, FolderOpen } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion'; // eslint-disable-line
import { useAuth } from '../../contexts/AuthContext';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase/config';

const StudentMaterials = () => {
    const { currentUser } = useAuth();
    const [studentProfile, setStudentProfile] = useState(null);
    const [materials, setMaterials] = useState([]);
    const [activeSubject, setActiveSubject] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('All');
    const [isLoading, setIsLoading] = useState(true);

    // 1. Fetch Profile & Materials
    useEffect(() => {
        const fetchData = async () => {
            if (!currentUser) return;
            setIsLoading(true);

            try {
                // Fetch Profile
                const userDoc = await getDoc(doc(db, "users", currentUser.uid));
                if (!userDoc.exists()) return;
                const profile = userDoc.data();
                setStudentProfile(profile);

                // Fetch Materials for Student's Context
                // Note: Staff uploads with year/section.
                const q = query(
                    collection(db, "study_materials"),
                    where("year", "==", profile.currentYear?.toString() || "1"), 
                    // Staff usually saves year as string "1", "2" etc. profile.currentYear is number from calculation. 
                    // best to cast to string just in case, or match based on StaffUpload logic.
                    // safely assuming string for query is often better if staff dropdowns are strings.
                    where("section", "==", profile.section || "A")
                );
                
                const querySnap = await getDocs(q);
                const fetched = querySnap.docs.map(d => ({ id: d.id, ...d.data() }));
                
                // Sort by recency
                fetched.sort((a, b) => (b.uploadedAt?.toMillis() || 0) - (a.uploadedAt?.toMillis() || 0));
                
                setMaterials(fetched);

            } catch (err) {
                console.error("Error fetching materials:", err);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [currentUser]);

    // Format Bytes
    const formatSize = (bytes) => {
        if (!bytes) return 'N/A';
        const k = 1024;
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + ['B', 'KB', 'MB', 'GB'][i];
    };

    // --- 2. FILTERING LOGIC ---
    const filteredMaterials = useMemo(() => {
        return materials.filter(item => {
            // Search
            const matchesSearch = item.topic.toLowerCase().includes(searchTerm.toLowerCase()) || 
                                  item.subject.toLowerCase().includes(searchTerm.toLowerCase());
            
            // Tab Filter (Subject)
            const matchesSubject = activeSubject === 'All' || item.subject === activeSubject;

            // Dropdown Filter (Type - Mocked field 'type' usually, but our Staff form doesn't save 'type' yet. 
            // We can infer or just ignore type filter for now, or assume 'Notes' default)
            // Staff form only saves: topic, description.
            // Let's rely on search for now or fix filter later.
            // For MVP, we'll assume everything is 'Notes' if not specified.
            const matchesType = filterType === 'All' || (item.type || 'Notes') === filterType;

            return matchesSearch && matchesSubject && matchesType;
        });
    }, [materials, searchTerm, activeSubject, filterType]);

    // Extract Unique Subjects for Tabs
    const distinctSubjects = useMemo(() => {
        const subs = new Set(materials.map(m => m.subject));
        return ['All', ...Array.from(subs).sort()];
    }, [materials]);

    if (isLoading) return <DashboardLayout role="student"><div className="p-10 text-center">Loading Library...</div></DashboardLayout>;
    if (!studentProfile) return <DashboardLayout role="student"><div className="p-10 text-center">Profile not found.</div></DashboardLayout>;

    return (
        <DashboardLayout role="student">
            <div className="max-w-7xl mx-auto space-y-8 pb-20">
                
                {/* --- HEADER: STUDENT CONTEXT --- */}
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                             <BookOpen className="text-indigo-600" /> Study Materials
                        </h1>
                        <p className="text-gray-500 mt-1">Access course notes, assignments, and reference materials.</p>
                        
                        <div className="flex gap-4 mt-4 text-xs font-bold text-gray-500 uppercase tracking-wider">
                            <span className="bg-gray-50 px-3 py-1 rounded border border-gray-100 flex items-center gap-2">
                                <Layers size={14} /> {studentProfile.course || 'B.Tech'} - {studentProfile.branch || 'CSE'}
                            </span>
                            <span className="bg-indigo-50 text-indigo-700 px-3 py-1 rounded border border-indigo-100 flex items-center gap-2">
                                <Calendar size={14} /> Year {studentProfile.currentYear || '1'} / Sem {studentProfile.currentSemester || 'N/A'}
                            </span>
                        </div>
                    </div>
                    {/* Read-Only Badge */}
                    <div className="bg-amber-50 text-amber-700 px-4 py-2 rounded-lg text-xs font-bold border border-amber-100 flex items-center gap-2">
                         <Eye size={16} /> Student Access (Read Only)
                    </div>
                </div>

                {/* --- TOOLBAR: SEARCH & FILTERS --- */}
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col lg:flex-row gap-4">
                    {/* Search */}
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
                        <input 
                            type="text" 
                            placeholder="Search by topic, subject or keywords..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-100 transition-all"
                        />
                    </div>

                    {/* Filters */}
                    <div className="flex gap-3 overflow-x-auto pb-1 lg:pb-0">
                        <select 
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm font-bold text-gray-700 cursor-pointer hover:border-indigo-400 focus:outline-none min-w-[140px]"
                        >
                            <option value="All">All Types</option>
                            <option value="Notes">Lecture Notes</option>
                            <option value="Assignment">Assignments</option>
                            <option value="Lab">Lab Manuals</option>
                        </select>
                    </div>
                </div>

                {/* --- SUBJECT TABS --- */}
                <div className="border-b border-gray-200 overflow-x-auto">
                    <div className="flex gap-6 min-w-max px-2">
                        {distinctSubjects.map(sub => (
                            <button
                                key={sub}
                                onClick={() => setActiveSubject(sub)}
                                className={`pb-4 text-sm font-bold transition-all relative ${
                                    activeSubject === sub 
                                    ? 'text-indigo-600' 
                                    : 'text-gray-500 hover:text-gray-800'
                                }`}
                            >
                                {sub}
                                {activeSubject === sub && (
                                    <motion.div 
                                        layoutId="activeTab"
                                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 rounded-t-full"
                                    />
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                {/* --- MATERIAL GRID --- */}
                {filteredMaterials.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredMaterials.map((item) => (
                            <MaterialCard key={item.id} data={item} formatSize={formatSize} />
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-20 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                        <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm text-gray-400">
                            <FolderOpen size={24} />
                        </div>
                        <h3 className="text-gray-900 font-bold text-lg">No Materials Found</h3>
                        <p className="text-gray-500 text-sm mt-1">Try adjusting your search or filters.</p>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
};

// --- SUB-COMPONENT: Material Card ---
const MaterialCard = ({ data, formatSize }) => {
    // Determine icon color based on type
    const getTypeColor = () => {
        switch(data.type || 'Notes') {
            case 'Notes': return 'text-amber-600 bg-amber-50 border-amber-100';
            case 'Assignment': return 'text-purple-600 bg-purple-50 border-purple-100';
            case 'Lab': return 'text-emerald-600 bg-emerald-50 border-emerald-100';
            default: return 'text-indigo-600 bg-indigo-50 border-indigo-100';
        }
    };

    const handleOpen = () => {
        if (data.fileUrl) {
            window.open(data.fileUrl, '_blank');
        } else {
            alert("File URL not available.");
        }
    };

    const handleDownload = async () => {
        if (!data.fileUrl) {
            alert("File URL not available.");
            return;
        }

        try {
            console.log('Downloading PDF from:', data.fileUrl);
            
            // For Firebase storage, fetching the URL as a blob is straightforward and avoids mixed content blocks
            // Note: If CORS is correctly configured on the bucket, this works perfectly. 
            // If not, a fallback is provided.
            const response = await fetch(data.fileUrl);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            
            const link = document.createElement('a');
            link.href = blobUrl;
            link.download = data.fileName || `${data.topic.replace(/[^a-z0-9]/gi, '_')}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            setTimeout(() => window.URL.revokeObjectURL(blobUrl), 100);
            
        } catch (error) {
            console.error('Download error:', error);
            // Fallback: try direct download/open
            window.open(data.fileUrl, '_blank');
        }
    };

    return (
        <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg transition-all duration-300 group flex flex-col h-full"
        >
            <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${getTypeColor()}`}>
                    <FileText size={22} />
                </div>
                <div className="text-right">
                    <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wide border ${getTypeColor()}`}>
                        {data.type || 'Material'}
                    </span>
                    <div className="text-[10px] text-gray-400 mt-1 font-medium">{data.uploadedAt?.toDate().toLocaleDateString() || 'Recently'}</div>
                </div>
            </div>

            <div className="mb-4 flex-1">
                <h3 className="text-gray-900 font-bold text-lg leading-tight group-hover:text-indigo-600 transition-colors line-clamp-2">
                    {data.topic}
                </h3>
                <div className="flex items-center gap-2 mt-2 text-xs font-semibold text-gray-500">
                    <span className="bg-gray-100 px-2 py-0.5 rounded text-gray-600">{data.subject}</span>
                    <span>•</span>
                    <span>{formatSize(data.fileSize)}</span>
                </div>
                <p className="text-sm text-gray-500 mt-3 line-clamp-2">{data.description}</p>
            </div>

            <div className="pt-4 border-t border-gray-50 flex gap-3 mt-auto">
                <button 
                    onClick={handleOpen}
                    className="flex-1 py-2 rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-bold border border-gray-200 transition-colors flex items-center justify-center gap-2"
                >
                    <Download size={14} /> Open PDF
                </button>
                <button 
                    onClick={handleDownload}
                    className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm shadow-indigo-200 transition-all flex items-center justify-center gap-2 active:scale-95"
                >
                    <Download size={14} /> Download
                </button>
            </div>
        </motion.div>
    );
};


export default StudentMaterials;
