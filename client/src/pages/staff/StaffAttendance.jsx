import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Calendar, UserCheck, UserX, Save, Filter, Search, RotateCcw, CheckCircle, AlertTriangle } from 'lucide-react';
import { collection, query, where, getDocs, doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';

const StaffAttendance = () => {
    // Context State
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('');
    const [selectedYear, setSelectedYear] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [selectedSection, setSelectedSection] = useState('');
    const [selectedSubject, setSelectedSubject] = useState('');
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

    // Data State
    const [academicData, setAcademicData] = useState(null);
    const [isLoaded, setIsLoaded] = useState(false);
    const [students, setStudents] = useState([]);
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    // Derived Options
    // Derived Options
    const courses = academicData?.courses?.map(c => c.name) || [];
    
    const selectedCourseId = academicData?.courses?.find(c => c.name === selectedCourse)?.id;
    const selectedBranchId = academicData?.branches?.find(b => b.name === selectedBranch && b.courseId === selectedCourseId)?.id;

    const branches = academicData?.branches?.filter(b => b.courseId === selectedCourseId)?.map(b => b.name) || [];

    const sections = academicData?.sections?.filter(s => 
        s.courseId === selectedCourseId && 
        s.branchId === selectedBranchId &&
        s.year === parseInt(selectedYear || '0')
    )?.map(s => s.name) || ['A', 'B', 'C'];

    const subjects = academicData?.subjects?.filter(s => 
        s.courseId === selectedCourseId &&
        s.branchId === selectedBranchId &&
        s.year === parseInt(selectedYear || '0') &&
        s.semester === parseInt(selectedSemester || '0')
    )?.map(s => s.name) || [];
    
    // Simple Year/Sem Generation (could be dynamic)
    const years = ['1', '2', '3', '4'];
    const semesters = ['1', '2']; // or 1-8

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

    // Load Students Function
    const handleLoadStudents = async () => {
        if (!selectedCourse || !selectedBranch || !selectedSection || !selectedYear) {
            setMessage({ type: 'error', text: 'Please select Course, Branch, Year, and Section.' });
            return;
        }

        try {
            // Check for existing attendance
            const key = `attendance_${selectedDate}_${selectedSubject}_${selectedCourse}_${selectedBranch}_${selectedSection}`;
            // Sanitize key (remove spaces)
            const safeKey = key.replace(/\s+/g, '_');
            const recordSnap = await getDoc(doc(db, 'attendance_records', safeKey));

            if (recordSnap.exists()) {
                setStudents(recordSnap.data().students);
                setMessage({ type: 'success', text: 'Loaded existing attendance for this date.' });
            } else {
                // Fetch Students from Users based on Course, Branch, Section
                // We cannot query by 'year' as it is a derived field from 'batchStart'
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

                // Process and Filter by Year client-side
                const today = new Date();
                const currentCalYear = today.getFullYear();
                const currentMonth = today.getMonth(); // 0-11
                
                let fetchedStudents = querySnap.docs.map(doc => {
                    const data = doc.data();
                    
                    // 1. Try to use explicit field if available
                    if (data.currentYear) {
                         return {
                            uid: doc.id,
                            ...data,
                            calculatedYear: data.currentYear.toString(),
                            status: 'Present'
                        };
                    }

                    // 2. Fallback to calculation
                    let calculatedYear = '1';
                    if (data.batchStart) {
                        const start = parseInt(data.batchStart);
                        // If we are in Jan-June (Sem 2/4/6/8), we are still in the same academic year as previous late year
                        // e.g. Batch 2025.
                        // Jan 2026: 2026 - 2025 = 1. (1st Year)
                        // Aug 2026: 2026 - 2025 + 1 = 2. (2nd Year)
                        
                        let diff = currentCalYear - start;
                        if (currentMonth >= 6) { // July onwards
                             diff += 1;
                        } else {
                             // Jan-June.
                             // Example: Batch 2025. Jan 2026.
                             // 2026 - 2025 = 1. Correct.
                             // Example: Batch 2025. Jan 2025 (impossible usually, but start is 0).
                             // If diff becomes 0 (Jan of admission year?), force 1.
                             if (diff === 0) diff = 1;
                        }
                        
                        // Calculated Year cannot be less than 1
                        if (diff < 1) diff = 1;

                        calculatedYear = diff.toString();
                    }
                    
                    return {
                        uid: doc.id,
                        ...data,
                        calculatedYear: calculatedYear,
                        status: 'Present' // Default
                    };
                });

                // Filter by Selected Year
                fetchedStudents = fetchedStudents.filter(s => s.calculatedYear === selectedYear);

                if (fetchedStudents.length === 0) {
                     setMessage({ type: 'error', text: `No students found in Year ${selectedYear}.` });
                     setStudents([]);
                     return;
                }

                // Sort by Roll Number
                fetchedStudents.sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''));
                
                setStudents(fetchedStudents);
                setMessage({ type: '', text: '' });
            }
            setIsLoaded(true);

        } catch (error) {
            console.error("Error loading students:", error);
            setMessage({ type: 'error', text: 'Failed to load data.' });
        }
    };

    const toggleAttendance = (rollNumber) => {
        setStudents(prev => prev.map(s => 
            s.rollNumber === rollNumber 
            ? { ...s, status: s.status === 'Present' ? 'Absent' : 'Present' } 
            : s
        ));
    };

    const handleSave = () => {
        setShowConfirmModal(true);
    };

    const confirmSave = async () => {
        if (!selectedSubject || !selectedDate) {
            setMessage({ type: 'error', text: 'Subject and Date are required.' });
            setShowConfirmModal(false);
            return;
        }

        const key = `attendance_${selectedDate}_${selectedSubject}_${selectedCourse}_${selectedBranch}_${selectedSection}`;
        const safeKey = key.replace(/\s+/g, '_');

        const record = {
            date: selectedDate,
            subject: selectedSubject,
            branch: selectedBranch,
            section: selectedSection,
            year: selectedYear,
            course: selectedCourse,
            students: students.map(s => ({
                uid: s.uid,
                firstName: s.firstName,
                lastName: s.lastName,
                rollNumber: s.rollNumber,
                status: s.status
            })), // Minimize stored data
            timestamp: new Date().toISOString()
        };

        try {
            await setDoc(doc(db, 'attendance_records', safeKey), record);
            setMessage({ type: 'success', text: 'Attendance saved successfully!' });
        } catch (error) {
            console.error("Error saving attendance:", error);
            setMessage({ type: 'error', text: 'Failed to save attendance.' });
        }
        setShowConfirmModal(false);
    };

    // Stats
    const totalStudents = students.length;
    const presentCount = students.filter(s => s.status === 'Present').length;
    const absentCount = students.filter(s => s.status === 'Absent').length;
    const attendancePercentage = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

    return (
        <DashboardLayout role="staff">
            <div className="max-w-7xl mx-auto space-y-6 pb-20">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Mark Student Attendance</h1>
                        <p className="text-gray-500">Select academic context and record daily attendance.</p>
                    </div>
                </div>

                {/* Context Selection Panel */}
                <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 items-end">
                        <div className="col-span-2 md:col-span-2 lg:col-span-1">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Course</label>
                            <select value={selectedCourse} onChange={e => setSelectedCourse(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                                <option value="">Select</option>
                                {courses.map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                        </div>
                        <div className="col-span-2 md:col-span-2 lg:col-span-1">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Branch</label>
                            <select value={selectedBranch} onChange={e => setSelectedBranch(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                                <option value="">Select</option>
                                {branches.map(b => <option key={b} value={b}>{b}</option>)}
                            </select>
                        </div>
                        <div className="col-span-1 lg:col-span-1">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Year</label>
                            <select value={selectedYear} onChange={e => setSelectedYear(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                                <option value="">Select</option>
                                {years.map(y => <option key={y} value={y}>{y}</option>)}
                            </select>
                        </div>
                        <div className="col-span-1 lg:col-span-1">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Sem</label>
                            <select value={selectedSemester} onChange={e => setSelectedSemester(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                                <option value="">Select</option>
                                {semesters.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div className="col-span-1 lg:col-span-1">
                            <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Sec</label>
                            <select value={selectedSection} onChange={e => setSelectedSection(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                                <option value="">Select</option>
                                {sections.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div className="col-span-2 lg:col-span-2">
                             <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Date</label>
                             <input type="date" value={selectedDate} onChange={e => setSelectedDate(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                    </div>
                </div>

                {/* Action Bar (Second Row) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                     <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm">
                        <label className="block text-xs font-bold text-gray-500 mb-1 uppercase">Subject</label>
                        <select value={selectedSubject} onChange={e => setSelectedSubject(e.target.value)} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                            <option value="">Select Subject</option>
                            {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                     </div>
                     <button 
                         onClick={handleLoadStudents}
                         className="bg-gray-900 text-white rounded-2xl font-bold shadow-lg hover:bg-gray-800 transition-all flex items-center justify-center gap-2 h-full min-h-[50px]"
                     >
                         <Search size={20} /> Load Student List
                     </button>
                </div>

                {/* Message Alert */}
                 <AnimatePresence>
                    {message.text && (
                        <Motion.div 
                            initial={{ opacity: 0, y: -10 }} 
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            className={`p-4 rounded-xl flex items-center gap-3 ${
                                message.type === 'error' ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-green-50 text-green-700 border border-green-100'
                            }`}
                        >
                            {message.type === 'error' ? <AlertTriangle size={20} /> : <CheckCircle size={20} />}
                            <span className="font-medium">{message.text}</span>
                        </Motion.div>
                    )}
                </AnimatePresence>

                {/* Main Attendance Table */}
                {isLoaded && (
                    <Motion.div 
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white rounded-3xl border border-gray-200 shadow-xl shadow-gray-200/50 overflow-hidden relative"
                    >
                        {/* Summary Bar - Fixed Top within Card */}
                        <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-gray-200 p-4 flex flex-wrap gap-4 items-center justify-between">
                            <div className="flex items-center gap-6">
                                <div className="text-sm font-medium text-gray-500">Total: <span className="font-bold text-gray-900">{totalStudents}</span></div>
                                <div className="text-sm font-medium text-green-600">Present: <span className="font-bold">{presentCount}</span></div>
                                <div className="text-sm font-medium text-red-600">Absent: <span className="font-bold">{absentCount}</span></div>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="h-2 w-32 bg-gray-100 rounded-full overflow-hidden">
                                    <div 
                                        className={`h-full rounded-full transition-all duration-500 ${attendancePercentage < 75 ? 'bg-red-500' : 'bg-green-500'}`} 
                                        style={{ width: `${attendancePercentage}%` }}
                                    ></div>
                                </div>
                                <span className="text-sm font-bold text-gray-700">{attendancePercentage}%</span>
                            </div>
                        </div>

                        {/* Table */}
                        <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                            <table className="w-full text-left border-collapse">
                                <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                                    <tr>
                                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Roll No</th>
                                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Student Name</th>
                                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {students.map((student) => (
                                        <tr key={student.rollNumber} className="hover:bg-gray-50/80 transition-colors group">
                                            <td className="px-6 py-4 font-mono text-sm font-medium text-gray-600 group-hover:text-blue-600 transition-colors">
                                                {student.rollNumber}
                                            </td>
                                            <td className="px-6 py-4 font-bold text-gray-900">
                                                {student.firstName} {student.lastName}
                                            </td>
                                            <td className="px-6 py-3 text-right">
                                                <button
                                                    onClick={() => toggleAttendance(student.rollNumber)}
                                                    className={`relative inline-flex items-center h-8 rounded-full w-24 transition-colors focus:outline-none ${
                                                        student.status === 'Present' ? 'bg-green-600' : 'bg-red-500'
                                                    }`}
                                                >
                                                    <span className={`
                                                        inline-block w-6 h-6 transform bg-white rounded-full transition-transform shadow-md
                                                        ${student.status === 'Present' ? 'translate-x-[4.25rem]' : 'translate-x-1'}
                                                    `}/>
                                                    <span className={`absolute text-xs font-bold text-white uppercase tracking-wider ${
                                                        student.status === 'Present' ? 'left-3' : 'right-3'
                                                    }`}>
                                                        {student.status === 'Present' ? 'Present' : 'Absent'}
                                                    </span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Footer Actions */}
                        <div className="p-4 border-t border-gray-200 bg-gray-50 flex justify-end gap-3 sticky bottom-0 z-20">
                            <button onClick={() => setStudents(students.map(s => ({...s, status: 'Present'})))} className="px-5 py-2.5 bg-white border border-gray-300 text-gray-700 font-bold rounded-xl hover:bg-gray-100 transition-colors flex items-center gap-2">
                                <RotateCcw size={18} /> Reset All
                            </button>
                            <button onClick={handleSave} className="px-8 py-2.5 bg-blue-600 text-white font-bold rounded-xl shadow-lg shadow-blue-200 hover:bg-blue-700 hover:scale-[1.02] transition-all flex items-center gap-2">
                                <Save size={18} /> Save Attendance
                            </button>
                        </div>
                    </Motion.div>
                )}
            </div>

            {/* Confirmation Modal */}
            <AnimatePresence>
                {showConfirmModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                        <Motion.div 
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
                        >
                            <div className="p-6 text-center">
                                <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Save size={32} />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900 mb-2">Confirm Submission</h3>
                                <p className="text-gray-500 text-sm mb-6">
                                    You are about to submit attendance for <span className="font-bold text-gray-800">{selectedSubject}</span> on <span className="font-bold text-gray-800">{selectedDate}</span>.
                                </p>
                                
                                <div className="grid grid-cols-2 gap-4 mb-6">
                                    <div className="bg-green-50 p-3 rounded-xl border border-green-100">
                                        <div className="text-2xl font-bold text-green-600">{presentCount}</div>
                                        <div className="text-xs font-bold text-green-700 uppercase">Present</div>
                                    </div>
                                    <div className="bg-red-50 p-3 rounded-xl border border-red-100">
                                        <div className="text-2xl font-bold text-red-500">{absentCount}</div>
                                        <div className="text-xs font-bold text-red-700 uppercase">Absent</div>
                                    </div>
                                </div>

                                <div className="flex gap-3">
                                    <button onClick={() => setShowConfirmModal(false)} className="flex-1 py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors">
                                        Cancel
                                    </button>
                                    <button onClick={confirmSave} className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-200 transition-colors">
                                        Confirm & Save
                                    </button>
                                </div>
                            </div>
                        </Motion.div>
                    </div>
                )}
            </AnimatePresence>

        </DashboardLayout>
    );
};

export default StaffAttendance;
