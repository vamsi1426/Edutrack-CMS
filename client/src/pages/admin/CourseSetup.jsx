import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, addDoc, collection } from 'firebase/firestore';
import { db } from '../../firebase/config';
import DashboardLayout from '../../components/DashboardLayout';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { 
    BookOpen, Layers, Plus, ChevronRight, Hash, Trash2, Edit2, 
    Users, CheckCircle, GraduationCap, AlertCircle, Save, 
    Calendar, Lock, FileText, ArrowRight, X 
} from 'lucide-react';

const defaultAssessmentConfig = {
    'Assignment 1': 10, 'Assignment 2': 10, 'Assignment 3': 10,
    'Mid 1': 30, 'Mid 2': 30,
    'Internal Lab': 25, 'External Lab': 50,
    'Semester Exam': 60
};

const CourseSetup = () => {
    // --- STATE MANAGEMENT ---
    const [activeTab, setActiveTab] = useState('structure');
    
    // Data Stores (Firebase Collections)
    const [courses, setCourses] = useState([]);
    const [branches, setBranches] = useState([]); 
    const [sections, setSections] = useState([]); 
    const [subjects, setSubjects] = useState([]); 
    const [attendanceConfig, setAttendanceConfig] = useState([]); 
    const [isStructureLocked, setIsStructureLocked] = useState(false);


    // Form States
    const [newCourse, setNewCourse] = useState({ name: '', duration: 4 });
    const [newBranch, setNewBranch] = useState({ courseId: '', name: '' });
    const [newSection, setNewSection] = useState({ courseId: '', branchId: '', year: 1, name: '' });
    const [newSubject, setNewSubject] = useState({ courseId: '', branchId: '', year: 1, semester: 1, name: '', code: '', credits: 3 });
    const [classCountInput, setClassCountInput] = useState({}); // { subjectId: count }
    
    // Default Exam Config
    const [assessmentConfig, setAssessmentConfig] = useState(defaultAssessmentConfig);
    const [newExam, setNewExam] = useState({ name: '', marks: '' });

    // Validation / Notification
    const [notification, setNotification] = useState(null);

    // --- HELPERS ---
    const showNotify = (type, message) => {
        setNotification({ type, message });
        setTimeout(() => setNotification(null), 3000);
    };

    const getSemestersForYear = (year) => [(year * 2) - 1, year * 2];

    // --- FIREBASE SYNC ---
    useEffect(() => {
        const fetchData = async () => {
            try {
                const docRef = doc(db, 'institution', 'academic_structure');
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setCourses(data.courses || []);
                    setBranches(data.branches || []);
                    setSections(data.sections || []);
                    setSubjects(data.subjects || []);
                    setAttendanceConfig(data.attendanceConfig || []);
                    setAssessmentConfig(data.assessmentConfig || defaultAssessmentConfig);
                    setIsStructureLocked(data.isLocked || false);
                }
            } catch (err) {
                console.error("Error fetching academic structure:", err);
                showNotify('error', 'Failed to load data from server');
            }
        };
        fetchData();
    }, []);

    // --- PERSISTENCE HELPER ---
    const saveData = async (updatedData) => {
        // Optimistic UI Update first (already handled by setStates in handlers)
        // Here we just construct the full object to save
        const fullData = {
            courses: updatedData.courses !== undefined ? updatedData.courses : courses,
            branches: updatedData.branches !== undefined ? updatedData.branches : branches,
            sections: updatedData.sections !== undefined ? updatedData.sections : sections,
            subjects: updatedData.subjects !== undefined ? updatedData.subjects : subjects,
            attendanceConfig: updatedData.attendanceConfig !== undefined ? updatedData.attendanceConfig : attendanceConfig,
            assessmentConfig: updatedData.assessmentConfig !== undefined ? updatedData.assessmentConfig : assessmentConfig,
            isLocked: updatedData.isLocked !== undefined ? updatedData.isLocked : isStructureLocked
        };
        
        try {
            await setDoc(doc(db, 'institution', 'academic_structure'), fullData);
            // console.log("Data saved to Firestore");
        } catch (err) {
            console.error("Error saving data:", err);
            showNotify('error', 'Failed to save changes to server');
        }
    };



    // --- HANDLERS ---

    // 1. Course
    const handleAddCourse = () => {
        if (!newCourse.name) return showNotify('error', 'Course Name is required');
        const course = {
            id: 'c_' + Date.now(),
            name: newCourse.name,
            duration: parseInt(newCourse.duration),
            totalSemesters: parseInt(newCourse.duration) * 2
        };
        const updated = [...courses, course];
        setCourses(updated);
        saveData({ courses: updated });
        
        // Notice
        addDoc(collection(db, 'notices'), {
            title: `New Course: ${newCourse.name}`,
            date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
            rawDate: new Date().toISOString(),
            tag: 'Academic',
            message: `Admissions are now open for the new course: ${newCourse.name}.`,
            audience: { type: 'All' },
            type: 'course_created'
        });

        setNewCourse({ name: '', duration: 4 });
        showNotify('success', 'Course added successfully');
    };

    // 2. Branch
    const handleAddBranch = () => {
        if (!newBranch.courseId || !newBranch.name) return showNotify('error', 'Select Course and enter Branch Name');
        // Duplicate check
        if (branches.some(b => b.courseId === newBranch.courseId && b.name === newBranch.name)) {
            return showNotify('error', 'Branch already exists for this course');
        }
        const branch = {
            id: 'b_' + Date.now(),
            courseId: newBranch.courseId,
            name: newBranch.name
        };
        const updated = [...branches, branch];
        setBranches(updated);
        saveData({ branches: updated });

        // Notice
        const courseName = courses.find(c => c.id === newBranch.courseId)?.name || 'Course';
        addDoc(collection(db, 'notices'), {
            title: `New Branch: ${newBranch.name}`,
            date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
            rawDate: new Date().toISOString(),
            tag: 'Academic',
            message: `A new branch '${newBranch.name}' has been added to ${courseName}.`,
            audience: { course: courseName },
            type: 'branch_created'
        });

        setNewBranch({ ...newBranch, name: '' });
        showNotify('success', 'Branch added successfully');
    };

    // 3. Section
    const handleAddSection = () => {
        if (!newSection.courseId || !newSection.branchId || !newSection.name) return showNotify('error', 'All fields required');
        // Duplicate check
        if (sections.some(s => s.courseId === newSection.courseId && s.branchId === newSection.branchId && s.year === parseInt(newSection.year) && s.name === newSection.name)) {
           return showNotify('error', 'Section already exists');
        }
        const section = {
            id: 'sec_' + Date.now(),
            courseId: newSection.courseId,
            branchId: newSection.branchId,
            year: parseInt(newSection.year),
            name: newSection.name
        };
        const updated = [...sections, section];
        setSections(updated);
        saveData({ sections: updated });
        setNewSection({ ...newSection, name: '' }); // keep course/branch/year
        showNotify('success', 'Section added');
    };

    // 4. Subject
    const handleAddSubject = () => {
        const { courseId, branchId, year, semester, name, code, credits } = newSubject;
        if (!courseId || !branchId || !name || !code) return showNotify('error', 'Please fill all required fields');
        
        // Validation
        if (subjects.some(s => s.code === code)) return showNotify('error', 'Subject Code already exists');
        
        const subject = {
            id: 'sub_' + Date.now(),
            courseId, branchId, year: parseInt(year), semester: parseInt(semester),
            name, code, credits: parseInt(credits)
        };
        const updated = [...subjects, subject];
        setSubjects(updated);
        saveData({ subjects: updated });
        setNewSubject({ ...newSubject, name: '', code: '' });
        showNotify('success', 'Subject added');
    };
    
    // 4b. Delete Subject
    const handleDeleteSubject = (subjectId) => {
        if (window.confirm("Are you sure you want to permanently delete this subject?")) {
            const updated = subjects.filter(s => s.id !== subjectId);
            setSubjects(updated);
            
            // Cleanup attendance config
            const updatedAttendance = attendanceConfig.filter(a => a.subjectId !== subjectId);
            setAttendanceConfig(updatedAttendance);
            
            saveData({ subjects: updated, attendanceConfig: updatedAttendance });
            showNotify('success', 'Subject permanently deleted');
        }
    };

    // 5. Class Count
    const handleSaveClassCount = (subjectId, count) => {
        const newEntry = { subjectId, totalClasses: parseInt(count) };
        // Remove old if exists
        const filtered = attendanceConfig.filter(a => a.subjectId !== subjectId);
        const updated = [...filtered, newEntry];
        setAttendanceConfig(updated);
        saveData({ attendanceConfig: updated });
        showNotify('success', 'Class count updated');
    };

    // 6. Activation
    const handleActivateStructure = () => {
        if (window.confirm("Are you sure? Once activated, the academic structure cannot be modified easily.")) {
            setIsStructureLocked(true);
            saveData({ isLocked: true });
            showNotify('success', 'Structure Activated Successfully!');
        }
    };

    // 7. Unlock
    const handleUnlockStructure = () => {
        if (window.confirm("WARNING: Unlocking the structure allows modification of critical data.\nAre you sure you want to Unlock?")) {
            setIsStructureLocked(false);
            saveData({ isLocked: false });
            showNotify('success', 'Structure Unlocked. Editing Enabled.');
        }
    };

    // --- DERIVED HELPERS FOR UI ---
    const getBranchesForCourse = (cId) => branches.filter(b => b.courseId === cId);
    const getSectionsFor = (cId, bId, yr) => sections.filter(s => s.courseId === cId && s.branchId === bId && s.year === yr);
    const getClassCount = (subId) => attendanceConfig.find(a => a.subjectId === subId)?.totalClasses || '';

    // --- RENDERERS ---

    // TAB 1: STRUCTURE (Course + Branch)
    const renderStructureTab = () => (
        <div className="space-y-8">
            {/* 1.1 Add Course */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <GraduationCap className="text-indigo-600" size={20} /> Course Creation
                </h3>
                <div className="flex flex-col md:flex-row gap-4 items-end">
                    <div className="flex-1 w-full relative">
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Course Name</label>
                        <input 
                            type="text" 
                            disabled={isStructureLocked}
                            value={newCourse.name}
                            onChange={e => setNewCourse({...newCourse, name: e.target.value})}
                            placeholder="e.g. B.Tech"
                            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                        />
                    </div>
                    <div className="w-full md:w-40">
                         <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Duration (Years)</label>
                         <select 
                            disabled={isStructureLocked}
                            value={newCourse.duration}
                            onChange={e => setNewCourse({...newCourse, duration: e.target.value})}
                            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                         >
                             {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} Years</option>)}
                         </select>
                    </div>
                    <button 
                        onClick={handleAddCourse}
                        disabled={isStructureLocked}
                        className={`px-6 py-3 rounded-xl font-bold text-white shadow-lg transition-all ${isStructureLocked ? 'bg-gray-300 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-indigo-200'}`}
                    >
                        Create Course
                    </button>
                </div>
            </div>

            {/* 1.2 Add Branch */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Layers className="text-indigo-600" size={20} /> Branch Configuration
                </h3>
                <div className="flex flex-col md:flex-row gap-4 items-end">
                    <div className="w-full md:w-1/3">
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Select Course</label>
                        <select 
                            disabled={isStructureLocked}
                            value={newBranch.courseId}
                            onChange={e => setNewBranch({...newBranch, courseId: e.target.value})}
                            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                        >
                            <option value="">-- Select --</option>
                            {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    <div className="flex-1 w-full">
                         <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Branch Name</label>
                         <input 
                            type="text" 
                            disabled={isStructureLocked}
                            value={newBranch.name}
                            onChange={e => setNewBranch({...newBranch, name: e.target.value})}
                            placeholder="e.g. CSE, ECE, Mechanical"
                            className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                        />
                    </div>
                    <button 
                        onClick={handleAddBranch}
                        disabled={isStructureLocked}
                        className={`px-6 py-3 rounded-xl font-bold text-white shadow-lg transition-all ${isStructureLocked ? 'bg-gray-300 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700 hover:shadow-indigo-200'}`}
                    >
                        Add Branch
                    </button>
                </div>
            </div>

            {/* 1.3 Preview */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {courses.map(c => (
                    <div key={c.id} className="bg-white border border-gray-100 rounded-2xl p-5 hover:border-indigo-100 transition-all">
                        <div className="flex justify-between items-start mb-2">
                             <h4 className="text-xl font-extrabold text-gray-900">{c.name}</h4>
                             <span className="text-xs font-bold bg-green-50 text-green-700 px-2 py-1 rounded border border-green-100">{c.duration} Years</span>
                        </div>
                        <p className="text-xs text-gray-400 font-bold mb-4 uppercase tracking-wide">{c.totalSemesters} Semesters</p>
                        
                        <div className="flex flex-wrap gap-2">
                            {getBranchesForCourse(c.id).length > 0 ? getBranchesForCourse(c.id).map(b => (
                                <span key={b.id} className="px-3 py-1 bg-gray-50 text-gray-700 border border-gray-200 rounded-lg text-xs font-bold">
                                    {b.name}
                                </span>
                            )) : <span className="text-xs text-red-400 italic">No branches added</span>}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    // TAB 2: SECTIONS
    const renderSectionsTab = () => (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Users className="text-indigo-600" size={20} /> Section Assignment
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                     {/* Course */}
                     <div className="md:col-span-1">
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Course</label>
                        <select 
                            disabled={isStructureLocked}
                            value={newSection.courseId}
                            onChange={e => setNewSection({...newSection, courseId: e.target.value, branchId: ''})}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold outline-none"
                        >
                            <option value="">-- Select --</option>
                            {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    {/* Branch */}
                     <div className="md:col-span-1">
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Branch</label>
                        <select 
                            disabled={isStructureLocked}
                            value={newSection.branchId}
                            onChange={e => setNewSection({...newSection, branchId: e.target.value})}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold outline-none"
                        >
                            <option value="">-- Select --</option>
                            {branches.filter(b => b.courseId === newSection.courseId).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                    </div>
                    {/* Year */}
                    <div className="md:col-span-1">
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Year</label>
                        <select 
                            disabled={isStructureLocked}
                            value={newSection.year}
                            onChange={e => setNewSection({...newSection, year: e.target.value})}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold outline-none"
                        >
                            {[1, 2, 3, 4].map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                    {/* Section Name */}
                    <div className="md:col-span-1">
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Section Name</label>
                        <input 
                            type="text"
                            disabled={isStructureLocked}
                            value={newSection.name} 
                            onChange={e => setNewSection({...newSection, name: e.target.value.toUpperCase()})}
                            placeholder="A, B, C..."
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold outline-none"
                        />
                    </div>
                    <div className="md:col-span-1">
                        <button 
                            onClick={handleAddSection}
                            disabled={isStructureLocked}
                            className={`w-full py-2.5 rounded-xl font-bold text-white shadow-lg transition-all ${isStructureLocked ? 'bg-gray-300' : 'bg-indigo-600 hover:bg-indigo-700'}`}
                        >
                            Add Section
                        </button>
                    </div>
                </div>
            </div>

            {/* Preview Sections */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 max-h-96 overflow-y-auto pr-2">
                {courses.length > 0 && branches.length > 0 ? (
                    courses.map(course => (
                        branches.filter(b => b.courseId === course.id).map(branch => (
                            <div key={branch.id} className="bg-white border border-gray-100 rounded-xl p-4">
                                <h4 className="font-bold text-gray-900 text-sm mb-3 border-b border-gray-50 pb-2">{course.name} - {branch.name}</h4>
                                <div className="space-y-3">
                                    {Array.from({length: course.duration}).map((_, i) => {
                                        const yr = i + 1;
                                        const secs = getSectionsFor(course.id, branch.id, yr);
                                        return (
                                            <div key={yr} className="flex items-center gap-3">
                                                <span className="text-xs font-bold text-gray-400 w-16">Year {yr}</span>
                                                <div className="flex flex-wrap gap-1">
                                                    {secs.length > 0 ? secs.map(s => (
                                                        <span key={s.id} className="w-6 h-6 flex items-center justify-center bg-indigo-50 text-indigo-700 rounded text-xs font-bold border border-indigo-100">
                                                            {s.name}
                                                        </span>
                                                    )) : <span className="text-xs text-gray-300">-</span>}
                                                </div>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        ))
                    ))
                ) : <div className="p-8 text-center text-gray-400 italic col-span-2">Define structure first</div>}
            </div>
        </div>
    );

    // TAB 3: SUBJECTS
    const renderSubjectsTab = () => (
        <div className="space-y-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <BookOpen className="text-indigo-600" size={20} /> Subject Assignment
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-8 gap-4 items-end">
                    {/* Course */}
                    <div className="col-span-1 lg:col-span-1">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Course</label>
                        <select 
                            disabled={isStructureLocked}
                            value={newSubject.courseId}
                            onChange={e => setNewSubject({...newSubject, courseId: e.target.value, branchId: ''})}
                            className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold outline-none"
                        >
                            <option value="">Sort</option>
                            {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    {/* Branch */}
                    <div className="col-span-1 lg:col-span-1">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Branch</label>
                        <select 
                            disabled={isStructureLocked || !newSubject.courseId}
                            value={newSubject.branchId}
                            onChange={e => setNewSubject({...newSubject, branchId: e.target.value})}
                            className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold outline-none"
                        >
                            <option value="">Sort</option>
                            {branches.filter(b => b.courseId === newSubject.courseId).map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                    </div>
                    {/* Year - Auto updates sem */}
                    <div className="col-span-1 lg:col-span-1">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Year</label>
                        <select 
                            disabled={isStructureLocked}
                            value={newSubject.year}
                            onChange={e => {
                                const y = parseInt(e.target.value);
                                setNewSubject({...newSubject, year: y, semester: (y * 2) - 1})
                            }}
                            className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold outline-none"
                        >
                            {[1,2,3,4].map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                    {/* Sem */}
                    <div className="col-span-1 lg:col-span-1">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Sem</label>
                        <select 
                            disabled={isStructureLocked}
                            value={newSubject.semester}
                            onChange={e => setNewSubject({...newSubject, semester: e.target.value})}
                            className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold outline-none"
                        >
                            {getSemestersForYear(newSubject.year).map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    {/* Name */}
                     <div className="col-span-1 md:col-span-2 lg:col-span-2">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Subject Name</label>
                        <input 
                            type="text"
                            disabled={isStructureLocked}
                            value={newSubject.name} 
                            onChange={e => setNewSubject({...newSubject, name: e.target.value})}
                            placeholder="e.g. Data Structures"
                            className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold outline-none"
                        />
                    </div>
                    {/* Code */}
                    <div className="col-span-1 lg:col-span-1">
                        <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">Code</label>
                        <input 
                            type="text"
                            disabled={isStructureLocked}
                            value={newSubject.code} 
                            onChange={e => setNewSubject({...newSubject, code: e.target.value})}
                            placeholder="CS101"
                            className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold outline-none"
                        />
                    </div>
                     {/* Credits */}
                     <div className="col-span-1 lg:col-span-1">
                         <button 
                            onClick={handleAddSubject}
                            disabled={isStructureLocked}
                            className={`w-full py-2 rounded-lg font-bold text-white shadow-md text-xs h-9.5 ${isStructureLocked ? 'bg-gray-300' : 'bg-indigo-600 hover:bg-indigo-700'}`}
                        >
                            Add
                        </button>
                     </div>
                </div>
            </div>

            {/* Subject List */}
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-gray-100">
                        <tr>
                            <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Code</th>
                            <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Subject</th>
                            <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Course / Branch</th>
                            <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Sem</th>
                            <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase">Credits</th>
                            <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase w-20">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {subjects.length > 0 ? subjects.map(s => {
                            const c = courses.find(x => x.id === s.courseId);
                            const b = branches.find(x => x.id === s.branchId);
                            return (
                                <tr key={s.id} className="hover:bg-indigo-50/10">
                                    <td className="px-6 py-3 font-mono text-xs font-bold text-indigo-600">{s.code}</td>
                                    <td className="px-6 py-3 font-bold text-gray-900">{s.name}</td>
                                    <td className="px-6 py-3 text-xs text-gray-500">{c?.name} - {b?.name}</td>
                                    <td className="px-6 py-3 text-xs text-gray-500">Sem {s.semester}</td>
                                    <td className="px-6 py-3 text-xs font-bold text-gray-700">{s.credits}</td>
                                    <td className="px-6 py-3">
                                        <button 
                                            disabled={isStructureLocked}
                                            onClick={() => handleDeleteSubject(s.id)}
                                            className="p-1.5 text-red-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                                            title="Permanently Delete Subject"
                                        >
                                            <Trash2 size={16} />
                                        </button>
                                    </td>
                                </tr>
                            );
                        }) : <tr><td colSpan="6" className="px-6 py-8 text-center text-gray-300">No subjects defined yet</td></tr>}
                    </tbody>
                </table>
            </div>
        </div>
    );

    // TAB 4: ATTENDANCE
    const renderAttendanceTab = () => (
        <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
             <div className="p-6 border-b border-gray-100 bg-gray-50/50">
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Calendar className="text-indigo-600" size={20} /> Class Count Setup
                </h3>
                <p className="text-sm text-gray-500 mt-1">Define total classes per subject for attendance calculation.</p>
            </div>
            
            <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-100">
                     <tr>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Reference</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Subject</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase w-48">Total Classes</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase w-24">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                    {subjects.map(s => (
                        <tr key={s.id}>
                            <td className="px-6 py-4">
                                <div className="text-xs font-bold text-gray-900">{s.code}</div>
                                <div className="text-[10px] text-gray-500">Sem {s.semester}</div>
                            </td>
                            <td className="px-6 py-4 text-sm font-medium text-gray-700">{s.name}</td>
                            <td className="px-6 py-4">
                                <input 
                                    type="number" 
                                    disabled={isStructureLocked}
                                    placeholder="e.g. 45"
                                    defaultValue={getClassCount(s.id)}
                                    onBlur={(e) => setClassCountInput({...classCountInput, [s.id]: e.target.value})}
                                    className="w-full p-2 bg-gray-50 border border-gray-200 rounded-lg text-sm font-bold text-center outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </td>
                            <td className="px-6 py-4">
                                <button 
                                    disabled={isStructureLocked}
                                    onClick={() => {
                                        const val = classCountInput[s.id] || getClassCount(s.id);
                                        if(val) handleSaveClassCount(s.id, val);
                                    }}
                                    className="p-2 bg-green-50 text-green-600 rounded-lg hover:bg-green-100 disabled:opacity-50"
                                >
                                    <Save size={16} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    // TAB: EXAM CONFIG
    const handleAddExam = () => {
        if (!newExam.name || !newExam.marks) return showNotify('error', 'Enter Name and Marks');
        const updated = { ...assessmentConfig, [newExam.name]: parseInt(newExam.marks) };
        setAssessmentConfig(updated);
        saveData({ assessmentConfig: updated });
        setNewExam({ name: '', marks: '' });
        showNotify('success', 'Exam Type Added');
    };

    const handleDeleteExam = (key) => {
        const updated = { ...assessmentConfig };
        delete updated[key];
        setAssessmentConfig(updated);
        saveData({ assessmentConfig: updated });
        showNotify('success', 'Exam Type Removed');
    };

    const renderExamsTab = () => (
        <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
             <div className="p-6 border-b border-gray-100 bg-gray-50/50">
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <FileText className="text-indigo-600" size={20} /> Assessment Types & Marks
                </h3>
                <p className="text-sm text-gray-500 mt-1">Define the maximum marks for various assessments. This controls the Marks Entry interface.</p>
            </div>
            
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end border-b border-gray-100">
                <div className="flex-1">
                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Assessment Name</label>
                    <input 
                        type="text" 
                        disabled={isStructureLocked}
                        value={newExam.name}
                        onChange={e => setNewExam({...newExam, name: e.target.value})}
                        placeholder="e.g. Quiz 1"
                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl font-bold outline-none"
                    />
                </div>
                <div className="w-32">
                     <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Max Marks</label>
                     <input 
                        type="number" 
                        disabled={isStructureLocked}
                        value={newExam.marks}
                        onChange={e => setNewExam({...newExam, marks: e.target.value})}
                        placeholder="10"
                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl font-bold outline-none"
                    />
                </div>
                <button 
                    onClick={handleAddExam}
                    disabled={isStructureLocked}
                    className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 disabled:bg-gray-300"
                >
                    Add
                </button>
            </div>

            <table className="w-full text-left">
                <thead className="bg-gray-50 border-b border-gray-100">
                     <tr>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Assessment Type</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Max Marks</th>
                        <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase w-24">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                    {Object.entries(assessmentConfig).map(([name, marks]) => (
                        <tr key={name}>
                            <td className="px-6 py-4 text-sm font-bold text-gray-900">{name}</td>
                            <td className="px-6 py-4 text-sm font-medium text-gray-700">{marks}</td>
                            <td className="px-6 py-4">
                                <button 
                                    disabled={isStructureLocked}
                                    onClick={() => handleDeleteExam(name)}
                                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                                >
                                    <Trash2 size={16} />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
    const renderReviewTab = () => (
        <div className="space-y-6">
            <div className={`p-6 rounded-2xl border ${isStructureLocked ? 'bg-green-50 border-green-200' : 'bg-yellow-50 border-yellow-200'} flex items-center justify-between`}>
                <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isStructureLocked ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'}`}>
                        {isStructureLocked ? <Lock size={24} /> : <AlertCircle size={24} />}
                    </div>
                    <div>
                        <h3 className={`text-lg font-bold ${isStructureLocked ? 'text-green-800' : 'text-yellow-800'}`}>
                            {isStructureLocked ? 'System Locked & Active' : 'Draft Mode'}
                        </h3>
                        <p className={`text-sm ${isStructureLocked ? 'text-green-600' : 'text-yellow-700'}`}>
                            {isStructureLocked 
                                ? 'The academic structure is active. Modifications are restricted to prevent data inconsistencies.' 
                                : 'Review your configuration carefully. Once activated, changes will be restricted.'}
                        </p>
                    </div>
                </div>
                {!isStructureLocked ? (
                    <button 
                        onClick={handleActivateStructure}
                        className="px-6 py-3 bg-indigo-900 text-white rounded-xl font-bold hover:bg-black shadow-lg transition-transform hover:scale-105"
                    >
                        Confirm &  Activate Structure
                    </button>
                ) : (
                    <button 
                        onClick={handleUnlockStructure}
                        className="px-6 py-3 bg-red-100 text-red-700 rounded-xl font-bold hover:bg-red-200 shadow-sm transition-transform hover:scale-105"
                    >
                        Unlock Structure
                    </button>
                )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="p-6 border-b border-gray-100">
                    <h4 className="font-bold text-gray-900">Configuration Summary</h4>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-gray-100">
                    <div className="p-6 text-center">
                        <div className="text-3xl font-black text-gray-900 mb-1">{courses.length}</div>
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Courses</div>
                    </div>
                    <div className="p-6 text-center">
                        <div className="text-3xl font-black text-gray-900 mb-1">{branches.length}</div>
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Branches</div>
                    </div>
                    <div className="p-6 text-center">
                        <div className="text-3xl font-black text-gray-900 mb-1">{subjects.length}</div>
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Subjects</div>
                    </div>
                    <div className="p-6 text-center">
                        <div className="text-3xl font-black text-gray-900 mb-1">{sections.length}</div>
                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">Total Sections</div>
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <DashboardLayout role="admin">
            <div className="max-w-7xl mx-auto space-y-8 pb-20">
                
                {/* Header */}
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Course & Academic Structure</h1>
                        <p className="text-gray-500 mt-1">Configure the master academic data for the institution.</p>
                    </div>
                    {isStructureLocked && (
                        <div className="flex items-center gap-3">
                            <div className="px-3 py-1 bg-green-100 text-green-700 rounded-lg text-xs font-bold border border-green-200 flex items-center gap-2">
                                <CheckCircle size={14} /> Live
                            </div>
                            <button
                                onClick={handleUnlockStructure}
                                className="px-3 py-1 bg-red-50 text-red-600 rounded-lg text-xs font-bold border border-red-200 hover:bg-red-100 transition-colors flex items-center gap-2"
                            >
                                <Lock size={14} /> Unlock
                            </button>
                        </div>
                    )}
                </div>

                {/* Notifications */}
                <AnimatePresence>
                    {notification && (
                        <Motion.div 
                            initial={{ opacity: 0, y: -20 }} 
                            animate={{ opacity: 1, y: 0 }} 
                            exit={{ opacity: 0 }}
                            className={`fixed top-10 right-10 z-50 px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 ${
                                notification.type === 'error' ? 'bg-red-500 text-white' : 'bg-indigo-900 text-white'
                            }`}
                        >
                            {notification.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle size={20} />}
                            <span className="font-bold">{notification.message}</span>
                        </Motion.div>
                    )}
                </AnimatePresence>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 text-sm font-bold border-b border-gray-200 pb-1">
                    {[
                        { id: 'structure', label: '1. Structure', icon: Layers },
                        { id: 'sections', label: '2. Sections', icon: Users },
                        { id: 'subjects', label: '3. Subjects', icon: BookOpen },
                        { id: 'attendance', label: '4. Attendance Rules', icon: Calendar },
                        { id: 'exams', label: '5. Exam Config', icon: FileText },
                        { id: 'review', label: '6. Review & Activate', icon: CheckCircle },
                    ].map(tab => (
                        <button 
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-5 py-3 rounded-t-xl flex items-center gap-2 transition-all ${
                                activeTab === tab.id 
                                ? 'bg-white border-x border-t border-gray-200 text-indigo-600 relative top-px' 
                                : 'text-gray-500 hover:text-gray-800'
                            }`}
                        >
                            <tab.icon size={16} /> {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="pt-4">
                    {activeTab === 'structure' && renderStructureTab()}
                    {activeTab === 'sections' && renderSectionsTab()}
                    {activeTab === 'subjects' && renderSubjectsTab()}
                    {activeTab === 'attendance' && renderAttendanceTab()}
                    {activeTab === 'exams' && renderExamsTab()}
                    {activeTab === 'review' && renderReviewTab()}
                </div>

            </div>
        </DashboardLayout>
    );
};

export default CourseSetup;
