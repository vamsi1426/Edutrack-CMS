import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, deleteDoc, setDoc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import DashboardLayout from '../../components/DashboardLayout';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Search, Filter, Trash2, Edit2, ArrowUp, X, Check, Calendar, ChevronDown, Save, User } from 'lucide-react';

// --- Modal: Edit Staff ---
const EditStaffModal = ({ staff, branches, onClose, onSave }) => {
    const [formData, setFormData] = useState({
        fullName: staff?.fullName || staff?.name || '',
        department: staff?.department || '',
        designation: staff?.designation || '',
        subjects: Array.isArray(staff?.subjects) ? staff.subjects.join(', ') : (staff?.subjects || ''),
        phoneNumber: staff?.phoneNumber || ''
    });

    // useEffect removed - state initializes from props because component is re-mounted with unique key

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(staff.uid, {
            ...formData,
            // Convert subjects string back to array if needed, or keep as string. 
            // Previous code handled both, but let's standardize on Array for 'subjects' if possible, or keeping string valid.
            // Let's keep it consistent: split by comma if it looks like a list
            subjects: formData.subjects.includes(',') ? formData.subjects.split(',').map(s => s.trim()).filter(Boolean) : formData.subjects
        });
    };

    // const departments = ['CSE', 'ECE', 'EEE', 'MEC', 'MCA', 'MBA', 'Basic Sciences']; 
    // Replaced by props.branches

    return (
        <Motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={onClose}
        >
            <Motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }} 
                animate={{ opacity: 1, scale: 1, y: 0 }} 
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                onClick={e => e.stopPropagation()}
                className="bg-white w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden"
            >
                <div className="bg-indigo-600 p-6 text-white flex justify-between items-center">
                    <h2 className="text-xl font-bold flex items-center gap-2">
                        <User className="text-indigo-200" /> Edit Staff Profile
                    </h2>
                    <button onClick={onClose}><X size={20} /></button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">Full Name</label>
                        <input 
                            name="fullName" 
                            value={formData.fullName} 
                            onChange={handleChange}
                            className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            required
                        />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Department</label>
                            <select 
                                name="department" 
                                value={formData.department} 
                                onChange={handleChange}
                                className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                required
                            >
                                <option value="">Select Dept</option>
                                {branches && branches.map(d => <option key={d} value={d}>{d}</option>)}
                                {!branches && <option value="Administration">Administration</option>}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Designation</label>
                            <input 
                                name="designation" 
                                value={formData.designation} 
                                onChange={handleChange}
                                className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                placeholder="e.g. Professor"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">Subjects (Comma separated)</label>
                        <input 
                            name="subjects" 
                            value={formData.subjects} 
                            onChange={handleChange}
                            className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="e.g. Java, DBMS, OS"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-bold text-gray-700 mb-1">Phone Number</label>
                        <input 
                            name="phoneNumber" 
                            value={formData.phoneNumber} 
                            onChange={handleChange}
                            className="w-full p-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                            placeholder="Optional"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-100 mt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 text-gray-500 font-bold hover:bg-gray-50 rounded-lg">Cancel</button>
                        <button type="submit" className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 shadow-md">Save Changes</button>
                    </div>
                </form>
            </Motion.div>
        </Motion.div>
    );
};

// --- Modal Component: Timetable ---
const TimeTableModal = ({ staff, onClose, onSave }) => {
    // Standard Time Slots and Days
    const timeSlots = [
        "9:00 - 10:00", "10:00 - 11:00", "11:00 - 12:00", 
        "12:00 - 1:00", "1:00 - 2:00", "2:00 - 3:00", "3:00 - 4:00"
    ];
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    
    // State
    const [schedule, setSchedule] = useState({});
    const [isLoading, setIsLoading] = useState(true);

    // Load Schedule from Firestore
    useEffect(() => {
        const fetchSchedule = async () => {
            if (!staff?.uid) return;
            try {
                const docRef = doc(db, 'timetables', staff.uid);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    setSchedule(docSnap.data().schedule || {});
                }
            } catch (err) {
                console.error("Error loading timetable:", err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchSchedule();
    }, [staff]);

    const handleCellChange = (day, time, value) => {
        setSchedule(prev => ({
            ...prev,
            [`${day}-${time}`]: value
        }));
    };

    const handleSave = () => {
        onSave(staff.uid, schedule); // Pass UID
        onClose();
    };

    if (!staff) return null;

    return (
        <Motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={onClose}
        >
            <Motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }} 
                animate={{ opacity: 1, scale: 1, y: 0 }} 
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                onClick={e => e.stopPropagation()}
                className="bg-white w-full max-w-6xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
                {/* Header */}
                <div className="bg-blue-900 p-6 text-white flex justify-between items-center shrink-0">
                    <div>
                        <h2 className="text-xl font-bold flex items-center gap-2">
                            <Calendar className="text-blue-300" /> 
                            Assign Timetable
                        </h2>
                        <p className="text-blue-200 text-sm mt-1">
                            Managing schedule for <span className="font-bold text-white">{staff.fullName || staff.name}</span> ({staff.department})
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
                        <X size={20} />
                    </button>
                </div>

                {/* Grid */}
                <div className="overflow-auto p-0 flex-1 bg-gray-50">
                    {isLoading ? (
                        <div className="p-10 text-center text-gray-500">Loading schedule...</div>
                    ) : (
                        <table className="w-full border-collapse">
                            <thead className="sticky top-0 z-10 bg-white shadow-sm">
                                <tr>
                                    <th className="p-4 border-b border-r border-gray-200 bg-gray-50 text-gray-500 font-bold w-32 min-w-[120px] text-left">Day / Time</th>
                                    {timeSlots.map((time, i) => (
                                        <th key={i} className="p-3 border-b border-r border-gray-200 text-gray-700 font-bold min-w-[160px] text-center text-xs uppercase tracking-wider">
                                            {time}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="bg-white">
                                {days.map((day) => (
                                    <tr key={day} className="hover:bg-gray-50 transition-colors">
                                        <td className="p-4 border-b border-r border-gray-200 font-bold text-gray-700 bg-gray-50/50">
                                            {day}
                                        </td>
                                        {timeSlots.map((time) => (
                                            <td key={`${day}-${time}`} className="border-b border-r border-gray-200 p-2 relative">
                                                <input 
                                                    type="text" 
                                                    placeholder="Focus to edit..."
                                                    className="w-full text-sm font-medium p-2 rounded border border-transparent hover:border-blue-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-100 outline-none transition-all placeholder-gray-300 text-center"
                                                    value={schedule[`${day}-${time}`] || ""}
                                                    onChange={(e) => handleCellChange(day, time, e.target.value)}
                                                />
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-gray-100 bg-white flex justify-end gap-3 shrink-0">
                    <button onClick={onClose} className="px-5 py-2 rounded-lg font-bold text-gray-500 hover:bg-gray-100 transition-colors text-sm">Cancel</button>
                    <button 
                        onClick={handleSave} 
                        className="px-6 py-2 rounded-lg font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-md flex items-center gap-2 text-sm"
                    >
                        <Save size={16} /> Save Schedule
                    </button>
                </div>
            </Motion.div>
        </Motion.div>
    );
};

// --- Main Page Component ---
const StaffManagement = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedDept, setSelectedDept] = useState('All');
    
    // Modal State
    const [timetableStaff, setTimetableStaff] = useState(null);
    const [editingStaff, setEditingStaff] = useState(null);

    // Staff List State
    const [staffList, setStaffList] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [academicData, setAcademicData] = useState({ branches: [] });

    // Fetch Academic Structure
    useEffect(() => {
        const fetchStructure = async () => {
            try {
                const docRef = doc(db, 'institution', 'academic_structure');
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    setAcademicData(docSnap.data());
                }
            } catch (err) {
                console.error("Error fetching academic structure for filters:", err);
            }
        };
        fetchStructure();
    }, []);

    // Fetch Staff from Firestore
    useEffect(() => {
        const fetchStaff = async () => {
            try {
                const q = query(collection(db, "users"), where("role", "==", "staff"));
                const querySnapshot = await getDocs(q);
                const staffData = querySnapshot.docs.map(doc => ({
                    uid: doc.id,
                    ...doc.data()
                }));
                // Sort by name
                staffData.sort((a,b) => (a.fullName || a.name || '').localeCompare(b.fullName || b.name || ''));
                setStaffList(staffData);
            } catch (error) {
                console.error("Error fetching staff:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchStaff();
    }, []);

    const departments = ['All', ...(academicData.branches && academicData.branches.map(b => b.name) || ['CSE', 'ECE'])];

    // --- Handlers ---
    const handleSaveTimetable = async (staffId, newSchedule) => {
        try {
            await setDoc(doc(db, 'timetables', staffId), { 
                schedule: newSchedule,
                updatedAt: new Date().toISOString()
            }, { merge: true });
            
            alert('Timetable saved successfully!');
        } catch (err) {
            console.error("Error saving timetable:", err);
            alert("Failed to save timetable.");
        }
    };

    const handleUpdateStaff = async (staffId, updatedData) => {
        try {
            await updateDoc(doc(db, "users", staffId), updatedData);
            
            // Update local state
            setStaffList(prev => prev.map(staff => 
                staff.uid === staffId ? { ...staff, ...updatedData } : staff
            ));
            
            setEditingStaff(null);
            alert("Staff details updated successfully!");

        } catch (error) {
            console.error("Error updating staff:", error);
            alert("Failed to update staff details.");
        }
    };

    const handleDelete = async (id) => {
        // id here should be UID
        if(window.confirm("Are you sure you want to remove this staff member? This cannot be undone.")) {
            try {
                await deleteDoc(doc(db, "users", id));
                // Cleanup associated timetable
                await deleteDoc(doc(db, "timetables", id));
                setStaffList(prev => prev.filter(s => s.uid !== id));
            } catch (err) {
                console.error("Error deleting staff:", err);
                alert("Failed to delete staff member.");
            }
        }
    };

    // Filter Logic
    const filteredStaff = staffList.filter(staff => {
        const nameMatch = (staff.fullName || staff.name || '').toLowerCase().includes(searchTerm.toLowerCase());
        const idMatch = (staff.staffId || staff.id || '').toLowerCase().includes(searchTerm.toLowerCase());
        const matchesSearch = nameMatch || idMatch;
        const matchesDept = selectedDept === 'All' || staff.department === selectedDept;
        return matchesSearch && matchesDept;
    });

    return (
        <DashboardLayout role="admin">
            <div className="space-y-6">
                
                {/* 1. Header & Filters */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Staff Management</h1>
                        <p className="text-gray-500">View information and assign class schedules.</p>
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between sticky top-0 z-20">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <input 
                            type="text" 
                            placeholder="Find faculty or staff..." 
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
                         {departments.map(dept => (
                            <button
                                key={dept}
                                onClick={() => setSelectedDept(dept)}
                                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap border ${
                                    selectedDept === dept 
                                    ? 'bg-blue-600 text-white border-blue-600' 
                                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                                }`}
                            >
                                {dept}
                            </button>
                        ))}
                    </div>
                </div>

                {/* 2. Staff List Table */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-gray-50 border-b border-gray-100">
                                <tr>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Staff Member</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Department</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Role</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase w-48">Subjects</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-right">Timetable</th>
                                    <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan="6" className="p-8 text-center text-gray-500">Loading staff data...</td>
                                    </tr>
                                ) : filteredStaff.length > 0 ? (
                                    filteredStaff.map((staff) => {
                                        const type = staff.staffType || staff.role || 'N/A';
                                        const isTeaching = type.toLowerCase() === 'teaching' || type.toLowerCase() === 'staff'; // Loose check
                                        // Some saved as staff, some as teaching.
                                        const subjectList = staff.subjects ? (typeof staff.subjects === 'string' ? staff.subjects.split(',') : staff.subjects) : [];

                                        return (
                                        <tr key={staff.uid || staff.id || staff.staffId} className="hover:bg-blue-50/10 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-sm">
                                                        {(staff.fullName || staff.name || '?').charAt(0)}
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-gray-900 text-sm">{staff.fullName || staff.name}</div>
                                                        <div className="text-xs text-gray-400">{staff.email}</div>
                                                        <div className="text-[10px] text-gray-300 font-mono">{staff.staffId || staff.id}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs font-bold">
                                                    {staff.department || '-'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {staff.designation || 'Staff'} 
                                                <div className={`mt-1 text-[10px] inline-block px-1.5 py-0.5 rounded border uppercase ${isTeaching ? 'border-green-200 text-green-700 bg-green-50' : 'border-amber-200 text-amber-700 bg-amber-50' }`}>
                                                    {type}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-wrap gap-1">
                                                    {subjectList.length > 0 ? (
                                                        subjectList.slice(0, 3).map((sub, i) => (
                                                            <span key={i} className="text-[10px] px-1.5 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded">
                                                                {typeof sub === 'string' ? sub.trim() : sub}
                                                            </span>
                                                        ))
                                                    ) : <span className="text-gray-300 text-xs">-</span>}
                                                    {subjectList.length > 3 && (
                                                        <span className="text-[10px] text-gray-400">+{subjectList.length - 3}</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button 
                                                    onClick={() => setTimetableStaff(staff)}
                                                    className="text-blue-600 hover:text-blue-800 text-xs font-bold flex items-center justify-end gap-1 ml-auto hover:underline"
                                                >
                                                    <Calendar size={14} /> Assign Schedule
                                                </button>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button onClick={() => setEditingStaff(staff)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"><Edit2 size={16}/></button>
                                                    <button onClick={() => handleDelete(staff.uid || staff.id)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"><Trash2 size={16}/></button>
                                                </div>
                                            </td>
                                        </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan="6" className="p-8 text-center text-gray-400">No staff found match your filters.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Timetable Modal */}
                <AnimatePresence>
                    {timetableStaff && (
                        <TimeTableModal 
                            key={`timetable-${timetableStaff.id || timetableStaff.staffId}`}
                            staff={timetableStaff}
                            onClose={() => setTimetableStaff(null)}
                            onSave={handleSaveTimetable}
                        />
                    )}
                </AnimatePresence>

                {/* Edit Staff Modal */}
                <AnimatePresence>
                     {editingStaff && (
                        <EditStaffModal
                            key={`edit-${editingStaff.id || editingStaff.staffId}`}
                            staff={editingStaff}
                            branches={academicData.branches ? academicData.branches.map(b => b.name) : []}
                            onClose={() => setEditingStaff(null)}
                            onSave={handleUpdateStaff}
                        />
                     )}
                </AnimatePresence>

            </div>
        </DashboardLayout>
    );
};

export default StaffManagement;
