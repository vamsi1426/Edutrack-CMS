import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, getDoc, collection, query, where, getCountFromServer } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../contexts/AuthContext';
import DashboardLayout from '../../components/DashboardLayout';
import { motion } from 'framer-motion'; // eslint-disable-line
import { Calendar, Clock, BookOpen, CheckSquare, Upload, Users, Bell } from 'lucide-react';

const StaffDashboard = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    
    const [profile, setProfile] = useState(null);
    const [schedule, setSchedule] = useState({});
    const [studentCount, setStudentCount] = useState(0);

    // Load Data
    useEffect(() => {
        const fetchData = async () => {
            if (!currentUser) return;
            
            try {
                // 1. Fetch Profile (for department/designation)
                const userDocRef = doc(db, 'users', currentUser.uid);
                const userDocSnap = await getDoc(userDocRef);
                if (userDocSnap.exists()) {
                    setProfile(userDocSnap.data());
                }

                // 2. Fetch Schedule
                const scheduleDocRef = doc(db, 'timetables', currentUser.uid);
                const scheduleDocSnap = await getDoc(scheduleDocRef);
                if (scheduleDocSnap.exists()) {
                    setSchedule(scheduleDocSnap.data().schedule || {});
                }

                // 3. Fetch Student Count
                const coll = collection(db, "users");
                const q = query(coll, where("role", "==", "student"));
                const snapshot = await getCountFromServer(q);
                setStudentCount(snapshot.data().count);

            } catch (error) {
                console.error("Error fetching dashboard data:", error);
            }
        };

        fetchData();
    }, [currentUser]);

    // Helper to group schedule by day for display
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const timeSlots = [
        "9:00 - 10:00", "10:00 - 11:00", "11:00 - 12:00", 
        "12:00 - 1:00", "1:00 - 2:00", "2:00 - 3:00", "3:00 - 4:00"
    ];

    return (
        <DashboardLayout role="staff">
            <div className="space-y-8 pb-10">
                {/* 1. Welcome Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Welcome, {profile?.fullName || currentUser?.displayName || 'Staff Member'}</h1>
                        <p className="text-gray-500 mt-1">
                            {profile?.designation || 'Staff'} • {profile?.department || 'General'} Department
                        </p>
                    </div>
                    <div className="flex gap-3">
                         <div className="bg-white px-4 py-2 rounded-xl border border-gray-200 shadow-sm flex items-center gap-2 text-sm font-semibold text-gray-700">
                             <Clock size={16} className="text-blue-500" /> 
                             {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                         </div>
                    </div>
                </div>

                {/* 2. Quick Stats / Actions */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <motion.div 
                        whileHover={{ y: -5 }} 
                        onClick={() => navigate('/staff/attendance')}
                        className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl p-6 text-white shadow-lg shadow-blue-200 cursor-pointer"
                    >
                        <div className="flex justify-between items-start">
                            <div className="p-3 bg-white/20 rounded-xl"><CheckSquare size={24} /></div>
                            <span className="bg-white/20 px-2 py-1 rounded text-xs font-bold">Today</span>
                        </div>
                        <h3 className="mt-4 text-2xl font-bold">Mark Attendance</h3>
                        <p className="text-blue-100 text-sm mt-1">Record student presence for active classes.</p>
                    </motion.div>

                    <motion.div 
                        whileHover={{ y: -5 }} 
                        onClick={() => navigate('/staff/study-material')}
                        className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm cursor-pointer group hover:border-blue-200 transition-all"
                    >
                        <div className="flex justify-between items-start">
                             <div className="p-3 bg-purple-50 text-purple-600 rounded-xl group-hover:bg-purple-600 group-hover:text-white transition-colors"><Upload size={24} /></div>
                        </div>
                        <h3 className="mt-4 text-2xl font-bold text-gray-900">Upload Materials</h3>
                        <p className="text-gray-500 text-sm mt-1">Share notes and assignments.</p>
                    </motion.div>

                    <motion.div whileHover={{ y: -5 }} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
                         <div className="flex justify-between items-start">
                             <div className="p-3 bg-green-50 text-green-600 rounded-xl"><Users size={24} /></div>
                             <span className="text-2xl font-bold text-gray-900">{studentCount}</span>
                        </div>
                        <h3 className="mt-4 text-lg font-bold text-gray-900">Total Students</h3>
                        <p className="text-gray-500 text-sm mt-1">Across all batches.</p>
                    </motion.div>
                </div>

                {/* 3. My Timetable (Live from LocalStorage) */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                        <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                            <Calendar className="text-blue-600" size={20} /> My Weekly Schedule
                        </h2>
                        {Object.keys(schedule).length === 0 && (
                            <span className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded border border-amber-100 font-medium">
                                No schedule assigned yet
                            </span>
                        )}
                    </div>
                    
                    <div className="p-6 overflow-x-auto">
                        <table className="w-full min-w-[800px] border-collapse">
                            <thead>
                                <tr>
                                    <th className="p-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100 bg-gray-50/50 rounded-tl-xl w-32">
                                        Day / Time
                                    </th>
                                    {timeSlots.map((time, idx) => (
                                        <th key={idx} className="p-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100 bg-gray-50/50 min-w-[120px]">
                                            {time}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {days.map((day) => (
                                    <tr key={day} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="p-4 text-sm font-bold text-gray-700 border-r border-gray-50 bg-gray-50/30">
                                            {day}
                                        </td>
                                        {timeSlots.map((time, idx) => {
                                            const subject = schedule[`${day}-${time}`];
                                            return (
                                                <td key={idx} className="p-2 text-center border-r border-dashed border-gray-100 last:border-0">
                                                    {subject ? (
                                                        <div className="bg-blue-50 text-blue-700 px-3 py-2 rounded-lg text-sm font-semibold border border-blue-100 shadow-sm transition-all group-hover:shadow-md group-hover:scale-105">
                                                            {subject}
                                                        </div>
                                                    ) : (
                                                        <span className="text-gray-300 text-xs font-medium">-</span>
                                                    )}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

export default StaffDashboard;
