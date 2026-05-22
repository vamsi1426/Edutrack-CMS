import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import DashboardLayout from '../../components/DashboardLayout';
import { motion, AnimatePresence } from 'framer-motion'; // eslint-disable-line
import { Save, Search, CheckCircle, AlertTriangle, Lock, FileText, Calculator } from 'lucide-react';

const StaffMarksEntry = () => {
    // 1. Context State
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('');
    const [selectedSubject, setSelectedSubject] = useState('');
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedSection, setSelectedSection] = useState('');
    const [assessmentType, setAssessmentType] = useState('Assignment 1');

    // 2. Data State
    const [academicData, setAcademicData] = useState(null); // Dynamic Data
    const [isLoaded, setIsLoaded] = useState(false);
    const [students, setStudents] = useState([]);
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    // Dynamic Assessment Config
    const defaultAssessmentConfig = {
        'Assignment 1': 10, 'Assignment 2': 10, 'Assignment 3': 10,
        'Mid 1': 30, 'Mid 2': 30,
        'Internal Lab': 25, 'External Lab': 50,
        'Semester Exam': 60
    };

    const assessmentConfig = academicData?.assessmentConfig || defaultAssessmentConfig;
    const currentMaxMarks = assessmentConfig[assessmentType] || 100;
    const assessmentTypes = Object.keys(assessmentConfig);

    // Derived Options from Academic Data
    const courses = academicData?.courses?.map(c => c.name) || [];
    const selectedCourseId = academicData?.courses?.find(c => c.name === selectedCourse)?.id;
    
    const branches = academicData?.branches?.filter(b => b.courseId === selectedCourseId)?.map(b => b.name) || [];
    const selectedBranchId = academicData?.branches?.find(b => b.name === selectedBranch && b.courseId === selectedCourseId)?.id;

    // Sections (Simple A, B, C or fetched if structured) - Reusing simple list for now or dynamic if stored
    // For consistency with StaffAttendance, filtering if available or defaulting
    const sections = academicData?.sections?.filter(s => 
        s.courseId === selectedCourseId && 
        s.branchId === selectedBranchId
    )?.map(s => s.name) || ['A', 'B', 'C'];
    
    // Dynamic Years (1-4)
    const years = ['1', '2', '3', '4'];
    
    // Dynamic Subjects
    const subjects = academicData?.subjects?.filter(s => 
        s.courseId === selectedCourseId &&
        s.branchId === selectedBranchId &&
        String(s.year || '1') === String(selectedYear) // Simple year match
    )?.map(s => s.name) || [];

    // Fetch Academic Structure
    useEffect(() => {
        const fetchStructure = async () => {
             const docSnap = await getDoc(doc(db, 'institution', 'academic_structure'));
             if (docSnap.exists()) {
                 setAcademicData(docSnap.data());
             }
        };
        fetchStructure();
    }, []);

    // Load Students & Existing Marks
    const handleLoadStudents = async () => {
        if (!selectedCourse || !selectedBranch || !selectedSubject || !selectedYear || !selectedSection) {
            setMessage({ type: 'error', text: 'Please select Course, Branch, Year, Section, and Subject.' });
            return;
        }

        try {
            // 1. Fetch Students
            const q = query(
                collection(db, "users"), 
                where("role", "==", "student"),
                where("course", "==", selectedCourse),
                where("branch", "==", selectedBranch),
                where("section", "==", selectedSection)
            );
            
            const querySnap = await getDocs(q);
            if (querySnap.empty) {
                setMessage({ type: 'error', text: 'No students found for this selection.' });
                setStudents([]);
                return;
            }

            // Client-side Year Filter
            const today = new Date();
            const currentCalYear = today.getFullYear();
            const currentMonth = today.getMonth(); // 0-11

            let filteredStudents = querySnap.docs.map(doc => {
                 const data = doc.data();
                 
                 // 1. Try to use explicit field if available
                 if (data.currentYear) {
                     return { uid: doc.id, ...data, calculatedYear: data.currentYear.toString() };
                 }

                 // 2. Fallback to calculation
                 let calculatedYear = '1';
                 if (data.batchStart) {
                     const start = parseInt(data.batchStart);
                     let diff = currentCalYear - start;
                     
                     // If we are in Jan-June (Sem 2/4/6/8), we are still in the same academic year as previous late year
                     // e.g. Batch 2025. Jan 2026 => 2026-2025 = 1. (1st Year, 2nd Sem)
                     // Aug 2026 => 2026-2025 = 1 + 1 = 2 (2nd Year, 3rd Sem)
                     if (currentMonth >= 6) { // July onwards
                          diff += 1;
                     } else {
                          // Jan-June
                          if (diff === 0) diff = 1;
                     }
                     
                     if (diff < 1) diff = 1;
                     calculatedYear = diff.toString();
                 }
                 return { uid: doc.id, ...data, calculatedYear };
            }).filter(s => s.calculatedYear === selectedYear);

            if (filteredStudents.length === 0) {
                 setMessage({ type: 'error', text: `No students found in Year ${selectedYear}.` });
                 setStudents([]);
                 return;
            }
            
            // Sort
            filteredStudents.sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));

            // 2. Fetch Existing Marks
            // Key: marks_{Subject}_{Section}_{Assessment}_{Year}_{Branch} (Adding more specifics for uniqueness)
            const marksDocId = `marks_${selectedSubject.replace(/\s+/g, '_')}_${selectedSection}_${assessmentType.replace(/\s+/g, '')}_${selectedYear}`;
            const marksDoc = await getDoc(doc(db, 'exam_marks', marksDocId));
            const existingMarks = marksDoc.exists() ? marksDoc.data().scores : {};

            // 3. Merge
            const mergedData = filteredStudents.map(s => ({
                ...s,
                marks: existingMarks[s.rollNumber] !== undefined ? existingMarks[s.rollNumber] : '',
                isValid: true
            }));

            setStudents(mergedData);
            setIsLoaded(true);
            setMessage({ type: '', text: '' });

        } catch (error) {
             console.error("Error loading marks data:", error);
             setMessage({ type: 'error', text: 'Failed to load data.' });
        }
    };

    const handleMarksChange = (rollNumber, value) => {
        // Validation Logic
        let isValid = true;
        let numVal = value === '' ? '' : Number(value);

        if (value !== '') {
            if (isNaN(numVal) || numVal < 0 || numVal > currentMaxMarks) {
                isValid = false;
            }
        }

        setStudents(prev => prev.map(s => 
            s.rollNumber === rollNumber ? { ...s, marks: value, isValid } : s
        ));
    };

    const handleSave = () => {
        // Validate all
        const invalidEntries = students.filter(s => !s.isValid);
        if (invalidEntries.length > 0) {
            setMessage({ type: 'error', text: `Please fix ${invalidEntries.length} invalid entries before saving.` });
            return;
        }
        setShowConfirmModal(true);
    };

    const confirmSave = async () => {
        // Create a map of rollNumber -> marks
        const marksToSave = {};
        let enteredCount = 0;
        
        students.forEach(s => {
            if (s.marks !== '') {
                marksToSave[s.rollNumber] = Number(s.marks);
                enteredCount++;
            }
        });

        // Key construction same as fetch
        const marksDocId = `marks_${selectedSubject.replace(/\s+/g, '_')}_${selectedSection}_${assessmentType.replace(/\s+/g, '')}_${selectedYear}`;

        const payload = {
            subject: selectedSubject,
            section: selectedSection,
            year: selectedYear,
            course: selectedCourse,
            branch: selectedBranch,
            assessmentType: assessmentType,
            maxMarks: currentMaxMarks,
            scores: marksToSave,
            updatedAt: new Date().toISOString()
        };

        try {
             await setDoc(doc(db, 'exam_marks', marksDocId), payload);
             
             // Update Student Profiles (Optional: Store GPA/Recent Marks in User Doc for Dashboard efficiency)
             // For now, just saving the bulk sheet.
             
             setMessage({ type: 'success', text: `Successfully saved marks for ${enteredCount} students.` });
        } catch (error) {
            console.error("Error saving marks:", error);
            setMessage({ type: 'error', text: 'Failed to save marks.' });
        }
        setShowConfirmModal(false);
    };

    // Stats
    const totalStudents = students.length;
    const enteredCount = students.filter(s => s.marks !== '').length;
    const pendingCount = totalStudents - enteredCount;

    return (
        <DashboardLayout role="staff">
            <div className="max-w-7xl mx-auto space-y-6 pb-20">
                 {/* Header */}
                 <div>
                    <h1 className="text-3xl font-bold text-gray-900">Student Marks Entry</h1>
                    <p className="text-gray-500">Record academic performance for assignments and exams.</p>
                </div>

                {/* Filter Panel */}
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4 items-end">
                        <div className="md:col-span-1 lg:col-span-1">
                             <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Course</label>
                             <select value={selectedCourse} onChange={e => setSelectedCourse(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-purple-500 outline-none">
                                <option value="">Select</option>
                                {courses.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                        <div className="md:col-span-1 lg:col-span-1">
                             <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Branch</label>
                             <select value={selectedBranch} onChange={e => setSelectedBranch(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-purple-500 outline-none">
                                <option value="">Select</option>
                                {branches.map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                        </div>
                        <div className="md:col-span-1 lg:col-span-1">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Year</label>
                            <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-purple-500 outline-none">
                                <option value="">Select</option>
                                {years.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                        <div className="md:col-span-1 lg:col-span-1">
                             <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Section</label>
                             <select value={selectedSection} onChange={e => setSelectedSection(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-purple-500 outline-none">
                                <option value="">Select</option>
                                {sections.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                         <div className="md:col-span-2 lg:col-span-2">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Subject</label>
                            <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-purple-500 outline-none">
                                <option value="">Select Subject</option>
                                {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                         <div className="md:col-span-2 lg:col-span-3">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Assessment Type</label>
                            <select value={assessmentType} onChange={e => setAssessmentType(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-purple-500 outline-none">
                                {assessmentTypes.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                        <div className="md:col-span-3 lg:col-span-3">
                             <button 
                                onClick={handleLoadStudents}
                                className="w-full bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all flex items-center justify-center p-2.5 shadow-md shadow-indigo-200"
                            >
                                <Search size={18} className="mr-2" /> Load Student List
                            </button>
                        </div>
                    </div>
                </div>

                {/* Message Alert */}
                <AnimatePresence>
                    {message.text && (
                        <motion.div 
                            initial={{ opacity: 0, y: -10 }} 
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className={`p-4 rounded-xl flex items-center gap-3 ${
                                message.type === 'error' ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-green-50 text-green-700 border border-green-100'
                            }`}
                        >
                            {message.type === 'error' ? <AlertTriangle size={20} /> : <CheckCircle size={20} />}
                            <span className="font-medium">{message.text}</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Table Section */}
                {isLoaded && (
                    <motion.div 
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white rounded-3xl border border-gray-200 shadow-xl shadow-gray-200/50 overflow-hidden relative"
                    >
                        {/* Stats Header */}
                        <div className="bg-white/95 backdrop-blur-md border-b border-gray-200 p-4 flex flex-wrap gap-6 items-center">
                            <div className="flex items-center gap-2 text-sm text-gray-500">
                                <FileText size={16} /> Max Marks: <span className="font-bold text-gray-900">{currentMaxMarks}</span>
                            </div>
                            <div className="h-6 w-px bg-gray-200"></div>
                            <div className="flex gap-4 text-sm">
                                <span className="text-gray-500">Total: <b className="text-gray-900">{totalStudents}</b></span>
                                <span className="text-green-600">Entered: <b>{enteredCount}</b></span>
                                <span className="text-orange-500">Pending: <b>{pendingCount}</b></span>
                            </div>
                        </div>

                        {/* Marks Table - Inner Scroll Enabled */}
                        <div className="overflow-x-auto overflow-y-auto max-h-[600px]">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                                    <tr>
                                        <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-32">Roll No</th>
                                        <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Student Name</th>
                                        <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-40">Marks Obtained</th>
                                        <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider w-48">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {students.map((student) => (
                                         <tr key={student.rollNumber} className="hover:bg-gray-50/80 transition-colors">
                                             <td className="px-6 py-4 font-mono text-sm font-medium text-gray-600">{student.rollNumber}</td>
                                             <td className="px-6 py-4 font-bold text-gray-900">{student.firstName} {student.lastName}</td>
                                             <td className="px-6 py-4">
                                                 <input 
                                                    type="text" 
                                                    value={student.marks}
                                                    onChange={(e) => handleMarksChange(student.rollNumber, e.target.value)}
                                                    className={`w-full px-3 py-2 rounded-lg border-2 outline-none font-bold text-center transition-all ${
                                                        !student.isValid 
                                                        ? 'border-red-300 bg-red-50 text-red-700 focus:border-red-500' 
                                                        : student.marks !== '' 
                                                            ? 'border-purple-200 bg-purple-50 text-purple-700 focus:border-purple-500' 
                                                            : 'border-gray-200 focus:border-purple-500 focus:ring-4 focus:ring-purple-50'
                                                    }`}
                                                    placeholder="-"
                                                 />
                                             </td>
                                             <td className="px-6 py-4">
                                                 {!student.isValid ? (
                                                     <span className="text-xs font-bold text-red-600 flex items-center gap-1"><AlertTriangle size={12} /> Invalid (&gt; {currentMaxMarks})</span>
                                                 ) : student.marks !== '' ? (
                                                     <span className="text-xs font-bold text-green-600 flex items-center gap-1"><CheckCircle size={12} /> Saved Draft</span>
                                                 ) : (
                                                     <span className="text-xs font-bold text-gray-400">Pending</span>
                                                 )}
                                             </td>
                                         </tr>
                                    ))}
                                </tbody>
                            </table>
                         </div>

                         {/* Footer */}
                         <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end sticky bottom-0 z-20">
                            <button onClick={handleSave} className="px-8 py-3 bg-purple-600 text-white font-bold rounded-xl shadow-lg shadow-purple-200 hover:bg-purple-700 hover:scale-[1.02] transition-all flex items-center gap-2">
                                <Save size={18} /> Save Marks
                            </button>
                         </div>
                    </motion.div>
                )}
            </div>

             {/* Confirmation Modal */}
             <AnimatePresence>
                {showConfirmModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
                        >
                            <div className="p-6 text-center">
                                <div className="w-16 h-16 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Save size={32} />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-2">Confirm Marks Submission</h3>
                                <p className="text-gray-500 text-sm mb-6">
                                    You are saving <b>{assessmentType}</b> marks for <b>{selectedSubject}</b>.
                                </p>
                                
                                <div className="bg-gray-50 rounded-xl p-4 mb-6 border border-gray-100">
                                    <div className="flex justify-between items-center text-sm mb-2">
                                        <span className="text-gray-500">Total Students</span>
                                        <span className="font-bold text-gray-900">{totalStudents}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-500">Marks Entered</span>
                                        <span className="font-bold text-purple-600">{enteredCount}</span>
                                    </div>
                                </div>

                                <div className="flex gap-3">
                                    <button onClick={() => setShowConfirmModal(false)} className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors">
                                        Cancel
                                    </button>
                                    <button onClick={confirmSave} className="flex-1 py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl shadow-lg shadow-purple-200 transition-colors">
                                        Confirm
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </DashboardLayout>
    );
};

export default StaffMarksEntry;
