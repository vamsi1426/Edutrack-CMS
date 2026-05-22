import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { AnimatePresence } from 'framer-motion';
import { 
    CheckCircle2, AlertCircle, XCircle, Calendar, 
    ChevronDown, ChevronUp, BookOpen, GraduationCap,
    Clock, RefreshCw
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { doc, getDoc, collection, query, where, getDocs, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';

const StudentAttendanceView = () => {
    const { currentUser } = useAuth();
    const [studentProfile, setStudentProfile] = useState(null);
    const [semesterList, setSemesterList] = useState([]);
    const [stats, setStats] = useState({
        overallPercentage: 0,
        grandTotalClasses: 0,
        grandTotalAttended: 0,
        status: 'Loading...',
        statusColor: 'gray'
    });
    const [expandedSemester, setExpandedSemester] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            if (!currentUser) return;
            setIsLoading(true);

            try {
                // 1. Fetch Student Profile
                const userDoc = await getDoc(doc(db, "users", currentUser.uid));
                if (!userDoc.exists()) return;
                const profile = userDoc.data();
                setStudentProfile(profile);
                const currentSem = profile.currentSemester || 1;
                setExpandedSemester(currentSem);

                // 2. Fetch Academic Structure (Critical Update)
                const structDoc = await getDoc(doc(db, 'institution', 'academic_structure'));
                let academicSubjects = [];
                let attendanceConfig = [];
                let courseId = null;
                let branchId = null;

                if (structDoc.exists()) {
                    const data = structDoc.data();
                    attendanceConfig = data.attendanceConfig || [];
                    
                    // Resolve IDs from Names (Profile has names, Structure has IDs)
                    const courseObj = data.courses?.find(c => c.name === profile.course);
                    const branchObj = data.branches?.find(b => b.name === profile.branch && b.courseId === courseObj?.id);
                    
                    if (courseObj && branchObj) {
                        courseId = courseObj.id;
                        branchId = branchObj.id;
                        
                        // Filter Subjects for Current Semester (and previous ones if needed, but let's focus on current context or all)
                        // User asked for "first year first sem subjects visible". So we should prob show all history or at least current.
                        // Let's get ALL subjects for this course/branch to build complete history structure.
                        academicSubjects = data.subjects?.filter(s => 
                            s.courseId === courseId && s.branchId === branchId
                        ) || [];
                    }
                }

                // 3. Fetch Attendance Records
                const q = query(
                    collection(db, "attendance_records"),
                    where("course", "==", profile.course),
                    where("branch", "==", profile.branch),
                    where("section", "==", profile.section)
                );
                const querySnap = await getDocs(q);

                // 4. Process Data (Merge Structure + Records)
                const groupedHistory = {}; // { sem: { subjectId: stats } }

                // A. Initialize with Structure (Ensures all subjects appear even if 0 classes)
                academicSubjects.forEach(sub => {
                    const sem = sub.semester;
                    if (!groupedHistory[sem]) groupedHistory[sem] = {};
                    
                    // Find Admin Defined Total Classes
                    const configEntry = attendanceConfig.find(c => c.subjectId === sub.id);
                    const plannedClasses = configEntry ? parseInt(configEntry.totalClasses) : 0;

                    groupedHistory[sem][sub.name] = { // Key by Name to match records (records save Name)
                        subjectName: sub.name,
                        subjectCode: sub.code,
                        conducted: 0, // Actual classes held
                        attended: 0,  // Student present
                        planned: plannedClasses, // From Admin Setup
                        lastUpdated: '-'
                    };
                });

                // B. Fill with Actual Records
                querySnap.forEach(doc => {
                    const record = doc.data();
                    const subName = record.subject;
                    let sem = record.semester || currentSem; // Fallback
                    
                    // Try to map record to specific subject sem if missing in record
                    // (Matches by name if groupedHistory has it)
                    if (!groupedHistory[sem]?.[subName]) {
                        // Attempt to find sem for this subject from academicSubjects
                        const foundSub = academicSubjects.find(s => s.name === subName);
                        if (foundSub) {
                            sem = foundSub.semester;
                            if (!groupedHistory[sem]) groupedHistory[sem] = {};
                            if (!groupedHistory[sem][subName]) {
                                // Init if missed in step A (rare)
                                groupedHistory[sem][subName] = {
                                    subjectName: subName,
                                    subjectCode: foundSub.code,
                                    conducted: 0,
                                    attended: 0,
                                    planned: 0,
                                    lastUpdated: '-'
                                };
                            }
                        } else {
                            // Subject not in structure anymore? Skip or add to 'Others'
                            return; 
                        }
                    }

                    const target = groupedHistory[sem][subName];
                    if (target) {
                        target.conducted += 1;
                        target.lastUpdated = record.date;
                        
                        const studentRecord = record.students?.find(s => s.uid === currentUser.uid || s.rollNumber === profile.rollNumber);
                        if (studentRecord && studentRecord.status === 'Present') {
                            target.attended += 1;
                        }
                    }
                });

                // C. Convert to Array for UI
                let grandConducted = 0;
                let grandAttended = 0;

                const processedList = Object.keys(groupedHistory).map(semKey => {
                    const subjects = Object.values(groupedHistory[semKey]);
                    let semConducted = 0;
                    let semAttended = 0;

                    subjects.forEach(sub => {
                        semConducted += sub.conducted;
                        semAttended += sub.attended;
                    });

                    grandConducted += semConducted;
                    grandAttended += semAttended;

                    // Calculate Percentage based on CONDUCTED (Standard), or PLANNED?
                    // Standard is Attended/Conducted.
                    // Planned is for progress tracking. 
                    // Let's use Conducted for percentage to be fair to student status.
                    const percentage = semConducted > 0 ? ((semAttended / semConducted) * 100).toFixed(1) : 0;

                    return {
                        semester: semKey,
                        totalClasses: semConducted, // Display Held
                        percentage: percentage,
                        subjects: subjects
                    };
                }).sort((a, b) => b.semester - a.semester);

                setSemesterList(processedList);

                // D. Overall Stats
                const overallPercentage = grandConducted > 0 ? ((grandAttended / grandConducted) * 100).toFixed(1) : 0;

                let status = 'Eligible';
                let statusColor = 'emerald';
                if (overallPercentage < 65) {
                    status = 'Critical Shortage';
                    statusColor = 'red';
                } else if (overallPercentage < 75) {
                    status = 'Need Improvement';
                    statusColor = 'amber';
                }

                setStats({
                    overallPercentage,
                    grandTotalClasses: grandConducted,
                    grandTotalAttended: grandAttended,
                    status,
                    statusColor
                });

                // E. Sync computed percentage back to user profile (so Dashboard reflects latest)
                const computedInt = grandConducted > 0 ? Math.round((grandAttended / grandConducted) * 100) : null;
                if (computedInt !== null && computedInt !== profile.attendancePercentage) {
                    try {
                        await updateDoc(doc(db, 'users', currentUser.uid), {
                            attendancePercentage: computedInt
                        });
                    } catch (syncErr) {
                        console.error('Failed to sync attendance to profile:', syncErr);
                    }
                }

            } catch (err) {
                console.error("Error fetching attendance:", err);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [currentUser]);

    // --- HELPER: Get Status Badge ---
    const getStatusBadge = (percentage) => {
        const p = parseFloat(percentage);
        if (p >= 75) {
            return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-50 text-green-700 border border-green-100">
                    <CheckCircle2 size={12} className="mr-1" /> Eligible
                </span>
            );
        } else if (p >= 65) {
            return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-yellow-50 text-yellow-700 border border-yellow-100">
                    <AlertCircle size={12} className="mr-1" /> Warning
                </span>
            );
        } else {
             return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-100">
                    <XCircle size={12} className="mr-1" /> Shortage
                </span>
            );
        }
    };

    const handleRefresh = () => {
        // Trigger re-fetch logic if extracted to function, or just reload page/state
        window.location.reload(); 
    };

    if (isLoading) {
        return <DashboardLayout role="student"><div className="p-10 text-center">Loading Attendance Profile...</div></DashboardLayout>;
    }
    
    // Fallback if no profile yet
    if (!studentProfile) {
        return <DashboardLayout role="student"><div className="p-10 text-center">Student profile not found. Please contact admin.</div></DashboardLayout>;
    }

    return (
        <DashboardLayout role="student">
            <div className="max-w-6xl mx-auto space-y-8 pb-20">
                
                {/* 1. Header & Profile Card */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Attendance Config</h1>
                        <p className="text-gray-500 mt-1">Detailed history of your academic presence.</p>
                    </div>
                     <button 
                        onClick={handleRefresh}
                        className={`p-2 rounded-xl bg-white border border-gray-200 text-gray-500 hover:bg-indigo-50 hover:text-indigo-600 transition-all shadow-sm ${isLoading ? 'animate-spin' : ''}`}
                        title="Refresh Data"
                    >
                        <RefreshCw size={20} />
                    </button>
                </div>

                <div className="bg-white rounded-2xl p-6 border border-gray-200 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6">
                    <div className="flex items-center gap-4 w-full md:w-auto">
                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center text-slate-500">
                            <GraduationCap size={32} />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">{studentProfile.firstName} {studentProfile.lastName}</h2>
                            <p className="text-sm text-gray-500 font-medium font-mono">{studentProfile.rollNumber}</p>
                        </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm w-full md:w-auto bg-gray-50 p-4 rounded-xl border border-gray-100">
                        <div>
                            <span className="block text-xs font-bold text-gray-400 uppercase">Course</span>
                            <span className="font-semibold text-gray-800">{studentProfile.course}</span>
                        </div>
                        <div>
                            <span className="block text-xs font-bold text-gray-400 uppercase">Branch</span>
                            <span className="font-semibold text-gray-800">{studentProfile.branch}</span>
                        </div>
                        <div>
                            <span className="block text-xs font-bold text-gray-400 uppercase">Current Sem</span>
                            <span className="font-semibold text-gray-800">Sem {studentProfile.currentSemester || 'N/A'}</span>
                        </div>
                    </div>
                </div>

                {/* 2. Overall Summary Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Percentage Card */}
                    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm relative overflow-hidden">
                        <div className={`absolute top-0 right-0 p-4 opacity-10 ${stats.overallPercentage >= 75 ? 'text-emerald-500' : 'text-red-500'}`}>
                            <CheckCircle2 size={80} />
                        </div>
                        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide">Overall Attendance</p>
                        <div className={`text-4xl font-extrabold mt-2 ${stats.overallPercentage >= 75 ? 'text-emerald-600' : stats.overallPercentage >= 65 ? 'text-amber-600' : 'text-red-600'}`}>
                            {stats.overallPercentage}%
                        </div>
                        <div className="mt-2 text-xs font-medium text-gray-400">
                            Across {semesterList.length} semesters
                        </div>
                    </div>

                    {/* Classes Stats */}
                    <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm">
                        <p className="text-sm font-bold text-gray-500 uppercase tracking-wide">Class Participation</p>
                        <div className="flex items-end gap-2 mt-2">
                             <div className="text-4xl font-extrabold text-indigo-600">{stats.grandTotalAttended}</div>
                             <div className="text-lg font-bold text-gray-400 mb-1">/ {stats.grandTotalClasses}</div>
                        </div>
                        <div className="mt-2 text-xs font-medium text-gray-400">
                            Total classes conducted vs attended
                        </div>
                    </div>

                    {/* Status Card */}
                    <div className={`p-6 rounded-2xl border shadow-sm flex flex-col justify-center items-center text-center ${
                        stats.statusColor === 'emerald' ? 'bg-emerald-50 border-emerald-100' : 
                        stats.statusColor === 'amber' ? 'bg-amber-50 border-amber-100' : 
                        'bg-red-50 border-red-100'
                    }`}>
                        {stats.statusColor === 'emerald' ? <CheckCircle2 className="text-emerald-600 mb-2" size={32} /> : 
                         stats.statusColor === 'amber' ? <AlertCircle className="text-amber-600 mb-2" size={32} /> : 
                         <XCircle className="text-red-600 mb-2" size={32} />
                        }
                        <div className={`text-lg font-bold ${
                            stats.statusColor === 'emerald' ? 'text-emerald-800' : 
                            stats.statusColor === 'amber' ? 'text-amber-800' : 
                            'text-red-800'
                        }`}>
                            {stats.status}
                        </div>
                         <p className={`text-xs mt-1 font-medium ${
                            stats.statusColor === 'emerald' ? 'text-emerald-600' : 
                            stats.statusColor === 'amber' ? 'text-amber-600' : 
                            'text-red-600'
                        }`}>
                            {stats.statusColor === 'emerald' ? 'You are eligible for university exams.' : 'Improvement needed for eligibility.'}
                        </p>
                    </div>
                </div>

                {/* 3. Detailed Academic Record (Accordions) */}
                <div className="space-y-4">
                    <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                        <BookOpen size={20} className="text-indigo-600" /> Academic Record
                    </h3>

                    {semesterList.map((semData) => {
                         const isExpanded = expandedSemester === semData.semester;
                         
                         return (
                            <div key={semData.semester} className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden transition-all duration-300">
                                {/* Accordion Header */}
                                <button 
                                    onClick={() => setExpandedSemester(isExpanded ? null : semData.semester)}
                                    className={`w-full p-5 flex items-center justify-between transition-colors ${isExpanded ? 'bg-gray-50' : 'bg-white hover:bg-gray-50'}`}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${isExpanded ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                            {semData.semester}
                                        </div>
                                        <div className="text-left">
                                            <div className="font-bold text-gray-900 text-lg">Semester {semData.semester}</div>
                                            <div className="text-xs text-gray-500 font-medium">
                                                {semData.totalClasses} Classes • {semData.percentage}% Attendance
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className={`px-3 py-1 rounded-full text-xs font-bold border ${
                                            parseFloat(semData.percentage) >= 75 ? 'bg-green-50 text-green-700 border-green-200' : 
                                            parseFloat(semData.percentage) >= 65 ? 'bg-yellow-50 text-yellow-700 border-yellow-200' : 
                                            'bg-red-50 text-red-700 border-red-200'
                                        }`}>
                                            {semData.percentage}%
                                        </div>
                                        {isExpanded ? <ChevronUp className="text-gray-400" size={20} /> : <ChevronDown className="text-gray-400" size={20} />}
                                    </div>
                                </button>

                                {/* Accordion Content */}
                                <AnimatePresence>
                                    {isExpanded && (
                                        <motion.div 
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: "auto", opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            transition={{ duration: 0.2 }}
                                        >
                                            <div className="border-t border-gray-200">
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-left">
                                                         <thead className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500 font-semibold border-b border-gray-200">
                                                             <tr>
                                                                 <th className="px-6 py-4">Subject Info</th>
                                                                 <th className="px-6 py-4 text-center">Total Planned</th>
                                                                 <th className="px-6 py-4 text-center">Held</th>
                                                                 <th className="px-6 py-4 text-center">Attended</th>
                                                                 <th className="px-6 py-4 text-center">Performance</th>
                                                                 <th className="px-6 py-4 text-right">Last Updated</th>
                                                             </tr>
                                                         </thead>
                                                         <tbody className="divide-y divide-gray-100">
                                                             {semData.subjects.map((sub, idx) => {
                                                                 const subPercentage = sub.conducted > 0 ? ((sub.attended / sub.conducted) * 100).toFixed(0) : 0;
                                                                 
                                                                 return (
                                                                     <tr key={idx} className="hover:bg-gray-50/80 transition-colors group">
                                                                         <td className="px-6 py-4">
                                                                             <div className="flex items-center gap-3">
                                                                                 <span className="font-mono text-xs font-bold bg-gray-100 text-gray-600 px-2 py-1 rounded border border-gray-200">
                                                                                     {sub.subjectCode}
                                                                                 </span>
                                                                                 <span className="font-bold text-gray-800 text-sm">{sub.subjectName}</span>
                                                                             </div>
                                                                         </td>
                                                                         <td className="px-6 py-4 text-center">
                                                                              <span className="text-xs font-bold text-gray-400 border border-gray-200 px-2 py-1 rounded bg-gray-50">
                                                                                {sub.planned || '-'}
                                                                              </span>
                                                                         </td>
                                                                         <td className="px-6 py-4 text-center text-sm font-medium text-gray-600">
                                                                             {sub.conducted}
                                                                         </td>
                                                                         <td className="px-6 py-4 text-center">
                                                                             <span className="font-bold text-gray-900">{sub.attended}</span>
                                                                         </td>
                                                                         <td className="px-6 py-4 text-center">
                                                                             <div className="flex flex-col items-center">
                                                                                 <div className="text-sm font-bold text-gray-900 mb-1">{subPercentage}%</div>
                                                                                 {getStatusBadge(subPercentage)}
                                                                             </div>
                                                                         </td>
                                                                         <td className="px-6 py-4 text-right">
                                                                             <div className="flex items-center justify-end gap-1 text-xs text-gray-400">
                                                                                 <Clock size={12} />
                                                                                 {sub.lastUpdated}
                                                                             </div>
                                                                         </td>
                                                                     </tr>
                                                                 );
                                                             })}
                                                         </tbody>
                                                     </table>
                                                </div>
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                         );
                    })}
                </div>

            </div>
        </DashboardLayout>
    );
};

export default StudentAttendanceView;
