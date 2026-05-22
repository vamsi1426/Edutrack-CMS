import React, { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, collection, query, where, getDocs, updateDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'framer-motion'; // eslint-disable-line
import {
    Award, TrendingUp, GraduationCap, ChevronDown, ChevronUp,
    BookOpen, CheckCircle, AlertCircle, Coins, FileText
} from 'lucide-react';


// --- HELPER: Grade Calculation (JNTUA Standard) ---
const calculateGrade = (totalMarks, isFailed = false) => {
    if (totalMarks === null || totalMarks === undefined) return { grade: '-', points: 0, status: 'Pending' };
    if (isFailed || totalMarks < 40) return { grade: 'F', points: 0, status: 'Fail' };
    if (totalMarks >= 90) return { grade: 'O', points: 10, status: 'Pass' };
    if (totalMarks >= 80) return { grade: 'A+', points: 9, status: 'Pass' };
    if (totalMarks >= 70) return { grade: 'A', points: 8, status: 'Pass' };
    if (totalMarks >= 60) return { grade: 'B+', points: 7, status: 'Pass' };
    if (totalMarks >= 50) return { grade: 'B', points: 6, status: 'Pass' };
    if (totalMarks >= 40) return { grade: 'C', points: 5, status: 'Pass' };
    return { grade: 'F', points: 0, status: 'Fail' };
};

// Default Row Order matching StaffMarksEntry defaults
const CORE_ORDER = ['Assignment 1', 'Assignment 2', 'Assignment 3', 'Mid 1', 'Mid 2', 'Internal Lab', 'External Lab', 'Semester Exam'];

const StudentAcademics = () => {
    const { currentUser } = useAuth();
    const [student, setStudent] = useState(null);
    const [curriculum, setCurriculum] = useState([]);
    const [marksData, setMarksData] = useState({}); // { [sem]: { [subject]: { [type]: score } } }
    const [loading, setLoading] = useState(true);
    const [expandedSemester, setExpandedSemester] = useState(null);

    // 1. Fetch Student, Curriculum, Row Config, and Marks Data
    useEffect(() => {
        const fetchData = async () => {
            if (!currentUser) return;
            try {
                // A. Student Profile
                const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
                if (!userDoc.exists()) return;
                const sData = userDoc.data();
                setStudent(sData);
                
                // Initial Expand
                setExpandedSemester(Number(sData.currentSemester) || 1);

                // B. Academic Structure (For Data Consistency)
                const structDoc = await getDoc(doc(db, 'institution', 'academic_structure'));
                // Note: We don't necessarily need assessmentConfig from structure anymore as we detect rows dynamically,
                // but we DO need structure for current Subjects list.

                // C. Course Curriculum (From Academic Structure)
                let filteredSubjects = [];
                let subjectToSem = {};
                
                if (structDoc.exists()) {
                    const structData = structDoc.data();
                    const studentCourseName = (sData.course || '').toLowerCase().trim();
                    const studentBranchName = (sData.branch || '').toLowerCase().trim();

                    // 1. Find Course ID
                    const validCourse = (structData.courses || []).find(c => 
                        (c.name || '').toLowerCase().trim() === studentCourseName
                    );

                    if (validCourse) {
                        // 2. Find Branch ID
                        const validBranch = (structData.branches || []).find(b => 
                            b.courseId === validCourse.id && 
                            (b.name || '').toLowerCase().trim() === studentBranchName
                        );

                        if (validBranch) {
                            // 3. Filter Subjects by IDs
                            filteredSubjects = (structData.subjects || []).filter(s => 
                                s.courseId === validCourse.id && 
                                s.branchId === validBranch.id
                            );
                            
                            setCurriculum(filteredSubjects);

                            // Build Map
                            filteredSubjects.forEach(sub => {
                                if (sub.name) subjectToSem[sub.name] = Number(sub.semester);
                            });
                        } else {
                            console.warn(`Branch not found in structure: ${studentBranchName}`);
                        }
                    } else {
                        console.warn(`Course not found in structure: ${studentCourseName}`);
                    }
                }

                // D. Fetch Marks History
                // Query ALL marks for this section/branch/course to ensure we get history
                const marksQuery = query(
                    collection(db, 'exam_marks'),
                    where('course', '==', sData.course),
                    where('branch', '==', sData.branch)
                    // We don't filter by section here to be safe against section changes
                    , where('section', '==', sData.section)
                );
                
                const marksSnap = await getDocs(marksQuery);
                const newMarksData = {}; // { [sem]: { [subject]: { [type]: score } } }

                marksSnap.docs.forEach(doc => {
                    const d = doc.data();
                    const roll = sData.rollNumber;
                    
                    // Client-Side Filter for Student's Mark
                    if (d.scores && d.scores[roll] !== undefined) {
                        const score = Number(d.scores[roll]);
                        const subjName = d.subject;
                        const type = d.assessmentType;
                        
                        // Determine Semester for this subject
                        const sem = subjectToSem[subjName];
                        
                        if (sem) {
                            if (!newMarksData[sem]) newMarksData[sem] = {};
                            if (!newMarksData[sem][subjName]) newMarksData[sem][subjName] = {};
                            
                            newMarksData[sem][subjName][type] = score;
                        }
                    }
                });

                setMarksData(newMarksData);

            } catch (err) {
                console.error("Error fetching academic data:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [currentUser]);

    // 2. Process Academic History (Calculations)
    const academicData = useMemo(() => {
        if (!student) return null;

        const semesters = {};
        
        // Populate Semesters based on Curriculum
        curriculum.forEach(sub => {
            const semNum = Number(sub.semester);
            
            if (!semesters[semNum]) {
                semesters[semNum] = {
                    semester: semNum,
                    subjects: [],
                    totalCredits: 0,
                    earnedPoints: 0,
                    completedCredits: 0,
                    isCurrent: semNum === Number(student.currentSemester)
                };
            }

            // Retrieve Marks
            const subjectMarks = marksData[semNum]?.[sub.name] || {};
            
            // Calculate Total Obtained for this Subject using JNTUA Academic Standard
            let totalObtained = null;
            let extFailed = false;
            const hasMarks = Object.keys(subjectMarks).length > 0;
            
            if (hasMarks) {
                const types = Object.keys(subjectMarks);
                const isTheory = types.some(k => k.includes('Mid') || k.includes('Semester'));
                const isLab = types.some(k => k.includes('Lab'));
                
                let theoryMarks = 0;
                let labMarks = 0;

                // 1. Theory Subject Calculation (80% best mid + 20% worst mid + Semester Exam)
                if (isTheory) {
                    const m1 = Number(subjectMarks['Mid 1']) || 0;
                    const m2 = Number(subjectMarks['Mid 2']) || 0;
                    
                    let internal = 0;
                    if (m1 > 0 || m2 > 0) {
                        const bestMid = Math.max(m1, m2);
                        const worstMid = Math.min(m1, m2);
                        internal = Math.ceil(0.8 * bestMid + 0.2 * worstMid);
                    }
                    
                    const external = Number(subjectMarks['Semester Exam']) || 0;
                    if (types.includes('Semester Exam') && external < 25) {
                        extFailed = true; // Minimum 25/70 required in external JNTUA
                    }
                    
                    theoryMarks = internal + external;
                }
                
                // 2. Lab Subject Calculation
                if (isLab) {
                    const intLab = Number(subjectMarks['Internal Lab']) || 0;
                    const extLab = Number(subjectMarks['External Lab']) || 0;
                    
                    if (types.includes('External Lab') && extLab < 25) {
                        extFailed = true; // Minimum 25/70 required in external lab
                    }
                    
                    labMarks = intLab + extLab;
                }

                // Final Total Resolution
                if (isTheory && !isLab) {
                     totalObtained = theoryMarks;
                } else if (isLab && !isTheory) {
                     totalObtained = labMarks;
                } else if (isLab && isTheory) {
                     // Prioritize Theory evaluation if staff accidentally inputted BOTH theory and lab into one subject
                     if (types.includes('Semester Exam') || types.some(k => k.includes('Mid'))) {
                         totalObtained = theoryMarks;
                     } else if (types.includes('External Lab') || types.includes('Internal Lab')) {
                         totalObtained = labMarks;
                     } else {
                         totalObtained = Math.max(theoryMarks, labMarks);
                     }
                } else {
                     // Fallback for custom assignment-only entries
                     totalObtained = Object.values(subjectMarks).reduce((a, b) => (Number(a)||0) + (Number(b)||0), 0);
                     totalObtained = Math.min(100, Math.round(totalObtained));
                }
            }

            // Calculate Grade with failure flags applied
            const result = calculateGrade(totalObtained, extFailed);

            const subjectData = {
                ...sub,
                marks: subjectMarks, // { Ass1: 10, Mid1: 20 ... }
                total: totalObtained,
                grade: result.grade,
                gradePoint: result.points,
                status: result.status
            };

            semesters[semNum].subjects.push(subjectData);
            
            semesters[semNum].totalCredits += Number(sub.credits || 3);
            if (result.status === 'Pass') {
                semesters[semNum].earnedPoints += (Number(sub.credits || 3) * result.points);
                semesters[semNum].completedCredits += Number(sub.credits || 3);
            }
        });

        // Convert to Array & Sort Ascending (1, 2, 3...)
        const semesterList = Object.values(semesters).sort((a, b) => a.semester - b.semester);

        // SGPA per Semester
        semesterList.forEach(sem => {
            const sgpa = sem.completedCredits > 0
                ? (sem.earnedPoints / sem.completedCredits).toFixed(2)
                : null; // null means no results yet
            sem.sgpa = sgpa;
        });

        // CGPA Logic
        const totalPoints = semesterList.reduce((acc, s) => acc + s.earnedPoints, 0);
        const totalCreds = semesterList.reduce((acc, s) => acc + s.completedCredits, 0);
        const cgpa = totalCreds > 0 ? (totalPoints / totalCreds).toFixed(2) : "0.00";

        // Total Credits
        const allCredits = totalCreds;

        // Current Semester GPA
        const currentSemData = semesterList.find(s => s.isCurrent);
        const currentSemGpa = currentSemData?.sgpa || null;

        return { semesterList, cgpa, totalCredits: allCredits, currentSemGpa };

    }, [student, curriculum, marksData]);


    // 3. Sync Calculated CGPA to Profile (for Dashboard)
    useEffect(() => {
        const syncCgpa = async () => {
             if (currentUser && student && academicData) {
                 if (student.currentCgpa !== academicData.cgpa) {
                     try {
                        const userRef = doc(db, "users", currentUser.uid);
                        await updateDoc(userRef, { 
                            currentCgpa: academicData.cgpa 
                        });
                        setStudent(prev => ({...prev, currentCgpa: academicData.cgpa}));
                     } catch(uErr) {
                         console.error("Failed to sync CGPA", uErr);
                     }
                 }
             }
        };
        syncCgpa();
    }, [academicData, currentUser, student]);


    if (loading) {
        return (
            <DashboardLayout role="student">
                <div className="flex h-[50vh] items-center justify-center">
                    <div className="text-indigo-600 font-bold animate-pulse">Loading Academics...</div>
                </div>
            </DashboardLayout>
        );
    }

    if (!student) return <div className="p-10 text-center">Student profile not found.</div>;

    const batchEnd = student.batchEnd && student.batchEnd.length === 4 ? student.batchEnd : (student.batchEnd ? new Date(student.batchEnd).getFullYear() : 'N/A');
    const batchStart = student.batchStart && student.batchStart.length === 4 ? student.batchStart : (student.batchStart ? new Date(student.batchStart).getFullYear() : 'N/A');

    return (
        <DashboardLayout role="student">
            <div className="max-w-7xl mx-auto space-y-8 pb-20">
                {/* 1. Header & Profile Card */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Academic Results</h1>
                        <p className="text-gray-500 mt-1">Official performance record and grade history.</p>
                    </div>
                    {/* CGPA Badge */}
                    <div className="bg-gradient-to-r from-indigo-600 to-purple-700 text-white pl-5 pr-6 py-2 rounded-xl shadow-lg shadow-indigo-200 flex items-center gap-3">
                        <div className="text-right">
                            <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">Overall CGPA</div>
                            <div className="text-2xl font-black leading-none">{academicData?.cgpa || "0.00"}</div>
                        </div>
                        <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
                            <Award size={20} className="text-white" />
                        </div>
                    </div>
                </div>

                {/* Profile Strip */}
                <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm flex flex-wrap gap-6 items-center text-sm">
                    <div className="flex items-center gap-3 pr-6 border-r border-gray-100">
                        <div className="w-10 h-10 bg-gray-50 rounded-full flex items-center justify-center text-gray-500">
                            <GraduationCap size={20} />
                        </div>
                        <div>
                            <div className="font-bold text-gray-900">
                                {student.firstName} {student.lastName}
                            </div>
                            <div className="font-mono text-gray-500 text-xs">{student.rollNumber}</div>
                        </div>
                    </div>
                    <div>
                        <div className="text-xs font-bold text-gray-400 uppercase">Course</div>
                        <div className="font-semibold text-gray-800">{student.course}</div>
                    </div>
                    <div>
                        <div className="text-xs font-bold text-gray-400 uppercase">Branch</div>
                        <div className="font-semibold text-gray-800">{student.branch}</div>
                    </div>
                    <div>
                        <div className="text-xs font-bold text-gray-400 uppercase">Batch</div>
                        <div className="font-semibold text-gray-800">{batchStart} - {batchEnd}</div>
                    </div>
                </div>

                {/* 2. Top Stats Overview */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                        <div className="flex items-center gap-3 mb-2">
                             <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Coins size={20} /></div>
                             <span className="text-sm font-bold text-gray-500 uppercase">Credits Earned</span>
                        </div>
                        <div className="text-3xl font-extrabold text-gray-900">{academicData?.totalCredits || 0}</div>
                    </div>
                    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                         <div className="flex items-center gap-3 mb-2">
                             <div className="p-2 bg-green-50 text-green-600 rounded-lg"><TrendingUp size={20} /></div>
                             <span className="text-sm font-bold text-gray-500 uppercase">Current Sem GPA</span>
                        </div>
                        <div className="text-3xl font-extrabold text-gray-900">
                            {academicData?.currentSemGpa 
                                ? <>{academicData.currentSemGpa} <span className="text-xs text-green-500 font-normal">SGPA</span></> 
                                : <span className="text-xl text-gray-400 font-semibold">Pending Results</span>}
                        </div>
                    </div>
                    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                         <div className="flex items-center gap-3 mb-2">
                             <div className="p-2 bg-purple-50 text-purple-600 rounded-lg"><CheckCircle size={20} /></div>
                             <span className="text-sm font-bold text-gray-500 uppercase">Academic Status</span>
                        </div>
                        <div className="text-3xl font-extrabold text-gray-900 flex items-center gap-2">
                            Active
                        </div>
                    </div>
                </div>

                {/* 3. Semester Results (Accordion) */}
                <div className="space-y-6">
                    <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        <FileText size={24} className="text-indigo-600" /> Curriculum & Results
                    </h3>

                    {academicData?.semesterList.length === 0 ? (
                        <div className="p-10 text-center bg-gray-50 rounded-2xl border border-dashed border-gray-300 text-gray-400">
                            <p>No subjects found for <b>{student.course}</b> ({student.branch}).</p>
                            <p className="text-xs mt-2">Possible reasons: Course name mismatch or no subjects added in Admin Setup.</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {academicData.semesterList.map((semData) => {
                                const isExpanded = Number(expandedSemester) === Number(semData.semester);
                                
                                // Dynamic Row Detection (Progressive Disclosure)
                                const presentTypes = new Set();
                                semData.subjects.forEach(sub => {
                                    if (sub.marks) {
                                        Object.keys(sub.marks).forEach(k => presentTypes.add(k));
                                    }
                                });

                                // Sort
                                const visibleRows = Array.from(presentTypes).sort((a, b) => {
                                    const idxA = CORE_ORDER.indexOf(a);
                                    const idxB = CORE_ORDER.indexOf(b);
                                    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                                    if (idxA !== -1) return -1;
                                    if (idxB !== -1) return 1;
                                    return a.localeCompare(b);
                                });

                                const showFinals = visibleRows.includes('Semester Exam');

                                return (
                                    <div key={semData.semester} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden transition-all">
                                        <button 
                                            onClick={() => setExpandedSemester(isExpanded ? null : semData.semester)}
                                            className={`w-full p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                                                isExpanded ? 'bg-gray-50' : 'bg-white hover:bg-gray-50'
                                            }`}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg border ${
                                                    isExpanded ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-200' : 'bg-white text-gray-400 border-gray-200'
                                                }`}>
                                                    {semData.semester}
                                                </div>
                                                <div className="text-left">
                                                    <div className="font-bold text-gray-900 text-lg">Semester {semData.semester}</div>
                                                    <div className="text-xs text-gray-500 font-medium uppercase tracking-wide">
                                                        {semData.subjects.length} Subjects • {semData.totalCredits} Credits
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between md:justify-end gap-6 w-full md:w-auto">
                                                {/* SGPA Badge in header */}
                                                {semData.sgpa ? (
                                                    <div className="flex flex-col items-center bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-1.5">
                                                        <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest">SGPA</span>
                                                        <span className="text-lg font-black text-indigo-700 leading-tight">{semData.sgpa}</span>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-col items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-1.5">
                                                        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">SGPA</span>
                                                        <span className="text-sm font-bold text-gray-300 leading-tight">-</span>
                                                    </div>
                                                )}
                                                {isExpanded ? <ChevronUp className="text-gray-400" /> : <ChevronDown className="text-gray-400" />}
                                            </div>
                                        </button>

                                        <AnimatePresence>
                                            {isExpanded && (
                                                <motion.div 
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: "auto", opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                >
                                                    <div className="border-t border-gray-200 overflow-x-auto">
                                                        <table className="w-full text-left border-collapse">
                                                            <thead className="bg-gray-100 text-[11px] uppercase tracking-wider text-gray-600 font-bold border-b border-gray-200">
                                                                <tr>
                                                                    <th className="px-6 py-4 sticky left-0 z-10 bg-gray-100 border-r border-gray-200 min-w-[200px]">Assessment / Subject</th>
                                                                    {semData.subjects.map((sub, idx) => (
                                                                        <th key={idx} className="px-6 py-4 text-center min-w-[120px] whitespace-nowrap">
                                                                            <div className="flex flex-col">
                                                                                <span>{sub.name}</span>
                                                                                <span className="text-[9px] text-gray-400 font-medium normal-case tracking-normal">Cr: {sub.credits}</span>
                                                                            </div>
                                                                        </th>
                                                                    ))}
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-gray-100 text-sm">
                                                                {visibleRows.length > 0 ? visibleRows.map((rowType, rIdx) => (
                                                                    <tr key={rIdx} className="hover:bg-gray-50/50">
                                                                        <td className="px-6 py-3 font-semibold text-gray-700 bg-gray-50 sticky left-0 border-r border-gray-200 text-xs uppercase tracking-wide">
                                                                            {rowType}
                                                                        </td>
                                                                        {semData.subjects.map((sub, cIdx) => {
                                                                            const score = sub.marks?.[rowType];
                                                                            return (
                                                                                <td key={cIdx} className="px-6 py-3 text-center text-gray-600 font-mono">
                                                                                    {score !== undefined ? score : '-'}
                                                                                </td>
                                                                            );
                                                                        })}
                                                                    </tr>
                                                                )) : (
                                                                    <tr><td colSpan={semData.subjects.length + 1} className="px-6 py-8 text-center text-gray-400 italic">No marks uploaded yet</td></tr>
                                                                )}

                                                                {showFinals && (
                                                                    <>
                                                                        <tr className="bg-gray-50 font-bold border-t-2 border-gray-100">
                                                                            <td className="px-6 py-3 text-indigo-700 sticky left-0 bg-gray-50 border-r border-gray-200 uppercase tracking-wide text-xs">
                                                                                Total Secured
                                                                            </td>
                                                                            {semData.subjects.map((sub, idx) => (
                                                                                <td key={idx} className="px-6 py-3 text-center text-indigo-700">
                                                                                    {sub.total !== null ? sub.total : '-'}
                                                                                </td>
                                                                            ))}
                                                                        </tr>

                                                                        <tr className="bg-white border-t border-gray-100">
                                                                            <td className="px-6 py-3 text-gray-500 sticky left-0 bg-white border-r border-gray-200 font-bold text-xs uppercase tracking-wide">
                                                                                Grade
                                                                            </td>
                                                                            {semData.subjects.map((sub, idx) => (
                                                                                <td key={idx} className="px-6 py-3 text-center">
                                                                                    <span className={`px-2 py-1 rounded text-xs font-bold ${
                                                                                        sub.status === 'Pass' ? 'bg-green-50 text-green-700' : 
                                                                                        sub.grade === '-' ? 'bg-gray-100 text-gray-400' : 'bg-red-50 text-red-700'
                                                                                    }`}>
                                                                                        {sub.grade}
                                                                                    </span>
                                                                                </td>
                                                                            ))}
                                                                        </tr>

                                                                        {/* Grade Points Row */}
                                                                        <tr className="bg-gray-50 border-t border-gray-100">
                                                                            <td className="px-6 py-3 text-gray-500 sticky left-0 bg-gray-50 border-r border-gray-200 font-bold text-xs uppercase tracking-wide">
                                                                                Grade Points
                                                                            </td>
                                                                            {semData.subjects.map((sub, idx) => (
                                                                                <td key={idx} className="px-6 py-3 text-center font-mono text-gray-600">
                                                                                    {sub.gradePoint > 0 ? sub.gradePoint : sub.grade === 'F' ? '0' : '-'}
                                                                                </td>
                                                                            ))}
                                                                        </tr>

                                                                        {/* SGPA Summary Footer */}
                                                                        <tr className="bg-gradient-to-r from-indigo-50 to-purple-50 border-t-2 border-indigo-100">
                                                                            <td className="px-6 py-4 sticky left-0 bg-gradient-to-r from-indigo-50 to-indigo-50 border-r border-indigo-100" colSpan={1}>
                                                                                <div className="flex flex-col">
                                                                                    <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">Semester Result</span>
                                                                                    <span className="text-base font-black text-indigo-800">
                                                                                        SGPA: {semData.sgpa || '—'}
                                                                                    </span>
                                                                                    <span className="text-[10px] text-indigo-500 font-medium">
                                                                                        Credits Earned: {semData.completedCredits}/{semData.totalCredits}
                                                                                    </span>
                                                                                </div>
                                                                            </td>
                                                                            {semData.subjects.map((sub, idx) => (
                                                                                <td key={idx} className="px-6 py-4 text-center">
                                                                                    <div className="flex flex-col items-center gap-0.5">
                                                                                        <span className={`text-[10px] font-bold uppercase ${
                                                                                            sub.status === 'Pass' ? 'text-green-600' :
                                                                                            sub.status === 'Fail' ? 'text-red-600' : 'text-gray-400'
                                                                                        }`}>
                                                                                            {sub.status === 'Pass' ? '✓ Pass' : sub.status === 'Fail' ? '✗ Fail' : 'Pending'}
                                                                                        </span>
                                                                                        <span className="text-[10px] text-gray-400">
                                                                                            {sub.gradePoint > 0 ? `${sub.credits || 3}cr × ${sub.gradePoint}pt` : ''}
                                                                                        </span>
                                                                                    </div>
                                                                                </td>
                                                                            ))}
                                                                        </tr>
                                                                    </>
                                                                )}
                                                            </tbody>
                                                        </table>
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </DashboardLayout>
    );
};

export default StudentAcademics;
