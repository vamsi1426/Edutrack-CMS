import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc } from 'firebase/firestore';
import { Calendar, Layers, MapPin, User, Search, Filter } from 'lucide-react';

const StudentExamSchedule = () => {
    const { currentUser } = useAuth();
    const [schedule, setSchedule] = useState([]);
    const [loading, setLoading] = useState(true);


    useEffect(() => {
        const fetchSchedule = async () => {
            if (!currentUser) return;
            setLoading(true);

            try {
                // 1. Fetch Student Profile
                const userDoc = await getDoc(doc(db, "users", currentUser.uid));
                if (!userDoc.exists()) {
                    setLoading(false);
                    return;
                }
                const profile = userDoc.data();


                // Default to Sem 1 if not set
                const currentSem = profile.currentSemester || 1;
                const courseName = profile.course; // e.g. "B.Tech"
                const branchName = profile.branch; // e.g. "CSE"

                // 2. Fetch Academic Structure to get Subject List (Source of Truth for IDs)
                // Note: Admin uses 'institution/academic_structure' to build the schedule
                const structDoc = await getDoc(doc(db, 'institution', 'academic_structure'));
                if (!structDoc.exists()) {
                    console.error("Academic structure not found.");
                    setLoading(false);
                    return;
                }
                const academicData = structDoc.data();
                
                // We need to match Course/Branch Names to IDs if the structure uses IDs.
                // ExaminationTimetable works with IDs (courseId, branchId).
                // But Student Profile stores Names.
                // Let's resolve Names to IDs.
                const courseObj = academicData.courses?.find(c => c.name === courseName);
                const branchObj = academicData.branches?.find(b => b.name === branchName && b.courseId === courseObj?.id);

                const courseId = courseObj?.id || courseName;
                const branchId = branchObj?.id || branchName;

                // 3. Filter Subjects for this Semester
                // Subjects use courseId and branchId
                const relevantSubjects = academicData.subjects?.filter(sub => 
                    sub.courseId === courseId &&
                    sub.branchId === branchId &&
                    Number(sub.semester) === Number(currentSem)
                ) || [];

                // 4. Fetch the Exam Schedule Doc
                // ID Format: exam_{courseId}_{branchId}_{semester}
                const scheduleId = `exam_${courseId}_${branchId}_${currentSem}`;
                const scheduleDoc = await getDoc(doc(db, "exam_schedules", scheduleId));
                const scheduleData = scheduleDoc.exists() ? scheduleDoc.data().exams : {};

                // 5. Merge Data
                // Map relevant subjects to their exam details if available
                const mergedSchedule = relevantSubjects.map(sub => {
                    const examDetails = scheduleData[sub.id] || {};
                    // Only include if scheduled or show as TBA?
                    // Let's show all subjects for the semester so student knows what's pending too
                    return {
                        id: sub.id,
                        name: sub.name,
                        code: sub.code,
                        ...examDetails // type, date, startTime, hall, invigilator
                    };
                });

                // Sort: Scheduled exams first, then by date
                mergedSchedule.sort((a, b) => {
                    if (a.date && !b.date) return -1;
                    if (!a.date && b.date) return 1;
                    if (a.date && b.date) return new Date(a.date) - new Date(b.date);
                    return 0;
                });

                setSchedule(mergedSchedule);

            } catch (err) {
                console.error("Error fetching exam schedule:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchSchedule();
    }, [currentUser]);

    const getStatusColor = (type) => {
        if (!type) return 'bg-gray-50 text-gray-500 border-gray-100';
        if (type.includes('Assignment')) return 'bg-purple-50 text-purple-700 border-purple-200';
        if (type.includes('Mid')) return 'bg-blue-50 text-blue-700 border-blue-200';
        if (type.includes('Semester')) return 'bg-red-50 text-red-700 border-red-200';
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    };

    return (
        <DashboardLayout role="student">
            <div className="space-y-6 pb-10">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-4">
                    <div>
                        <h1 className="text-3xl font-extrabold text-gray-900">Exam Schedule</h1>
                        <p className="text-gray-500 mt-1">Timetable for Exams, Internals & Assignments.</p>
                    </div>
                </div>

                {/* Main Content */}
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden min-h-[400px]">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mb-4"></div>
                            <p className="text-gray-400 font-medium">Loading schedule...</p>
                        </div>
                    ) : schedule.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                             <Calendar size={48} className="mb-4 opacity-50" />
                             <p>No subjects found for current semester.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-gray-50/50 text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100">
                                        <th className="p-6">Date & Time</th>
                                        <th className="p-6">Subject Details</th>
                                        <th className="p-6">Examination</th>
                                        <th className="p-6">Location</th>
                                        <th className="p-6">Invigilator / In-charge</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {schedule.map((exam, idx) => (
                                        <tr key={idx} className="hover:bg-gray-50 transition-colors group">
                                            <td className="p-6 align-top">
                                                <div className="flex flex-col">
                                                    <span className={`font-bold text-lg ${exam.date ? 'text-gray-900' : 'text-gray-400'}`}>
                                                        {exam.date ? new Date(exam.date).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : 'Date TBA'}
                                                    </span>
                                                    <span className="text-sm text-gray-500 font-medium">
                                                        {exam.startTime ? `${exam.startTime} - ${exam.endTime || '?'}` : '--:--'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="p-6 align-top">
                                                <div className="font-bold text-gray-900 text-lg">{exam.name}</div>
                                                <div className="text-xs text-gray-400 font-mono mt-1">{exam.code}</div>
                                            </td>
                                            <td className="p-6 align-top">
                                                <span className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${getStatusColor(exam.type)}`}>
                                                    {exam.type || 'Scheduled Class'}
                                                </span>
                                            </td>
                                            <td className="p-6 align-top">
                                                <div className="flex items-center gap-2 text-gray-700 font-medium">
                                                    <MapPin size={16} className="text-gray-400" />
                                                    {exam.hall || 'TBA'}
                                                </div>
                                            </td>
                                            <td className="p-6 align-top">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                                                        <User size={16} />
                                                    </div>
                                                    <div>
                                                        <div className="text-sm font-semibold text-gray-900">{exam.invigilator || 'TBD'}</div>
                                                        <div className="text-xs text-gray-400">Faculty In-charge</div>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </DashboardLayout>
    );
};

export default StudentExamSchedule;
