import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { db } from '../../firebase/config';
import DashboardLayout from '../../components/DashboardLayout';
import { motion, AnimatePresence } from 'framer-motion'; // eslint-disable-line no-unused-vars
import { Search, Filter, Download, AlertTriangle, UserX, Calendar, ChevronDown, CheckCircle, Save, Clock, Users, BookOpen } from 'lucide-react';

const StudentManagement = () => {
    // State for Hierarchy Filters
    const [selectedCourse, setSelectedCourse] = useState(''); // New Course Filter
    const [selectedSemester, setSelectedSemester] = useState('1'); 
    
    // Selection State
    const [selectedBranch, setSelectedBranch] = useState(null); 
    const [openBranchDropdown, setOpenBranchDropdown] = useState(null); 
    const [selectedSection, setSelectedSection] = useState(null); 

    // State for Data Filters
    const [searchTerm, setSearchTerm] = useState('');
    const [attendanceFilter, setAttendanceFilter] = useState('All'); 
    const [genderFilter, setGenderFilter] = useState('All'); 

    // Data State
    const [students, setStudents] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSavingTimetable, setIsSavingTimetable] = useState(false);
    const [academicData, setAcademicData] = useState({ branches: [], courses: [], subjects: [], sections: [] });

    const semesters = ['1', '2', '3', '4', '5', '6', '7', '8'];
    
    // Dynamic Subjects & Schedule
    const [availableSubjects, setAvailableSubjects] = useState([]);
    const [timetable, setTimetable] = useState({});

    // Time Columns (Static)
    const timeColumns = [
        { label: '9:00 - 9:50', type: 'class' },
        { label: '9:50 - 10:40', type: 'class' },
        { label: '10:40 - 11:00', type: 'break', name: 'Break' },
        { label: '11:00 - 11:50', type: 'class' },
        { label: '11:50 - 12:40', type: 'class' },
        { label: '12:40 - 1:30', type: 'break', name: 'Lunch' },
        { label: '1:30 - 2:20', type: 'class' },
        { label: '2:20 - 3:00', type: 'class' },
        { label: '3:00 - 3:10', type: 'break', name: 'Break' },
        { label: '3:10 - 3:50', type: 'class' },
        { label: '3:50 - 4:30', type: 'class' },
    ];
    const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

    // 1. Fetch Academic Structure
    useEffect(() => {
        const fetchStructure = async () => {
            try {
                const docRef = doc(db, 'institution', 'academic_structure');
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setAcademicData(data);
                    // Default Course Selection
                    if (data.courses && data.courses.length > 0) {
                        setSelectedCourse(data.courses[0].name);
                    }
                }
            } catch (err) {
                console.error("Error fetching academic structure:", err);
            }
        };
        fetchStructure();
    }, []);

    // 2. Fetch All Students (Optimized: Fetch once, Filter client-side)
    useEffect(() => {
        const fetchStudents = async () => {
            setIsLoading(true);
            try {
                const q = query(collection(db, "users"), where("role", "==", "student"));
                const querySnapshot = await getDocs(q);
                const fetchedStudents = querySnapshot.docs.map(doc => {
                    const data = doc.data();
                    return {
                        id: doc.id,
                        ...data,
                        semester: data.currentSemester || '1',
                        attendance: data.attendancePercentage || 0,
                        cgpa: data.currentCgpa || 'N/A',
                        gender: data.gender || 'N/A',
                        status: data.studentStatus || 'Active',
                        name: data.firstName ? `${data.firstName} ${data.lastName}` : (data.fullName || 'Unknown'),
                        course: data.course || '',
                        branch: data.branch || '',
                        section: data.section || ''
                    };
                });
                setStudents(fetchedStudents);
            } catch (error) {
                console.error("Error fetching students:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchStudents();
    }, []);

    // 3. Derived Filter Logic
    // Branch List based on Selected Course
    const filteredBranches = (() => {
        if (!selectedCourse) return [];
        const courseObj = academicData.courses?.find(c => c.name === selectedCourse);
        if (!courseObj) return [];
        return academicData.branches?.filter(b => b.courseId === courseObj.id).map(b => b.name) || [];
    })();

    const filteredStudents = students.filter(student => {
        // Course Filter
        if (selectedCourse && student.course !== selectedCourse) return false;
        
        // Branch Filter (Implicit)
        // If specific branch selected via Section click? No, we filter mainly by the visible params.
        // But the user workflow is: Course -> Select Branch -> Select Section.
        // If only Course is selected, show students of that Course?
        // But the View requires "Section Selected" to show details (Timetable).
        // The List View logic below depends also on filters.
        
        // Match Sidebar filters
        if (selectedBranch && student.branch !== selectedBranch) return false;
        if (selectedSection) {
            // selectedSection is "Branch-SecName", safely extract the actual section part
            // replacing the branch name and the hyphen directly
            const secName = selectedSection.replace(`${selectedBranch}-`, ''); 
            // Match Section Name (and Branch implicitly above)
            if (student.section !== secName) return false;
        }

        // Additional Filters
        if (selectedSemester && String(student.semester) !== String(selectedSemester)) return false;

        // Search
        if (searchTerm) {
            const lowTerm = searchTerm.toLowerCase();
            const matches = 
                (student.name || '').toLowerCase().includes(lowTerm) ||
                (student.rollNumber || student.id || '').toLowerCase().includes(lowTerm);
            if (!matches) return false;
        }

        // Attendance
        if (attendanceFilter === '<75' && student.attendance >= 75) return false;
        if (attendanceFilter === '<60' && student.attendance >= 60) return false;
        if (attendanceFilter === '<50' && student.attendance >= 50) return false;

        // Gender
        if (genderFilter !== 'All' && student.gender !== genderFilter) return false;

        return true;
    }).sort((a, b) => (a.status === 'Detained' ? 1 : b.status === 'Detained' ? -1 : 0));


    // Handlers
    const toggleBranchDropdown = (branch) => {
        if (openBranchDropdown === branch) setOpenBranchDropdown(null);
        else setOpenBranchDropdown(branch);
    };

    const handleSectionSelect = (branch, sectionFullId) => {
        setSelectedBranch(branch); // Set active branch
        setSelectedSection(sectionFullId); // Set active section
        setOpenBranchDropdown(null); // Close dropdown
    };

    const handleCourseChange = (e) => {
        setSelectedCourse(e.target.value);
        setSelectedBranch(null); // Reset Branch
        setSelectedSection(null); // Reset Section
    };

    // Timetable Logic (Same as existing)
    useEffect(() => {
        const fetchTimetable = async () => {
            if (!selectedSection || !selectedSemester) return;
            setTimetable({});
            const timetableId = `${selectedSection}_Sem${selectedSemester}`;
            try {
                const docRef = doc(db, 'timetables', timetableId);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    setTimetable(docSnap.data().schedule || {});
                }
            } catch (error) { console.error(error); }
        };
        fetchTimetable();
    }, [selectedSection, selectedSemester]);

    // Available Subjects logic
    useEffect(() => {
        if (!academicData.subjects || !selectedBranch || !selectedSemester) {
             setAvailableSubjects([]);
             return;
        }
        const branchObj = academicData.branches.find(b => b.name === selectedBranch);
        if (branchObj) {
            const relevant = academicData.subjects.filter(s => 
                s.branchId === branchObj.id && String(s.semester) === String(selectedSemester)
            ).map(s => s.name);
            setAvailableSubjects(relevant);
        } else setAvailableSubjects([]);
    }, [selectedBranch, selectedSemester, academicData]);

    const handleTimetableChange = (day, timeIndex, value) => {
        setTimetable(prev => ({ ...prev, [`${selectedSection}-${day}-${timeIndex}`]: value }));
    };

    const handleSaveTimetable = async () => {
        if (!selectedSection) return;
        setIsSavingTimetable(true);
        const timetableId = `${selectedSection}_Sem${selectedSemester}`;
        try {
            await setDoc(doc(db, 'timetables', timetableId), {
                schedule: timetable,
                updatedAt: new Date().toISOString(),
                branch: selectedBranch,
                section: selectedSection,
                semester: selectedSemester
            });
            alert("Timetable Saved!");
        } catch (error) { console.error(error); alert("Failed to save."); }
        finally { setIsSavingTimetable(false); }
    };

    const handleAction = async (action, studentId, studentName) => {
        if (!window.confirm(`Confirm ${action} for ${studentName}?`)) return;
        const newStatus = action === 'Detain' ? 'Detained' : action === 'Debar' ? 'Debarred' : 'Discontinued';
        try {
            await updateDoc(doc(db, "users", studentId), { studentStatus: newStatus });
            setStudents(prev => prev.map(s => s.id === studentId ? { ...s, status: newStatus } : s));
        } catch { alert("Error updating status"); }
    };

    return (
        <DashboardLayout role="admin">
            <div className="space-y-8 min-h-screen pb-10">
                {/* Header Section */}
                <div className="bg-gradient-to-r from-indigo-900 to-purple-900 rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
                    <div className="relative z-10">
                        <h1 className="text-3xl font-extrabold mb-2">Student Management</h1>
                        <p className="text-indigo-100/80">Monitor academic progress, attendance, and fee status across all batches.</p>
                    </div>
                     <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/4 w-96 h-96 bg-indigo-500/30 rounded-full blur-3xl pointer-events-none"></div>
                </div>

                {/* Filters Bar */}
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col xl:flex-row gap-6 items-start xl:items-center justify-between sticky top-24 z-30">
                    <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center w-full">
                        
                        {/* 1. COURSE Dropdown (New) */}
                        <div className="relative z-30">
                            <span className="text-sm font-bold text-gray-400 uppercase mr-2">Course:</span>
                            <div className="inline-block relative min-w-[150px]">
                                <select
                                    value={selectedCourse}
                                    onChange={handleCourseChange}
                                    className="w-full appearance-none pl-4 pr-10 py-2.5 bg-indigo-50 border border-indigo-100 hover:border-indigo-300 rounded-xl text-sm font-bold text-indigo-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm"
                                >
                                    {academicData.courses?.map(course => (
                                        <option key={course.id} value={course.name}>{course.name}</option>
                                    ))}
                                    {(!academicData.courses || academicData.courses.length === 0) && <option>Loading...</option>}
                                </select>
                                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-indigo-500 pointer-events-none" />
                            </div>
                        </div>

                         <div className="h-8 w-px bg-gray-200 hidden lg:block"></div>

                        {/* 2. SEMESTER */}
                         <div className="relative">
                            <span className="text-sm font-bold text-gray-400 uppercase mr-2">Sem:</span>
                            <div className="inline-block relative">
                                <select
                                    value={selectedSemester}
                                    onChange={(e) => setSelectedSemester(e.target.value)}
                                    className="appearance-none pl-4 pr-10 py-2.5 bg-gray-50 border border-gray-200 hover:border-gray-300 rounded-xl text-sm font-bold text-gray-700 cursor-pointer focus:outline-none focus:ring-2 focus:ring-gray-300 transition-all shadow-sm"
                                >
                                    {semesters.map(sem => (
                                        <option key={sem} value={sem}>Semester {sem}</option>
                                    ))}
                                </select>
                                <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
                            </div>
                        </div>

                        <div className="h-8 w-px bg-gray-200 hidden lg:block"></div>

                        {/* 3. BRANCHES (Dependent on Course) */}
                        <div className="flex gap-2 items-center flex-wrap w-full lg:w-auto">
                             <span className="text-sm font-bold text-gray-400 uppercase mr-2 shrink-0">Branch:</span>
                             
                             {filteredBranches.length > 0 ? filteredBranches.map(branch => (
                                <div key={branch} className="relative">
                                    <button
                                        onClick={() => toggleBranchDropdown(branch)}
                                        className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2 ${
                                            selectedBranch === branch 
                                            ? 'bg-purple-600 text-white shadow-md shadow-purple-200' 
                                            : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                                        }`}
                                    >
                                        {branch} <ChevronDown size={14} className={`transition-transform duration-200 ${openBranchDropdown === branch ? 'rotate-180' : ''}`} />
                                    </button>
                                    
                                    <AnimatePresence>
                                        {openBranchDropdown === branch && (
                                            <motion.div 
                                                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                                className="absolute top-full left-0 mt-2 w-40 bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden z-[60] p-1.5"
                                            >
                                                {(() => {
                                                    const branchObj = academicData.branches.find(b => b.name === branch && b.courseId === academicData.courses.find(c => c.name === selectedCourse)?.id);
                                                    
                                                    // Filter sections for this branch
                                                    const branchSections = (academicData.sections && branchObj)
                                                        ? [...new Set(academicData.sections.filter(s => s.branchId === branchObj.id).map(s => s.name))].sort()
                                                        : ['A', 'B']; // Fallback
                                                    
                                                    if(branchSections.length === 0) return <div className="p-2 text-xs text-gray-400 text-center">No sections</div>;

                                                    return branchSections.map(sec => (
                                                    <button
                                                        key={sec}
                                                        onClick={() => handleSectionSelect(branch, `${branch}-${sec}`)}
                                                        className={`w-full text-left px-3 py-2 rounded-lg text-sm font-bold transition-colors mb-0.5 ${
                                                            selectedSection === `${branch}-${sec}` 
                                                            ? 'bg-purple-50 text-purple-700' 
                                                            : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                                        }`}
                                                    >
                                                        Section {sec}
                                                    </button>
                                                ))})()}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            )) : (
                                <div className="text-sm text-gray-400 italic font-medium px-2">No branches for {selectedCourse}</div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Main Content Area */}
                {selectedSection ? (
                     <div className="space-y-8">
                        {/* Timetable Editor */}
                        <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-white rounded-3xl border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden"
                        >
                            <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                        <Calendar className="text-indigo-500" />
                                        Timetable Management
                                    </h2>
                                    <p className="text-gray-500 text-sm mt-1">Configure weekly schedule for <span className="font-bold text-indigo-600">{selectedSection}</span></p>
                                </div>
                                <div className="flex gap-3">
                                    <button 
                                        onClick={handleSaveTimetable}
                                        disabled={isSavingTimetable}
                                        className={`px-5 py-2.5 bg-indigo-600 text-white rounded-xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all flex items-center gap-2 text-sm ${isSavingTimetable ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    >
                                        <Save size={16} /> {isSavingTimetable ? 'Saving...' : 'Save Changes'}
                                    </button>
                                    <button className="px-5 py-2.5 bg-white border border-gray-200 text-gray-600 rounded-xl font-bold hover:bg-gray-50 transition-all flex items-center gap-2 text-sm">
                                        <Download size={16} /> Download
                                    </button>
                                </div>
                            </div>
                            
                            <div className="overflow-x-auto pb-4">
                                <table className="w-full border-collapse min-w-[1200px]">
                                    <thead>
                                        <tr>
                                            <th className="p-4 border border-gray-200 bg-gray-50 text-gray-500 font-bold w-24 sticky left-0 z-10">Day</th>
                                            {timeColumns.map((col, i) => (
                                                <th key={i} className={`p-3 border border-gray-200 text-xs font-bold uppercase tracking-wider ${
                                                    col.type === 'break' ? 'bg-orange-50 text-orange-600 w-16' : 'bg-indigo-50/50 text-indigo-900 w-32'
                                                }`}>
                                                    <div className="flex flex-col items-center gap-1">
                                                        <span>{col.label}</span>
                                                        {col.type === 'break' && <span className="px-2 py-0.5 bg-orange-100 rounded text-[10px]">{col.name}</span>}
                                                    </div>
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {days.map((day) => (
                                            <tr key={day} className="bg-white hover:bg-gray-50/30">
                                                <td className="p-4 border border-gray-200 font-bold text-gray-700 sticky left-0 bg-white z-10 text-sm">{day}</td>
                                                {timeColumns.map((col, i) => (
                                                    <td key={i} className={`border border-gray-200 p-1 ${col.type === 'break' ? 'bg-gray-50/50' : ''}`}>
                                                        {col.type === 'break' ? (
                                                            <div className="h-full w-full flex items-center justify-center text-gray-300 transform -rotate-90 text-[10px] font-bold tracking-widest uppercase opacity-40">
                                                                {col.name}
                                                            </div>
                                                        ) : (
                                                            <div className="relative group">
                                                                <select 
                                                                    className="w-full p-2 text-xs bg-transparent hover:bg-white border border-transparent hover:border-indigo-200 rounded outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-gray-700 cursor-pointer text-center appearance-none transition-all"
                                                                    value={timetable[`${selectedSection}-${day}-${i}`] || ""}
                                                                    onChange={(e) => handleTimetableChange(day, i, e.target.value)}
                                                                >
                                                                    <option value="">--</option>
                                                                    {availableSubjects.length > 0 ? availableSubjects.map(sub => (
                                                                        <option key={sub} value={sub}>{sub}</option>
                                                                    )) : (
                                                                        <option disabled>No subjects</option>
                                                                    )}
                                                                </select>
                                                            </div>
                                                        )}
                                                    </td>
                                                ))}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </motion.div>

                        {/* Student List & Filters */}
                        <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-white rounded-3xl border border-gray-100 shadow-xl shadow-gray-200/50 overflow-hidden"
                        >
                             <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row justify-between items-center gap-4 bg-gray-50/30">
                                <div className="flex items-center gap-4">
                                    <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                        <Users className="text-purple-500" />
                                        Student List
                                    </h2>
                                    <span className="px-3 py-1 bg-white border border-gray-200 rounded-lg text-xs font-bold text-gray-600 shadow-sm">
                                        Total: {filteredStudents.length}
                                    </span>
                                </div>
                                {/* Inner Filters (Search, Gender, etc) - Preserved */}
                                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                                    <div className="relative">
                                        <select 
                                            className="appearance-none pl-3 pr-8 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-600 focus:ring-2 focus:ring-purple-200 outline-none cursor-pointer hover:border-purple-300 transition-colors"
                                            value={genderFilter}
                                            onChange={(e) => setGenderFilter(e.target.value)}
                                        >
                                            <option value="All">All Genders</option>
                                            <option value="Male">Male Only</option>
                                            <option value="Female">Female Only</option>
                                        </select>
                                        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                                    </div>
                                    <div className="h-6 w-px bg-gray-300"></div>
                                    <div className="flex gap-1">
                                        {['All', '<75', '<60', '<50'].map(filter => (
                                             <button
                                                key={filter}
                                                onClick={() => setAttendanceFilter(filter)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap ${
                                                    attendanceFilter === filter 
                                                    ? 'bg-red-50 text-red-600 border-red-200' 
                                                    : 'bg-white text-gray-500 border-gray-200 hover:border-gray-300'
                                                }`}
                                            >
                                                {filter === 'All' ? 'All Attd' : `${filter}%`}
                                            </button>
                                         ))}
                                    </div>
                                    <div className="relative w-full md:w-56 ml-auto md:ml-0">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                                        <input 
                                            type="text" 
                                            placeholder="Search student..." 
                                            className="w-full pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-purple-100 outline-none text-sm"
                                            value={searchTerm}
                                            onChange={(e) => setSearchTerm(e.target.value)}
                                        />
                                    </div>
                                    <button className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-xl shadow-md hover:bg-green-700 transition-all text-xs font-bold whitespace-nowrap ml-auto">
                                        <Download size={14} /> CSV
                                    </button>
                                </div>
                            </div>

                             <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50 border-b border-gray-100 text-xs uppercase text-gray-500 font-bold tracking-wider">
                                            <th className="px-6 py-4">Student Info</th>
                                            <th className="px-6 py-4">Attendance</th>
                                            <th className="px-6 py-4 text-center">Status</th>
                                            <th className="px-6 py-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-50">
                                        {isLoading ? (
                                            <tr><td colSpan="5" className="px-6 py-12 text-center text-gray-400">Loading students...</td></tr>
                                        ) : filteredStudents.length > 0 ? (
                                            filteredStudents.map((student) => (
                                                <tr key={student.id} className="hover:bg-gray-50/50 group transition-colors">
                                                    <td className="px-6 py-4">
                                                        <div>
                                                            <div className="font-bold text-gray-900">{student.name}</div>
                                                            <div className="text-xs text-gray-500 font-mono mt-0.5">
                                                                {student.id} • {student.course} • {student.branch} • {student.gender} • Sem {student.semester}
                                                            </div>
                                                            <div className="text-[10px] font-bold text-indigo-600 bg-indigo-50 inline-block px-1 rounded mt-1">
                                                                Avg: {student.cgpa !== 'N/A' ? `${student.cgpa} CGPA` : 'N/A'}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-12 bg-gray-200 rounded-full h-1.5 overflow-hidden">
                                                                <div 
                                                                    className={`h-full rounded-full ${student.attendance < 50 ? 'bg-red-500' : student.attendance < 75 ? 'bg-amber-500' : 'bg-green-500'}`} 
                                                                    style={{ width: `${student.attendance}%` }}
                                                                ></div>
                                                            </div>
                                                            <span className={`text-sm font-bold ${student.attendance < 75 ? 'text-red-600' : 'text-gray-700'}`}>
                                                                {student.attendance}%
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        <span className={`px-2 py-1 rounded text-xs font-bold border ${student.status === 'Detained' ? 'bg-red-100 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
                                                            {student.status}
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        <div className="flex justify-end gap-2">
                                                            <button onClick={() => handleAction('Detain', student.id, student.name)} className="px-2 py-1 rounded text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-100 hover:bg-amber-100">Detain</button>
                                                            <button onClick={() => handleAction('Debar', student.id, student.name)} className="px-2 py-1 rounded text-xs font-semibold bg-red-50 text-red-700 border border-red-100 hover:bg-red-100">Debar</button>
                                                            <button onClick={() => handleAction('Discontinue', student.id, student.name)} className="p-1.5 rounded bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-red-600 border border-gray-200"><UserX size={14} /></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr><td colSpan="5" className="px-6 py-12 text-center text-gray-400">No students found for this selection.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </motion.div>
                     </div>
                ) : (
                    <div className="flex flex-col items-center justify-center min-h-[400px] bg-white rounded-3xl border border-dashed border-gray-200 p-8 text-center animate-pulse-slow">
                        <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mb-4">
                            <Clock size={40} className="text-indigo-400" />
                        </div>
                        <h3 className="text-xl font-bold text-gray-900 mb-2">No Section Selected</h3>
                        <p className="text-gray-500 max-w-sm">Please select a <span className="font-bold text-indigo-600">Course, Branch & Section</span> from the filters above to view and manage.</p>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
};

export default StudentManagement;
