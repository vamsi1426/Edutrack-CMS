import React, { useState, useEffect } from 'react';
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc, setDoc, collection, query, where, getDocs } from "firebase/firestore";
import { db, firebaseConfig } from '../../firebase/config';
import DashboardLayout from '../../components/DashboardLayout';
import { Save, UserPlus, FileText, CheckCircle, AlertCircle } from 'lucide-react';


const StudentCreation = () => {
    // Form State
    const [academicData, setAcademicData] = useState({ courses: [], branches: [], sections: [] });
    const [formData, setFormData] = useState({
        // Academic Info
        course: '', 
        batchStart: '2024',
        batchEnd: '2028',
        branch: '',
        section: '',
        studentStatus: 'Active',
        
        // Personal Info
        firstName: '',
        lastName: '',
        registerNumber: '',
        rollNumber: '',
        casteCode: 'OC',
        dob: '',
        gender: 'Male',
        
        // Contact Info
        phoneNumber: '',
        email: '',
        address: '',
        
        // Parent Info
        fatherName: '',
        fatherOccupation: '',
        
        // Background Info
        interGroup: 'MPC',
        interMarks: '',
        interCgpa: '',
        interYearOfPassing: '',
        emcetRank: '',
        
        // Fee Info
        feeType: 'Normal' // Normal, Reimbursement
    });

    const [message, setMessage] = useState({ type: '', text: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Fetch Academic Structure
    useEffect(() => {
        const fetchStructure = async () => {
             try {
                const docRef = doc(db, 'institution', 'academic_structure');
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setAcademicData(data);
                    
                    // Set defaults if data exists
                    if (data.courses && data.courses.length > 0) {
                        const defaultCourse = data.courses[0];
                        const defaultBranches = data.branches.filter(b => b.courseId === defaultCourse.id);
                        
                        setFormData(prev => ({
                            ...prev,
                            course: defaultCourse.name,
                            branch: defaultBranches.length > 0 ? defaultBranches[0].name : '',
                            section: 'A' // Default
                        }));
                    }
                }
             } catch (err) {
                 console.error("Failed to load academic structure", err);
             }
        };
        fetchStructure();
    }, []);

    // Derived Options
    const courses = academicData.courses || [];
    const selectedCourseId = courses.find(c => c.name === formData.course)?.id;
    
    const branches = academicData.branches
        ? academicData.branches.filter(b => b.courseId === selectedCourseId)
        : [];
        
    const selectedBranchId = branches.find(b => b.name === formData.branch)?.id;
    
    // Get unique section names for the selected branch (across all years)
    const sections = academicData.sections
        ? [...new Set(academicData.sections
            .filter(s => s.courseId === selectedCourseId && s.branchId === selectedBranchId)
            .map(s => s.name))]
            .sort()
        : ['A', 'B', 'C', 'D'];

    // Handle Input Changes
    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // Handle Submission
    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage({ type: '', text: '' });
        
        // Basic Validation
        const cleanRoll = formData.rollNumber.trim().toUpperCase();
        const cleanEmail = formData.email.trim();
        if (!cleanRoll || !formData.firstName || !formData.branch || !cleanEmail) {
            setMessage({ type: 'error', text: 'Please fill in all required fields (Roll No, Name, Branch, Email).' });
            return;
        }
        
        if (cleanRoll.length < 6) {
             setMessage({ type: 'error', text: 'Error: Roll Number must be at least 6 characters long (it is used as the default password).' });
             return;
        }

        setIsSubmitting(true);

        try {
            // 1. Check for duplicate Roll Number in Firestore
            const q = query(collection(db, "users"), where("rollNumber", "==", cleanRoll));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
                setMessage({ type: 'error', text: 'Student with this Roll Number already exists!' });
                setIsSubmitting(false);
                return;
            }

            // 2. Create User in Firebase Auth (Secondary App Method)
            // We use a secondary app instance so we don't log out the current user (Staff/Admin)
            const secondaryApp = initializeApp(firebaseConfig, `SecondaryApp_${Date.now()}`);
            const secondaryAuth = getAuth(secondaryApp);
            
            const userCredential = await createUserWithEmailAndPassword(
                secondaryAuth, 
                cleanEmail, 
                cleanRoll // Password = Roll Number
            );
            
            const uid = userCredential.user.uid;

            // 3. Clean up secondary auth
            await deleteApp(secondaryApp);

            // 4. Fetch Fee Structure & Save Profile
            // Generate Fee ID: e.g. B.Tech_CSE_Normal
            const feeDocId = `${formData.course}_${formData.branch}_${formData.feeType.replace(/\s+/g, '')}`;
            let studentTotalFee = 0;
            
            try {
                const feeDocRef = doc(db, 'fee_structures', feeDocId);
                const feeDocSnap = await getDoc(feeDocRef);
                if (feeDocSnap.exists()) {
                    studentTotalFee = feeDocSnap.data().totalFee || 0;
                } else {
                    console.warn(`Fee structure not found for ID: ${feeDocId}. Defaulting to 0.`);
                }
            } catch (feeErr) {
                console.error("Error fetching fee structure:", feeErr);
            }

            const studentProfile = {
                ...formData,
                rollNumber: cleanRoll,
                email: cleanEmail,
                uid: uid,
                role: 'student',
                fullName: `${formData.firstName} ${formData.lastName}`, // Convenience field
                password: cleanRoll, // Storing for demo purposes (NOT SECURE for prod)
                
                // Fee Financials
                totalFee: studentTotalFee,
                paidFee: 0,
                feeStatus: 'Pending',
                
                createdAt: new Date().toISOString()
            };

            await setDoc(doc(db, "users", uid), studentProfile);

            setMessage({ type: 'success', text: `Student ${formData.firstName} created successfully!` });
            
            // Reset crucial fields
            setFormData(prev => ({
                ...prev,
                firstName: '', lastName: '', registerNumber: '', rollNumber: '', 
                phoneNumber: '', email: '', interMarks: '', emcetRank: ''
            }));

        } catch (error) {
            console.error("Error creating student:", error);
            if (error.code === 'auth/email-already-in-use') {
                setMessage({ type: 'error', text: 'Error: This email is already registered.' });
            } else if (error.code === 'auth/weak-password') {
                setMessage({ type: 'error', text: 'Error: Password (Roll No) should be at least 6 characters.' });
            } else {
                setMessage({ type: 'error', text: 'Error creating student: ' + error.message });
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <DashboardLayout role="admin">
            <div className="max-w-7xl mx-auto space-y-6 pb-10">
                {/* Header */}
                <div className="flex items-center gap-4 mb-8">
                    <div className="p-3 bg-blue-600 rounded-xl text-white shadow-lg shadow-blue-200">
                        <UserPlus size={28} />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Student Creation</h1>
                        <p className="text-gray-500">Register new students to the academic system.</p>
                    </div>
                </div>

                {/* Feedback Message */}
                {message.text && (
                    <div 
                        className={`p-4 rounded-xl flex items-center gap-3 animate-fade-in-down ${
                            message.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'
                        }`}
                    >
                        {message.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
                        <span className="font-medium">{message.text}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* Left Column: Academic & Personal */}
                    <div className="space-y-6 lg:col-span-2">
                        
                        {/* 1. Academic Details */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                                <FileText size={18} className="text-blue-500" /> Academic Information
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Course</label>
                                    <select 
                                        name="course" 
                                        value={formData.course} 
                                        onChange={(e) => {
                                            // Reset branch when course changes
                                            const newCourseId = courses.find(c => c.name === e.target.value)?.id;
                                            const newBranches = academicData.branches.filter(b => b.courseId === newCourseId);
                                            setFormData({
                                                ...formData, 
                                                course: e.target.value,
                                                branch: newBranches.length > 0 ? newBranches[0].name : ''
                                            });
                                        }} 
                                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                    >
                                        <option value="">Select Course</option>
                                        {courses.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Branch</label>
                                    <select name="branch" value={formData.branch} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                                        <option value="">Select Branch</option>
                                        {branches.map(b => <option key={b.id} value={b.name}>{b.name}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Batch Start Date</label>
                                    <input 
                                        type="date" 
                                        name="batchStart" 
                                        value={formData.batchStart} 
                                        onChange={(e) => {
                                            const startDate = e.target.value;
                                            const courseObj = courses.find(c => c.name === formData.course);
                                            const duration = courseObj ? parseInt(courseObj.duration) : 4;
                                            
                                            // Calc End Date
                                            const start = new Date(startDate);
                                            const end = new Date(start);
                                            end.setFullYear(start.getFullYear() + duration);
                                            const endDateStr = end.toISOString().split('T')[0];

                                            // Calc Current Year/Sem
                                            const now = new Date();
                                            let diffMonths = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
                                            if (diffMonths < 0) diffMonths = 0;
                                            
                                            const currentSem = Math.ceil((diffMonths + 1) / 6); 
                                            const currentYear = Math.ceil(currentSem / 2);

                                            // Cap logic
                                            const finalYear = currentYear > duration ? duration : currentYear;
                                            const finalSem = currentSem > (duration * 2) ? (duration * 2) : currentSem;

                                            setFormData(prev => ({
                                                ...prev,
                                                batchStart: startDate,
                                                batchEnd: endDateStr,
                                                currentYear: finalYear,
                                                currentSemester: finalSem
                                            }));
                                        }} 
                                        className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Batch End Date (Auto)</label>
                                    <input 
                                        type="date" 
                                        name="batchEnd" 
                                        value={formData.batchEnd} 
                                        readOnly
                                        className="w-full p-2.5 bg-gray-100 border border-gray-200 rounded-lg text-sm font-semibold text-gray-500 outline-none cursor-not-allowed"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2 col-span-1 md:col-span-2 mt-2 p-3 bg-blue-50/50 rounded-xl border border-blue-50">
                                    <div>
                                         <label className="block text-[10px] font-bold text-blue-400 uppercase mb-1">Current Year</label>
                                         <div className="text-sm font-bold text-blue-900">{formData.currentYear || '-'} Year</div>
                                    </div>
                                    <div>
                                         <label className="block text-[10px] font-bold text-blue-400 uppercase mb-1">Current Semester</label>
                                         <div className="text-sm font-bold text-blue-900">{formData.currentSemester || '-'} Semester</div>
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Status</label>
                                    <select name="studentStatus" value={formData.studentStatus} onChange={handleChange} className="w-full p-2.5 bg-green-50 border border-green-100 text-green-700 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-green-500 outline-none">
                                        <option value="Active">Active</option>
                                        <option value="Inactive">Inactive</option>
                                        <option value="Suspended">Suspended</option>
                                    </select>
                                </div>
                                
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Section</label>
                                    <select name="section" value={formData.section} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                                        {sections.length > 0 ? sections.map(s => <option key={s} value={s}>{s}</option>) : <option value="A">A</option>}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Fee Type</label>
                                    <select name="feeType" value={formData.feeType} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none">
                                        <option value="Normal">Normal</option>
                                        <option value="Reimbursement">Reimbursement</option>
                                        <option value="Management Quota">Management Quota</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {/* 2. Personal Information */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                            <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                                <UserPlus size={18} className="text-purple-500" /> Personal Details
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">Roll Number (Login ID) *</label>
                                        <input type="text" name="rollNumber" required value={formData.rollNumber} onChange={handleChange} placeholder="e.g. 24A91A0501" className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none uppercase font-mono tracking-wider" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">Register Number</label>
                                        <input type="text" name="registerNumber" value={formData.registerNumber} onChange={handleChange} placeholder="Registration No." className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none uppercase" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 mb-1">First Name *</label>
                                            <input type="text" name="firstName" required value={formData.firstName} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 mb-1">Last Name</label>
                                            <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 mb-1">Caste Category</label>
                                            <select name="casteCode" value={formData.casteCode} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                                                <option value="OC">OC</option>
                                                <option value="BC-A">BC-A</option>
                                                <option value="BC-B">BC-B</option>
                                                <option value="BC-D">BC-D</option>
                                                <option value="SC">SC</option>
                                                <option value="ST">ST</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-gray-500 mb-1">Gender</label>
                                            <select name="gender" value={formData.gender} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                                                <option value="Male">Male</option>
                                                <option value="Female">Female</option>
                                                <option value="Other">Other</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">Father's Name</label>
                                        <input type="text" name="fatherName" value={formData.fatherName} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">Father's Occupation</label>
                                        <input type="text" name="fatherOccupation" value={formData.fatherOccupation} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* Right Column: Contact & Background */}
                    <div className="space-y-6">
                        
                        {/* 3. Contact Info */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                            <h2 className="text-lg font-bold text-gray-800 mb-4">Contact Details</h2>
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Phone Number</label>
                                    <input type="tel" name="phoneNumber" value={formData.phoneNumber} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="+91" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Email Address</label>
                                    <input type="email" name="email" value={formData.email} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="student@example.com" />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">Address</label>
                                    <textarea name="address" value={formData.address} onChange={handleChange} rows="3" className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none" placeholder="Permanent Address"></textarea>
                                </div>
                            </div>
                        </div>

                        {/* 4. Previous Education */}
                        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                            <h2 className="text-lg font-bold text-gray-800 mb-4">Background Info</h2>
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">Inter Group</label>
                                        <input type="text" name="interGroup" value={formData.interGroup} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. MPC" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">Year of Pass</label>
                                        <input type="text" name="interYearOfPassing" value={formData.interYearOfPassing} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">Inter Marks</label>
                                        <input type="text" name="interMarks" value={formData.interMarks} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 mb-1">Inter CGPA</label>
                                        <input type="text" name="interCgpa" value={formData.interCgpa} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 mb-1">EAMCET Rank</label>
                                    <input type="text" name="emcetRank" value={formData.emcetRank} onChange={handleChange} className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                                </div>
                            </div>
                        </div>

                        {/* Submit Actions */}
                        <div className="pt-4">
                            <button 
                                type="submit" 
                                disabled={isSubmitting}
                                className={`w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-blue-200 transition-all active:scale-95 flex items-center justify-center gap-2 ${isSubmitting ? 'opacity-70 cursor-not-allowed' : ''}`}
                            >
                                <Save size={20} /> {isSubmitting ? 'Creating Student...' : 'Create Student Account'}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </DashboardLayout>
    );
};

export default StudentCreation;
