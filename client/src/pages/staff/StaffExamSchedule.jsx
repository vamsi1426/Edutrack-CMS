import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, collection, getDocs } from 'firebase/firestore';
import { Calendar, Clock, MapPin, UserCheck } from 'lucide-react';

const StaffExamSchedule = () => {
    const { currentUser } = useAuth();
    const [fullSchedule, setFullSchedule] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all'); // all | my-duty
    const [myName, setMyName] = useState('');

    useEffect(() => {
        const fetchSchedule = async () => {
            if (!currentUser) return;
            setLoading(true);

            try {
                // 1. Get logged-in staff's full name from Firebase
                const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
                const staffName = userDoc.exists() ? (userDoc.data().fullName || '') : '';
                setMyName(staffName);

                // 2. Fetch ALL documents in exam_schedules collection
                const schedulesSnap = await getDocs(collection(db, 'exam_schedules'));

                // 3. Get academic structure to resolve IDs → Names
                const structDoc = await getDoc(doc(db, 'institution', 'academic_structure'));
                const academicData = structDoc.exists() ? structDoc.data() : {};

                let allExams = [];

                schedulesSnap.forEach(schedDoc => {
                    const data = schedDoc.data();
                    const examsMap = data.exams || {}; // { subjectId: { type, date, startTime, endTime, hall, invigilator } }

                    // Resolve subject names from academic structure
                    const subjects = academicData.subjects || [];

                    Object.entries(examsMap).forEach(([subjectId, examDetails]) => {
                        if (!examDetails.date && !examDetails.type) return; // skip empty entries

                        const subjectInfo = subjects.find(s => s.id === subjectId) || {};

                        allExams.push({
                            id: subjectId,
                            name: subjectInfo.name || subjectId,
                            code: subjectInfo.code || '',
                            type: examDetails.type || '',
                            date: examDetails.date || '',
                            startTime: examDetails.startTime || '',
                            endTime: examDetails.endTime || '',
                            hall: examDetails.hall || '',
                            invigilator: examDetails.invigilator || '',
                            // Context info from schedule doc
                            courseId: data.courseId || '',
                            branchId: data.branchId || '',
                            semester: data.semester || '',
                        });
                    });
                });

                // Sort by date ascending
                allExams.sort((a, b) => {
                    if (a.date && !b.date) return -1;
                    if (!a.date && b.date) return 1;
                    if (a.date && b.date) return new Date(a.date) - new Date(b.date);
                    return 0;
                });

                setFullSchedule(allExams);
            } catch (err) {
                console.error('Error fetching staff exam schedule:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchSchedule();
    }, [currentUser]);

    const displayedSchedule = filter === 'my-duty'
        ? fullSchedule.filter(e => e.invigilator === myName)
        : fullSchedule;

    return (
        <DashboardLayout role="staff">
            <div className="space-y-8 pb-10">
                {/* Header */}
                <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-center gap-6">
                    <div>
                        <h1 className="text-2xl font-extrabold text-gray-900">Examination Duties</h1>
                        <p className="text-gray-500 mt-1">View allocated invigilation duties and exam schedules.</p>
                    </div>

                    <div className="flex bg-gray-100 p-1 rounded-xl">
                        <button
                            onClick={() => setFilter('all')}
                            className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all ${filter === 'all' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            All Exams
                        </button>
                        <button
                            onClick={() => setFilter('my-duty')}
                            className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${filter === 'my-duty' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                        >
                            <UserCheck size={16} /> My Duties
                        </button>
                    </div>
                </div>

                {/* Content */}
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-4"></div>
                        <p className="text-gray-400 font-medium">Loading exam schedule...</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {displayedSchedule.length === 0 ? (
                            <div className="col-span-full py-20 text-center text-gray-400">
                                {filter === 'my-duty' ? 'No duties assigned to you yet.' : 'No exam schedules published yet.'}
                            </div>
                        ) : (
                            displayedSchedule.map((exam, idx) => (
                                <div key={idx} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
                                    {exam.invigilator === myName && (
                                        <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] uppercase font-bold px-3 py-1 rounded-bl-xl">
                                            Assigned to You
                                        </div>
                                    )}

                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <h3 className="font-bold text-lg text-gray-900">{exam.name}</h3>
                                            <span className="text-xs font-mono text-gray-400 bg-gray-50 px-2 py-1 rounded">{exam.code}</span>
                                        </div>
                                        <span className={`px-3 py-1 rounded-lg text-xs font-bold border ${exam.type?.includes('Assign') ? 'bg-purple-50 border-purple-100 text-purple-700' : 'bg-red-50 border-red-100 text-red-700'}`}>
                                            {exam.type || 'Exam'}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 text-sm">
                                        <div className="flex items-center gap-3 text-gray-600">
                                            <Calendar size={18} className="text-gray-400" />
                                            <span className="font-semibold">{exam.date || 'TBA'}</span>
                                        </div>
                                        <div className="flex items-center gap-3 text-gray-600">
                                            <Clock size={18} className="text-gray-400" />
                                            <span>{exam.startTime && exam.endTime ? `${exam.startTime} - ${exam.endTime}` : 'TBA'}</span>
                                        </div>
                                        <div className="flex items-center gap-3 text-gray-600">
                                            <MapPin size={18} className="text-gray-400" />
                                            <span>Hall: <b className="text-gray-900">{exam.hall || 'TBA'}</b></span>
                                        </div>
                                        <div className="flex items-center gap-3 text-gray-600">
                                            <UserCheck size={18} className="text-gray-400" />
                                            <span className="truncate" title={exam.invigilator}>{exam.invigilator || 'Unassigned'}</span>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
};

export default StaffExamSchedule;
