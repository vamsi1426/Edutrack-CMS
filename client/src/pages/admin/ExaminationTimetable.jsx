import React, { useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { Calendar, Save, Clock, BookOpen, Layers, Users } from 'lucide-react';
import { doc, getDoc, setDoc, query, collection, where, getDocs, addDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';

const ExaminationTimetable = () => {
    // --- FIREBASE INTEGRATION ---
    const [academicData, setAcademicData] = useState(null);
    const [staffList, setStaffList] = useState([]);
    const [loading, setLoading] = useState(true);

    // Context Selection State
    const [selectedCourse, setSelectedCourse] = useState('');
    const [selectedBranch, setSelectedBranch] = useState('');
    const [selectedSemester, setSelectedSemester] = useState('');
    const [exams, setExams] = useState({}); // Stores exam details per subject ID

    // Derived Lists
    const courses = academicData?.courses || [];
    const branches = academicData?.branches?.filter(b => b.courseId === selectedCourse) || [];
    // Helper to get semesters based on year? simplified for now, assuming standard 8 semesters or derived
    // Actually, let's just use 1-8 for simplicity or filter if we had that detailed structure.
    // For now, let's assume standard semesters 1-8.
    const semesters = [1, 2, 3, 4, 5, 6, 7, 8]; 

    // Filter Subjects based on selection
    const activeSubjects = academicData?.subjects?.filter(sub => 
        sub.courseId === selectedCourse && 
        sub.branchId === selectedBranch && 
        sub.semester === parseInt(selectedSemester)
    ) || [];

    // 1. Fetch Initial Data (Structure + Staff)
    React.useEffect(() => {
        const fetchData = async () => {
             try {
                // Fetch Academic Structure
                const structDoc = await getDoc(doc(db, 'institution', 'academic_structure'));
                if (structDoc.exists()) {
                    setAcademicData(structDoc.data());
                }

                // Fetch Staff
                const q = query(collection(db, "users"), where("role", "==", "staff"));
                const staffSnap = await getDocs(q);
                setStaffList(staffSnap.docs.map(d => ({ uid: d.id, ...d.data() })));

             } catch (err) {
                 console.error("Error loading exam setup data:", err);
             } finally {
                 setLoading(false);
             }
        };
        fetchData();
    }, []);

    // 2. Fetch Existing Schedule when Context Changes
    React.useEffect(() => {
        if (!selectedCourse || !selectedBranch || !selectedSemester) return;

        const fetchSchedule = async () => {
            const scheduleId = `exam_${selectedCourse}_${selectedBranch}_${selectedSemester}`;
            try {
                const docSnap = await getDoc(doc(db, "exam_schedules", scheduleId));
                if (docSnap.exists()) {
                    setExams(docSnap.data().exams || {});
                } else {
                    setExams({});
                }
            } catch (err) {
                console.error("Error loading schedule:", err);
            }
        };
        fetchSchedule();
    }, [selectedCourse, selectedBranch, selectedSemester]);

    const handleExamChange = (subjectId, field, value) => {
        setExams(prev => ({
            ...prev,
            [subjectId]: {
                ...prev[subjectId],
                [field]: value
            }
        }));
    };

    const handleSave = async () => {
        if (!selectedCourse || !selectedBranch || !selectedSemester) {
            alert("Please select Course, Branch, and Semester first.");
            return;
        }

        const scheduleId = `exam_${selectedCourse}_${selectedBranch}_${selectedSemester}`;
        try {
            await setDoc(doc(db, "exam_schedules", scheduleId), {
                exams,
                updatedAt: new Date().toISOString(),
                courseId: selectedCourse,
                branchId: selectedBranch,
                semester: selectedSemester
            });

            // --- AUTOMATIC NOTICE CREATION ---
            const courseName = courses.find(c => c.id === selectedCourse)?.name || 'Course';
            const branchName = branches.find(b => b.id === selectedBranch)?.name || 'Branch';

            await addDoc(collection(db, 'notices'), {
                title: `Exam Schedule: ${courseName} - Sem ${selectedSemester}`,
                date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
                rawDate: new Date().toISOString(),
                tag: 'Exam',
                message: `The examination timetable for ${courseName} (${branchName}) Semester ${selectedSemester} has been published/updated. Check the Exam Schedule tab.`,
                audience: {
                    course: courseName,
                    branch: branchName,
                    semester: selectedSemester
                },
                type: 'exam_schedule'
            });

            alert('Examination Timetable Saved & Notice Published!');
        } catch (err) {
            console.error("Error saving exam schedule:", err);
            alert("Failed to save schedule.");
        }
    };

    return (
        <DashboardLayout role="admin">
            <div className="space-y-8 pb-10">
                {/* Header */}
                <div className="bg-gradient-to-r from-red-900 to-orange-900 rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
                    <div className="relative z-10">
                        <h1 className="text-3xl font-extrabold mb-2">Examination Timetable</h1>
                        <p className="text-red-100/80">Schedule examinations, assignments, and allocate invigilators.</p>
                    </div>
                </div>

                {/* 1. Academic Context Selection */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                    <h2 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <BookOpen size={20} className="text-red-600" />
                        Select Academic Context
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-500 uppercase">Course</label>
                            <select 
                                value={selectedCourse} 
                                onChange={(e) => setSelectedCourse(e.target.value)}
                                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-red-100 outline-none"
                            >
                                <option value="">Select Course</option>
                                {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-500 uppercase">Branch</label>
                            <select 
                                value={selectedBranch} 
                                onChange={(e) => setSelectedBranch(e.target.value)}
                                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-red-100 outline-none"
                            >
                                <option value="">Select Branch</option>
                                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                            </select>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-gray-500 uppercase">Semester</label>
                            <select 
                                value={selectedSemester} 
                                onChange={(e) => setSelectedSemester(e.target.value)}
                                className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-red-100 outline-none"
                            >
                                <option value="">Select Semester</option>
                                {semesters.map(s => <option key={s} value={s}>{s} Semester</option>)}
                            </select>
                        </div>
                        <div className="flex items-end">
                            <button 
                                onClick={handleSave}
                                disabled={!activeSubjects.length}
                                className={`w-full px-6 py-2.5 rounded-xl font-bold shadow-md flex items-center justify-center gap-2 transition-all ${
                                    activeSubjects.length 
                                    ? 'bg-red-600 text-white hover:bg-red-700' 
                                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                }`}
                            >
                                <Save size={18} /> Publish
                            </button>
                        </div>
                    </div>
                </div>

                {/* 2. Exam Details Entry */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-6 border-b border-gray-100">
                        <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                            <Clock size={20} className="text-red-600" />
                            Schedule - {activeSubjects.length > 0 ? `${activeSubjects.length} Subjects Found` : 'No Subjects Found'}
                        </h2>
                    </div>
                    
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                                    <th className="p-4 border-b border-gray-200 min-w-[200px]">Subject</th>
                                    <th className="p-4 border-b border-gray-200 min-w-[150px]">Exam Type</th>
                                    <th className="p-4 border-b border-gray-200 min-w-[140px]">Date</th>
                                    <th className="p-4 border-b border-gray-200 min-w-[120px]">Time Range</th>
                                    <th className="p-4 border-b border-gray-200 min-w-[100px]">Hall</th>
                                    <th className="p-4 border-b border-gray-200 min-w-[200px]">Invigilator</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    <tr><td colSpan="6" className="p-8 text-center text-gray-400">Loading academic data...</td></tr>
                                ) : activeSubjects.length > 0 ? (
                                    activeSubjects.map((sub) => (
                                    <tr key={sub.id} className="hover:bg-red-50/10 transition-colors">
                                        <td className="p-4">
                                            <div className="font-bold text-gray-800">{sub.name}</div>
                                            <div className="text-xs text-gray-400 font-mono">{sub.code}</div>
                                        </td>
                                        <td className="p-4">
                                            <select 
                                                className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-red-500 outline-none"
                                                onChange={(e) => handleExamChange(sub.id, 'type', e.target.value)}
                                                value={exams[sub.id]?.type || ''}
                                            >
                                                <option value="">Select Type</option>
                                                <option value="Assignment 1">Assignment 1</option>
                                                <option value="Assignment 2">Assignment 2</option>
                                                <option value="Assignment 3">Assignment 3</option>
                                                <option value="Assignment 4">Assignment 4</option>
                                                <option value="Assignment 5">Assignment 5</option>
                                                <option value="Mid-1">Mid Exam 1</option>
                                                <option value="Mid-2">Mid Exam 2</option>
                                                <option value="Semester">Semester End</option>
                                                <option value="Lab">Lab External</option>
                                            </select>
                                        </td>
                                        <td className="p-4">
                                            <input 
                                                type="date" 
                                                className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-red-500 outline-none"
                                                onChange={(e) => handleExamChange(sub.id, 'date', e.target.value)}
                                                value={exams[sub.id]?.date || ''}
                                            />
                                        </td>
                                        <td className="p-4 flex gap-2">
                                            <input 
                                                type="time" 
                                                className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-red-500 outline-none"
                                                onChange={(e) => handleExamChange(sub.id, 'startTime', e.target.value)}
                                                value={exams[sub.id]?.startTime || ''}
                                            />
                                            <span className="self-center">-</span>
                                            <input 
                                                type="time" 
                                                className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-red-500 outline-none"
                                                onChange={(e) => handleExamChange(sub.id, 'endTime', e.target.value)}
                                                value={exams[sub.id]?.endTime || ''}
                                            />
                                        </td>
                                        <td className="p-4">
                                             <input 
                                                type="text" 
                                                placeholder="e.g. 304"
                                                className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-red-500 outline-none"
                                                onChange={(e) => handleExamChange(sub.id, 'hall', e.target.value)}
                                                value={exams[sub.id]?.hall || ''}
                                            />
                                        </td>
                                        <td className="p-4">
                                            <select
                                                className="w-full p-2 bg-white border border-gray-200 rounded-lg text-sm focus:border-red-500 outline-none"
                                                onChange={(e) => handleExamChange(sub.id, 'invigilator', e.target.value)}
                                                value={exams[sub.id]?.invigilator || ''}
                                            >
                                                <option value="">Select Staff</option>
                                                {staffList.map(s => (
                                                    <option key={s.uid} value={s.fullName}>{s.fullName}</option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                ))
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="p-8 text-center text-gray-400">
                                            {selectedCourse && selectedBranch && selectedSemester 
                                                ? "No subjects found for this selection." 
                                                : "Select a context above to load subjects."}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

export default ExaminationTimetable;
