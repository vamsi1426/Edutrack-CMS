import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { User, Mail, Shield, Key, Phone, MapPin, Edit2, Save, X, BookOpen, GraduationCap, Calendar, Hash, Clock, CheckCircle, AlertCircle, TrendingUp, CreditCard } from 'lucide-react';

const StudentProfile = () => {
    const { currentUser } = useAuth();
    const [student, setStudent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState({ phone: '', address: '' });
    
    // Password state (Placeholder for now as Auth update is complex flow)
    const [passwordData, setPasswordData] = useState({ current: '', new: '', confirm: '' });

    useEffect(() => {
        const fetchProfile = async () => {
            if (!currentUser) return;
            try {
                const docSnap = await getDoc(doc(db, 'users', currentUser.uid));
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setStudent(data);
                    setEditForm({
                        phone: data.phone || '',
                        address: data.address || ''
                    });
                }
            } catch (err) {
                console.error("Error fetching profile:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchProfile();
    }, [currentUser]);

    const handleEditToggle = () => {
        if (isEditing && student) {
            // Cancel Update: Reset to original
            setEditForm({ phone: student.phone || '', address: student.address || '' });
        }
        setIsEditing(!isEditing);
    };

    const handleSave = async () => {
        if (!currentUser) return;
        try {
            await updateDoc(doc(db, 'users', currentUser.uid), {
                phone: editForm.phone,
                address: editForm.address
            });
            
            setStudent(prev => ({ ...prev, ...editForm }));
            setIsEditing(false);
            alert("Profile details updated successfully!");
        } catch (error) {
            console.error("Error updating profile:", error);
            alert("Failed to update profile.");
        }
    };

    const handlePasswordChange = () => {
        alert("Password update requires re-authentication. Feature coming soon.");
        setPasswordData({ current: '', new: '', confirm: '' });
    };
    
    // Safe getters for Date display
    const getYearFromDate = (dateStr) => {
        if (!dateStr) return 'N/A';
        return new Date(dateStr).getFullYear();
    };

    if (loading) {
        return (
            <DashboardLayout role="student">
                <div className="flex h-[50vh] items-center justify-center">
                    <div className="text-indigo-600 font-bold animate-pulse">Loading Profile...</div>
                </div>
            </DashboardLayout>
        );
    }

    if (!student) return <div className="p-10 text-center">Student profile not found.</div>;

    // Derived Display Values
    const displayName = student.firstName ? `${student.firstName} ${student.lastName}` : (student.name || 'Student');
    const avatarInitials = student.firstName ? `${student.firstName[0]}${student.lastName?.[0]||''}` : 'ST';
    const admissionYear = getYearFromDate(student.batchStart);

    return (
        <DashboardLayout role="student">
            <div className="max-w-5xl mx-auto pb-20 space-y-8">
                
                {/* --- 1. PROFILE HEADER --- */}
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden relative">
                    <div className="h-40 bg-gradient-to-r from-blue-700 to-indigo-800"></div>
                    <div className="px-8 pb-8 flex flex-col md:flex-row items-end gap-6 relative -mt-16">
                        {/* Avatar */}
                        <div className="w-32 h-32 bg-white p-1.5 rounded-full shadow-xl">
                            <div className="w-full h-full bg-slate-100 rounded-full flex items-center justify-center text-3xl font-bold text-slate-500 border-4 border-white">
                                {avatarInitials}
                            </div>
                        </div>
                        
                        {/* Name & Status */}
                        <div className="flex-1 pb-2">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div>
                                    <h1 className="text-3xl font-bold text-gray-900">{displayName}</h1>
                                    <p className="text-gray-500 font-medium flex items-center gap-2 mt-1">
                                        <GraduationCap size={16} /> {student.course} • {student.branch}
                                    </p>
                                </div>
                                <span className="px-4 py-2 bg-green-50 text-green-700 border border-green-200 font-bold rounded-xl text-sm flex items-center gap-2 self-start md:self-auto">
                                    <CheckCircle size={16} /> {student.status || 'Active'}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* --- LEFT COLUMN: DETAILS --- */}
                    <div className="lg:col-span-2 space-y-8">
                        
                        {/* 2. ACADEMIC INFO (READ-ONLY) */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                            <h3 className="font-bold text-gray-900 mb-6 flex items-center gap-2 border-b border-gray-50 pb-3">
                                <BookOpen className="text-blue-600" size={20} /> Academic Information
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <InfoItem label="Roll Number" value={student.rollNumber} icon={<Hash size={16} />} />
                                <InfoItem label="Admission Year" value={admissionYear} icon={<Calendar size={16} />} />
                                <InfoItem label="Current Year" value={student.currentYear ? `${student.currentYear} Year` : '-'} icon={<Clock size={16} />} />
                                <InfoItem label="Current Semester" value={student.currentSemester ? `${student.currentSemester} Semester` : '-'} icon={<TrendingUp size={16} />} />
                                <InfoItem label="Section" value={student.section ? `Section - ${student.section}` : 'N/A'} icon={<User size={16} />} />
                                <InfoItem label="Fee Type" value={student.feeType || 'Normal'} icon={<Shield size={16} />} fullWidth />
                            </div>
                            <div className="mt-6 p-4 bg-yellow-50 rounded-xl flex items-start gap-3 border border-yellow-100">
                                <AlertCircle className="text-yellow-600 shrink-0 mt-0.5" size={18} />
                                <p className="text-xs text-yellow-800 leading-relaxed">
                                    <strong>Note:</strong> Academic details are managed by the administration. To request corrections, please contact the Academic Cell manually.
                                </p>
                            </div>
                        </div>

                        {/* 3. PERSONAL INFO (EDITABLE) */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                            <div className="flex justify-between items-center mb-6 border-b border-gray-50 pb-3">
                                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                    <User className="text-indigo-600" size={20} /> Personal Details
                                </h3>
                                {!isEditing ? (
                                    <button 
                                        onClick={handleEditToggle}
                                        className="text-sm font-bold text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-2"
                                    >
                                        <Edit2 size={16} /> Edit Details
                                    </button>
                                ) : (
                                    <div className="flex gap-2">
                                        <button 
                                            onClick={handleEditToggle}
                                            className="text-gray-500 hover:bg-gray-100 p-2 rounded-lg"
                                        >
                                            <X size={20} />
                                        </button>
                                        <button 
                                            onClick={handleSave}
                                            className="text-green-600 hover:bg-green-50 px-3 py-1.5 rounded-lg font-bold flex items-center gap-2"
                                        >
                                            <Save size={16} /> Save
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-5">
                                <InfoItem label="Official Email" value={student.email} icon={<Mail size={16} />} locked />
                                
                                {/* Editable Fields */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-400 uppercase flex items-center gap-1.5">
                                            <Phone size={14} /> Phone Number
                                        </label>
                                        {isEditing ? (
                                            <input 
                                                type="tel"
                                                value={editForm.phone}
                                                onChange={(e) => setEditForm({...editForm, phone: e.target.value})}
                                                className="w-full p-2.5 bg-gray-50 border border-indigo-200 rounded-xl text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                                            />
                                        ) : (
                                            <p className="font-medium text-gray-900 text-sm py-2">{student.phone || 'N/A'}</p>
                                        )}
                                    </div>
                                    
                                    <div className="space-y-1.5">
                                        <label className="text-xs font-bold text-gray-400 uppercase flex items-center gap-1.5">
                                            <MapPin size={14} /> Address
                                        </label>
                                        {isEditing ? (
                                            <input 
                                                type="text"
                                                value={editForm.address}
                                                onChange={(e) => setEditForm({...editForm, address: e.target.value})}
                                                className="w-full p-2.5 bg-gray-50 border border-indigo-200 rounded-xl text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-100"
                                            />
                                        ) : (
                                            <p className="font-medium text-gray-900 text-sm py-2">{student.address || 'N/A'}</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* --- RIGHT COLUMN: STATUS & SYSTEM --- */}
                    <div className="space-y-8">
                        
                        {/* 4. SYSTEM STATUS CARDS */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm space-y-6">
                            <h3 className="font-bold text-gray-900 border-b border-gray-50 pb-3">Academic Standing</h3>
                            
                            {/* Attendance */}
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                                    {student.attendancePercentage || 0}%
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-gray-900">Attendance</p>
                                    <p className="text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded inline-block mt-1">
                                        {(student.attendancePercentage || 0) >= 75 ? 'Eligible' : 'Low Attendance'}
                                    </p>
                                </div>
                            </div>

                            {/* CGPA */}
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
                                    {student.currentCgpa || 'N/A'}
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-gray-900">Overall CGPA</p>
                                    <p className="text-xs text-gray-500">Last Semester Verified</p>
                                </div>
                            </div>

                            {/* Fees */}
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-xl bg-green-50 text-green-600 flex items-center justify-center">
                                    <CreditCard size={20} />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-gray-900">Fee Status</p>
                                    <p className="text-xs text-gray-500">{student.feeStatus || 'Pending'}</p>
                                </div>
                            </div>
                        </div>

                        {/* 5. SECURITY SETTINGS */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                            <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                                <Shield size={18} className="text-gray-400" /> Security
                            </h3>
                            <div className="space-y-3">
                                <input 
                                    type="password" 
                                    placeholder="Current Password" 
                                    value={passwordData.current}
                                    onChange={(e) => setPasswordData({ ...passwordData, current: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:border-gray-400" 
                                />
                                <input 
                                    type="password" 
                                    placeholder="New Password" 
                                    value={passwordData.new}
                                    onChange={(e) => setPasswordData({ ...passwordData, new: e.target.value })}
                                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:border-gray-400" 
                                />
                                <button 
                                    onClick={handlePasswordChange}
                                    className="w-full py-2.5 bg-gray-900 text-white rounded-xl text-xs font-bold hover:bg-gray-800 transition-colors shadow-lg shadow-gray-200"
                                >
                                    Update Password
                                </button>
                            </div>
                        </div>

                        {/* 6. METADATA */}
                        <div className="text-center text-xs text-gray-400 font-medium">
                            <p>Account Created: {student.createdAt ? new Date(student.createdAt).toLocaleDateString() : 'N/A'}</p>
                        </div>

                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

// Helper Component for Info Rows
const InfoItem = ({ label, value, icon, fullWidth = false, locked = false }) => (
    <div className={`${fullWidth ? 'col-span-1 md:col-span-2' : ''}`}>
        <label className="text-xs font-bold text-gray-400 uppercase mb-1.5 flex items-center gap-1.5">
            {icon} {label} {locked && <Shield size={10} className="text-gray-300" />}
        </label>
        <p className="font-medium text-gray-900 text-sm border-b border-gray-100 pb-1">{value}</p>
    </div>
);

export default StudentProfile;
