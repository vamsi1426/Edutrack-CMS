import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, collection, query, orderBy, limit, getDocs, where, updateDoc } from 'firebase/firestore';
import { Calendar, Clock, BookOpen, AlertCircle, TrendingUp, CheckCircle, GraduationCap, ArrowRight, Bell, Zap, MoreHorizontal } from 'lucide-react';

const StudentDashboard = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const [student, setStudent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [greeting, setGreeting] = useState('');
    const [nextExam, setNextExam] = useState(null);
    const [notices, setNotices] = useState([]);
    const [timetable, setTimetable] = useState({});
    const [attendancePercent, setAttendancePercent] = useState(null); // real computed value

    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const timeColumns = [
        { label: '9:00 - 9:50', type: 'class' },
        { label: '9:50 - 10:40', type: 'class' },
        { label: '10:40 - 11:00', type: 'break', name: 'Break' },
        { label: '11:00 - 11:50', type: 'class' },
        { label: '11:50 - 12:40', type: 'class' },
        { label: '12:40 - 1:30', type: 'break', name: 'Lunch' },
        { label: '1:30 - 2:20', type: 'class' },
        { label: '2:20 - 3:00', type: 'class' },
    ];

    useEffect(() => {
        // ... Greeting ...
        const hour = new Date().getHours();
        if (hour < 12) setGreeting('Good Morning');
        else if (hour < 18) setGreeting('Good Afternoon');
        else setGreeting('Good Evening');

        const fetchStudentData = async () => {
            if (!currentUser) return;
            try {
                // 1. Fetch Student Profile
                const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
                if (userDoc.exists()) {
                    const data = userDoc.data();
                    setStudent(data);

                    // 2. Fetch Notices (Dynamic)
                    try {
                        const noticesRef = collection(db, 'notices');
                        // Fetch slightly more to account for filtering
                        const qN = query(noticesRef, orderBy('rawDate', 'desc'), limit(20)); 
                        const noticeSnap = await getDocs(qN);
                        const allNotices = noticeSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                        
                        // Filter relevant notices
                        const relevant = allNotices.filter(n => {
                            if (!n.audience || n.audience.type === 'All') return true;
                            if (n.audience.course && n.audience.course !== data.course) return false;
                            if (n.audience.branch && n.audience.branch !== data.branch) return false;
                            // Relax semester filter to show 'previous' or 'general' notices? 
                            // Strict for now: if semester matches or is undefined
                            if (n.audience.semester && n.audience.semester != (data.currentSemester || 1)) return false;
                            return true;
                        });
                        setNotices(relevant.slice(0, 5));
                    } catch (nErr) {
                        console.error("Error fetching notices:", nErr);
                    }

                    // 3. Fetch Next Exam Info
                    const currentSem = data.currentSemester || 1;
                    const courseName = data.course;
                    const branchName = data.branch;
                    // ... (rest of next exam logic) ...
                    // A. Get Structure for Subject Names
                    const structDoc = await getDoc(doc(db, 'institution', 'academic_structure'));
                    if (structDoc.exists()) {
                        const academicData = structDoc.data();
                        
                        // Resovle IDs
                        const courseObj = academicData.courses?.find(c => c.name === courseName);
                        // ...
                        const branchObj = academicData.branches?.find(b => b.name === branchName && b.courseId === courseObj?.id);
                        const courseId = courseObj?.id || courseName;
                        const branchId = branchObj?.id || branchName;

                        // B. Get Schedule
                        const scheduleId = `exam_${courseId}_${branchId}_${currentSem}`;
                        const scheduleDoc = await getDoc(doc(db, "exam_schedules", scheduleId));
                        
                        if (scheduleDoc.exists()) {
                            const scheduleData = scheduleDoc.data().exams || {};
                            // Find next exam
                            const today = new Date();
                            today.setHours(0,0,0,0);

                            let upcoming = null;
                            let minDiff = Infinity;

                            Object.entries(scheduleData).forEach(([subId, details]) => {
                                if (details.date) {
                                    const examDate = new Date(details.date);
                                    if (examDate >= today) {
                                        const diff = examDate - today;
                                        if (diff < minDiff) {
                                            minDiff = diff;
                                            
                                            // Resolve Subject Name
                                            const subInfo = academicData.subjects?.find(s => s.id === subId);
                                            upcoming = {
                                                subject: subInfo?.name || "Unknown Subject",
                                                date: details.date,
                                                type: details.type,
                                                daysLeft: Math.ceil(diff / (1000 * 60 * 60 * 24))
                                            };
                                        }
                                    }
                                }
                            });
                            setNextExam(upcoming);
                        }
                    }

                    // 4. Fetch Timetable
                    const sectionId = `${data.branch}-${data.section}`; // e.g. 'CSE-A'
                    const timetableId = `${sectionId}_Sem${currentSem}`; // e.g. 'CSE-A_Sem1'
                    
                    try {
                        const ttDoc = await getDoc(doc(db, 'timetables', timetableId));
                        if (ttDoc.exists()) {
                            setTimetable(ttDoc.data().schedule || {});
                        }
                    } catch (ttErr) {
                        console.error("Timetable fetch error:", ttErr);
                    }

                    // 5. Compute Real Attendance From Records (same as StudentAttendanceView)
                    try {
                        const attQuery = query(
                            collection(db, 'attendance_records'),
                            where('course', '==', data.course),
                            where('branch', '==', data.branch),
                            where('section', '==', data.section)
                        );
                        const attSnap = await getDocs(attQuery);
                        
                        let grandConducted = 0;
                        let grandAttended = 0;
                        const roll = (data.rollNumber || '').toUpperCase().trim();

                        attSnap.docs.forEach(d => {
                            const rec = d.data();
                            // Each doc = one class session
                            // rec.students = [{ uid, rollNumber, status: 'Present'|'Absent' }]
                            if (rec.students && Array.isArray(rec.students)) {
                                grandConducted++;
                                const studentRecord = rec.students.find(
                                    s => s.uid === currentUser.uid || 
                                    (s.rollNumber || '').toUpperCase().trim() === roll
                                );
                                if (studentRecord && studentRecord.status === 'Present') {
                                    grandAttended++;
                                }
                            }
                        });

                        const computed = grandConducted > 0
                            ? Math.round((grandAttended / grandConducted) * 100)
                            : null;
                        
                        setAttendancePercent(computed);

                        // Sync back to user profile so dashboard card shows correct value
                        if (computed !== null && computed !== data.attendancePercentage) {
                            await updateDoc(doc(db, 'users', currentUser.uid), {
                                attendancePercentage: computed
                            });
                        }
                    } catch (attErr) {
                        console.error('Attendance calc error:', attErr);
                        setAttendancePercent(data.attendancePercentage || 0);
                    }

                }
            } catch (error) {
                console.error("Error fetching student profile:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchStudentData();
    }, [currentUser]);

    if (loading) {
        return (
            <DashboardLayout role="student">
                <div className="flex h-[50vh] items-center justify-center">
                    <div className="text-indigo-600 font-bold animate-pulse">Loading Dashboard...</div>
                </div>
            </DashboardLayout>
        );
    }

    if (!student) return <div className="p-10 text-center">Student profile not found.</div>;

    const currentDayName = days[new Date().getDay() - 1] || "Monday"; 

    // Derived Stats
    const cgpa = student.currentCgpa || "N/A";
    // Use dynamically computed attendance, fallback to stored, fallback to 0
    const attendanceVal = attendancePercent !== null ? attendancePercent : (student.attendancePercentage || 0);

    return (
        <DashboardLayout role="student">
            <div className="max-w-7xl mx-auto space-y-8 pb-10">
                
                {/* --- HERO SECTION --- */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-6">
                    <div>
                        <h1 
                            className="text-4xl font-extrabold text-gray-900 tracking-tight"
                        >
                            {greeting}, {student.firstName} 👋
                        </h1>
                        <p className="text-gray-500 mt-2 font-medium">
                            {student.course} • {student.branch} • Year {student.currentYear || 1}
                        </p>
                    </div>
                </div>

                {/* --- BENTO GRID STATS --- */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    
                    {/* 1. ACADEMIC PERFORMANCE */}
                    <div 
                        className="md:col-span-4 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm relative overflow-hidden group"
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                            <TrendingUp size={80} className="text-indigo-600" />
                        </div>
                        <div className="relative z-10">
                            <div className="flex items-center gap-2 mb-2">
                                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                                    <GraduationCap size={20} />
                                </div>
                                <span className="font-bold text-gray-600 text-sm uppercase tracking-wider">Current CGPA</span>
                            </div>
                            <div className="flex items-baseline gap-2 mt-2">
                                <span className="text-5xl font-extrabold text-indigo-900">{cgpa}</span>
                            </div>
                            <p className="text-gray-400 text-xs mt-4 font-medium">Academic Standing: {cgpa > 7.5 ? 'Good' : 'Average'}</p>
                        </div>
                    </div>

                    {/* 2. ATTENDANCE CARD */}
                    <div 
                        className="md:col-span-4 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm relative overflow-hidden group"
                    >
                        <div className="flex justify-between items-start">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <div className="p-2 bg-green-50 text-green-600 rounded-xl">
                                        <CheckCircle size={20} />
                                    </div>
                                    <span className="font-bold text-gray-600 text-sm uppercase tracking-wider">Attendance</span>
                                </div>
                                <div className="mt-2">
                                    <span className={`text-5xl font-extrabold ${attendanceVal >= 75 ? 'text-green-700' : 'text-yellow-600'}`}>
                                        {attendanceVal}%
                                    </span>
                                </div>
                                <button 
                                    onClick={() => navigate('/student/attendance-view')}
                                    className="mt-4 text-xs font-bold text-gray-900 flex items-center gap-1 hover:gap-2 transition-all"
                                >
                                    View Detailed Report <ArrowRight size={12} />
                                </button>
                            </div>
                            
                            {/* Mini Circular Chart Visual */}
                            <div className="relative w-24 h-24">
                                <svg className="w-full h-full transform -rotate-90">
                                    <circle cx="48" cy="48" r="40" stroke="#f1f5f9" strokeWidth="8" fill="transparent" />
                                    <circle cx="48" cy="48" r="40" stroke={attendanceVal >= 75 ? "#16a34a" : "#ca8a04"} strokeWidth="8" fill="transparent" strokeDasharray={251} strokeDashoffset={251 - (251 * attendanceVal) / 100} strokeLinecap="round" />
                                </svg>
                            </div>
                        </div>
                    </div>

                    {/* 3. QUICK ACTIONS / ALERTS */}
                    <div 
                        className="md:col-span-4 bg-gradient-to-br from-indigo-900 to-blue-800 rounded-3xl p-6 text-white shadow-lg shadow-indigo-200 relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-5 rounded-full -mr-10 -mt-10 blur-2xl"></div>
                        <div className="relative z-10 flex flex-col justify-between h-full">
                            {nextExam ? (
                                <>
                                    <div>
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="p-2 bg-white/10 rounded-xl backdrop-blur-sm">
                                                <Zap size={20} />
                                            </div>
                                            <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider animate-pulse">Live</span>
                                        </div>
                                        <h3 className="text-xl font-bold truncate" title={nextExam.subject}>
                                            Upcoming: {nextExam.subject}
                                        </h3>
                                        <p className="text-indigo-200 text-sm mt-1">{nextExam.type}</p>
                                    </div>
                                    <div className="mt-6">
                                        <div className="flex items-center gap-3 text-sm font-medium bg-black/20 p-3 rounded-xl backdrop-blur-sm border border-white/10">
                                            <Clock size={16} className="text-indigo-300" />
                                            <span>In {nextExam.daysLeft} Days • {new Date(nextExam.date).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <div className="flex flex-col items-center justify-center h-full text-center">
                                    <div className="p-3 bg-white/10 rounded-full mb-3">
                                        <CheckCircle size={24} className="text-indigo-200" />
                                    </div>
                                    <h3 className="text-lg font-bold">No Exams Scheduled</h3>
                                    <p className="text-indigo-200 text-xs mt-1">You are all caught up!</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    
                    {/* --- MAIN COLUMN: TIMETABLE --- */}
                    <div className="lg:col-span-8 space-y-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                <Calendar className="text-indigo-600" size={24} /> Today's Schedule
                            </h2>
                            <span className="text-sm font-bold text-gray-400 bg-gray-100 px-3 py-1 rounded-full">{currentDayName}</span>
                        </div>

                        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                           <div className="overflow-x-auto pb-2">
                                <div className="flex min-w-full p-6 gap-4">
                                    {timeColumns.map((col, idx) => {
                                        if (col.type === 'break') return null;
                                        
                                        // Construct Key to look up
                                        // Key format: 'Branch-Section-Day-Index' e.g. 'CSE-A-Monday-0'
                                        const sectionId = `${student.branch}-${student.section}`;
                                        const cellKey = `${sectionId}-${currentDayName}-${idx}`;
                                        const subject = timetable[cellKey] || null;

                                        return (
                                            <div 
                                                key={idx} 
                                                className={`min-w-[160px] p-5 rounded-2xl border-l-4 flex-shrink-0 ${
                                                    subject 
                                                    ? "bg-indigo-50 border-indigo-500 shadow-sm" 
                                                    : "bg-gray-50 border-gray-200 opacity-60"
                                                }`}
                                            >
                                                <span className="text-xs font-bold text-gray-400 block mb-2">{col.label}</span>
                                                <h4 className={`text-lg font-bold ${subject ? "text-indigo-900" : "text-gray-400"}`}>
                                                    {subject || "Free Period"}
                                                </h4>
                                            </div>
                                        )
                                    })}
                                </div>
                           </div>
                        </div>

                        {/* Quick Links Row */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {[
                                { label: "Smart Search", icon: <BookOpen />, path: "/student/smart-search", color: "text-blue-600", bg: "bg-blue-50" },
                                { label: "Study Material", icon: <MoreHorizontal />, path: "/student/materials", color: "text-purple-600", bg: "bg-purple-50" },
                                { label: "Fee Payment", icon: <TrendingUp />, path: "/student/fees", color: "text-green-600", bg: "bg-green-50" },
                                { label: "Profile", icon: <AlertCircle />, path: "/student/profile", color: "text-orange-600", bg: "bg-orange-50" },
                            ].map((item, i) => (
                                <button key={i} onClick={() => navigate(item.path)} className="bg-white p-4 rounded-2xl border border-gray-100 hover:shadow-md transition-all flex flex-col items-center justify-center gap-3 h-32">
                                    <div className={`p-3 rounded-xl ${item.bg} ${item.color}`}>
                                        {item.icon}
                                    </div>
                                    <span className="font-bold text-gray-700 text-sm">{item.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* --- RIGHT COLUMN: NOTICES --- */}
                    <div className="lg:col-span-4 space-y-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                <Bell className="text-yellow-500" size={24} /> Notice Board
                            </h2>
                        </div>

                        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-2">
                            {notices.map((notice, i) => (
                                <div key={i} className="p-4 border-b border-gray-50 last:border-0 hover:bg-gray-50 rounded-2xl transition-colors cursor-pointer group">
                                    <div className="flex justify-between items-start mb-2">
                                        <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase ${
                                            notice.tag === 'Exam' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                                        }`}>
                                            {notice.tag}
                                        </span>
                                        <span className="text-xs text-gray-400 font-medium">{notice.date}</span>
                                    </div>
                                    <h4 className="font-bold text-gray-800 text-sm leading-snug group-hover:text-indigo-600 transition-colors">
                                        {notice.title}
                                    </h4>
                                </div>
                            ))}
                            <button className="w-full py-3 text-center text-xs font-bold text-gray-500 hover:text-indigo-600 uppercase tracking-widest border-t border-gray-50">
                                View All Notices
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

export default StudentDashboard;
