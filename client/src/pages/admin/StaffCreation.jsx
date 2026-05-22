import React, { useState, useEffect } from 'react';
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { db, firebaseConfig } from '../../firebase/config';
import DashboardLayout from '../../components/DashboardLayout';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { User, X, ChevronRight, Save, UploadCloud, GraduationCap, MapPin, BookOpen } from 'lucide-react';

const StaffCreation = () => {
    const [activeTab, setActiveTab] = useState('basic'); // 'basic', 'academic', 'hr'
    const [academicData, setAcademicData] = useState({ courses: [], branches: [], subjects: [] });
    // const [isLoading, setIsLoading] = useState(false); // Can add this if we want spinners

    useEffect(() => {
        const fetchStructure = async () => {
             try {
                const docRef = doc(db, 'institution', 'academic_structure');
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setAcademicData({
                        courses: data.courses || [],
                        branches: data.branches || [],
                        subjects: data.subjects || []
                    });
                }
             } catch (err) {
                 console.error("Failed to load academic structure", err);
             }
        };
        fetchStructure();
    }, []);

    const [formData, setFormData] = useState({
        // Basic
        staffType: 'teaching', // teaching, non-teaching
        staffId: '',
        fullName: '',
        age: '',
        gender: 'male',
        email: '',
        phone: '',
        address: '',
        
        // Academic / Role
        designation: '', 
        department: '',
        qualification: '', 
        specialization: '', 
        experience: '', 
        joiningDate: '',
        
        // Teaching Specific
        assignedYears: [], // 1st, 2nd, 3rd, 4th
        subjects: '', // e.g. Java, Python
        
        // HR & Salary
        salary: '',
        contractType: 'permanent', 
        panNumber: '',
        bankAccount: ''
    });

    const tabs = [
        { id: 'basic', label: 'Personal & Role' },
        { id: 'academic', label: 'Academic & Professional' },
        { id: 'hr', label: 'HR & Salary' }
    ];

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const toggleYear = (year) => {
        const current = formData.assignedYears;
        const updated = current.includes(year)
            ? current.filter(y => y !== year)
            : [...current, year];
        setFormData({ ...formData, assignedYears: updated });
    };

    const handleNext = () => {
        const currentIndex = tabs.findIndex(t => t.id === activeTab);
        if (currentIndex < tabs.length - 1) {
            setActiveTab(tabs[currentIndex + 1].id);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // 1. Validation
        if (!formData.staffId || !formData.email || !formData.fullName) {
            alert("Please fill in all required fields (Staff ID, Name, Email).");
            return;
        }

        const cleanEmail = formData.email.trim();
        const cleanStaffId = formData.staffId.trim().toUpperCase();
        
        if (cleanStaffId.length < 6) {
             alert("Error: Staff ID must be at least 6 characters long (it is used as the default password).");
             return;
        }

        try {
            // 2. Check Staff ID Uniqueness in Firestore (Optional but recommended)
            // For now, we rely on Email uniqueness from Auth. Data consistency for Staff ID 
            // can be handled by a specific collection query if needed, but we'll skip for MVP speed 
            // unless we want to do a collectionGroup query.

            // 3. Create User in Firebase Auth (Secondary App Method)
            // We use a secondary app instance so we don't log out the current Admin
            const secondaryApp = initializeApp(firebaseConfig, `SecondaryApp_${Date.now()}`);
            const secondaryAuth = getAuth(secondaryApp);
            
            const userCredential = await createUserWithEmailAndPassword(
                secondaryAuth, 
                cleanEmail, 
                cleanStaffId // Password = Staff ID
            );
            
            const uid = userCredential.user.uid;

            // 4. Clean up secondary auth
            await deleteApp(secondaryApp);

            // 5. Save Profile to Firestore
            const staffProfile = {
                ...formData,
                staffId: cleanStaffId,
                email: cleanEmail,
                uid: uid,
                password: cleanStaffId, // Storing for demo purposes (NOT SECURE for prod, but requested)
                role: 'staff',
                createdAt: new Date().toISOString()
            };

            await setDoc(doc(db, "users", uid), staffProfile);
            
            // Also saving to a 'staff_members' collection for easy listing if needed, 
            // or we just query 'users' where role == 'staff'. 
            // Let's rely on 'users' collection as the single source of truth.

            console.log("Staff Created:", staffProfile);
            alert(`Staff Member ${formData.fullName} created successfully! Password set to Staff ID.`);

            // 6. Reset Form
            setFormData({
                staffType: 'teaching', staffId: '', fullName: '', age: '', gender: 'male',
                email: '', phone: '', address: '', designation: '', department: '',
                qualification: '', specialization: '', experience: '', joiningDate: '',
                assignedYears: [], subjects: '', salary: '', contractType: 'permanent',
                panNumber: '', bankAccount: ''
            });
            setActiveTab('basic');

        } catch (error) {
            console.error("Error creating staff:", error);
            if (error.code === 'auth/email-already-in-use') {
                alert("Error: This email is already registered.");
            } else if (error.code === 'auth/weak-password') {
                alert("Error: Password (Staff ID) should be at least 6 characters.");
            } else {
                alert("Error creating staff: " + error.message);
            }
        }
    };

    return (
        <DashboardLayout role="admin">
            <div className="min-h-[calc(100vh-100px)] flex items-center justify-center p-4">
                <Motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white w-full max-w-3xl rounded-3xl shadow-xl border border-gray-100 overflow-hidden relative"
                >
                    {/* Header */}
                    <div className="px-8 pt-8 pb-0 flex justify-between items-start">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
                                <GraduationCap size={24} />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold text-gray-900">Add Staff Member</h1>
                                <p className="text-sm text-gray-500">Create profile for {formData.staffType === 'teaching' ? 'Teaching Faculty' : 'Non-Teaching Staff'}</p>
                            </div>
                        </div>
                        <button className="p-2 hover:bg-gray-50 rounded-full text-gray-400 hover:text-gray-600 transition-colors">
                            <X size={24} />
                        </button>
                    </div>

                    {/* Tabs Navigation */}
                    <div className="px-8 mt-8 border-b border-gray-100 flex gap-8 overflow-x-auto">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`pb-4 text-sm font-semibold transition-all relative whitespace-nowrap ${
                                    activeTab === tab.id ? 'text-blue-600' : 'text-gray-400 hover:text-gray-600'
                                }`}
                            >
                                {tab.label}
                                {activeTab === tab.id && (
                                    <Motion.div 
                                        layoutId="activeTab"
                                        className="absolute bottom-0 left-0 w-full h-0.5 bg-blue-600 rounded-full"
                                    />
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Form Content */}
                    <div className="p-8 min-h-[450px]">
                        <form onSubmit={handleSubmit}>
                            <AnimatePresence mode="wait">
                                {activeTab === 'basic' && (
                                    <Motion.div 
                                        key="basic"
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20 }}
                                        className="space-y-6"
                                    >
                                        {/* Staff Type Toggle */}
                                        <div className="flex p-1 bg-gray-100 rounded-xl mb-6">
                                            {['teaching', 'non-teaching'].map((type) => (
                                                <button
                                                    key={type}
                                                    type="button"
                                                    onClick={() => setFormData({ ...formData, staffType: type })}
                                                    className={`flex-1 py-2.5 rounded-lg text-sm font-bold capitalize transition-all ${
                                                        formData.staffType === type
                                                        ? 'bg-white text-blue-600 shadow-sm'
                                                        : 'text-gray-500 hover:text-gray-700'
                                                    }`}
                                                >
                                                    {type.replace('-', ' ')} Staff
                                                </button>
                                            ))}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <InputGroup 
                                                label="Staff ID" 
                                                name="staffId" 
                                                placeholder="e.g. STF-2024-001" 
                                                value={formData.staffId} 
                                                onChange={handleChange} 
                                                // icon={<BadgeId size={18} />}
                                            />
                                            <InputGroup label="Full Name" name="fullName" placeholder="e.g. Dr. Ramesh Gupta" value={formData.fullName} onChange={handleChange} />
                                            
                                            <div className="grid grid-cols-2 gap-4">
                                                <InputGroup label="Age" name="age" type="number" placeholder="e.g. 35" value={formData.age} onChange={handleChange} />
                                                
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">Gender</label>
                                                    <select 
                                                        name="gender"
                                                        value={formData.gender}
                                                        onChange={handleChange}
                                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                                                    >
                                                        <option value="male">Male</option>
                                                        <option value="female">Female</option>
                                                        <option value="other">Other</option>
                                                    </select>
                                                </div>
                                            </div>

                                            <InputGroup label="Phone Number" name="phone" placeholder="+91 98765 43210" value={formData.phone} onChange={handleChange} />
                                            
                                            <div className="col-span-1 md:col-span-2">
                                                <InputGroup label="Official Email" name="email" type="email" placeholder="staff@engg-college.edu" value={formData.email} onChange={handleChange} />
                                            </div>

                                            <div className="col-span-1 md:col-span-2">
                                                 <label className="block text-sm font-medium text-gray-700 mb-2">Residential Address</label>
                                                 <div className="relative">
                                                    <MapPin className="absolute left-3 top-3 text-gray-400" size={18} />
                                                    <textarea 
                                                        name="address"
                                                        rows="3"
                                                        className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none resize-none"
                                                        placeholder="Enter full permanent address..."
                                                        value={formData.address}
                                                        onChange={handleChange}
                                                    ></textarea>
                                                 </div>
                                            </div>
                                        </div>
                                    </Motion.div>
                                )}

                                {activeTab === 'academic' && (
                                    <Motion.div 
                                        key="academic"
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20 }}
                                        className="space-y-6"
                                    >
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">Department</label>
                                                <select 
                                                        name="department"
                                                        value={formData.department}
                                                        onChange={handleChange}
                                                        className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                                                    >
                                                        <option value="">-- Select --</option>
                                                        {/* Dynamic Branches from Academic Structure */}
                                                        {academicData.branches && [...new Set(academicData.branches.map(b => b.name))].map(branchName => (
                                                            <option key={branchName} value={branchName}>{branchName}</option>
                                                        ))}
                                                        <option value="Administration">Administration (Non-Teaching)</option>
                                                        {/* Fallback if no data */}
                                                        {(!academicData.branches || academicData.branches.length === 0) && (
                                                            <>
                                                                <option value="CSE">CSE</option>
                                                                <option value="ECE">ECE</option>
                                                            </>
                                                        )}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-2">Designation</label>
                                                <input 
                                                    type="text" 
                                                    name="designation"
                                                    placeholder={formData.staffType === 'teaching' ? "e.g. Assistant Professor" : "e.g. Lab Technician"}
                                                    value={formData.designation}
                                                    onChange={handleChange}
                                                    className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl outline-none"
                                                />
                                            </div>

                                            {formData.staffType === 'teaching' && (
                                                <>
                                                    <div className="col-span-2 bg-blue-50/50 p-6 rounded-2xl border border-blue-100 space-y-4">
                                                        <h3 className="font-bold text-blue-900 flex items-center gap-2">
                                                            <BookOpen size={18} /> Teaching Assignments
                                                        </h3>
                                                        
                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-700 mb-2">Assigned Years (Class In-charge / Teaching)</label>
                                                            <div className="flex gap-3 flex-wrap">
                                                                {(() => {
                                                                    const maxDuration = academicData.courses?.reduce((max, c) => Math.max(max, parseInt(c.duration || 4)), 4) || 4;
                                                                    const yearOptions = Array.from({ length: maxDuration }, (_, i) => `${i + 1}${['st', 'nd', 'rd'][i] || 'th'} Year`);
                                                                    
                                                                    return yearOptions.map((year) => (
                                                                        <button
                                                                            key={year}
                                                                            type="button"
                                                                            onClick={() => toggleYear(year)}
                                                                            className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-all ${
                                                                                formData.assignedYears.includes(year)
                                                                                ? 'bg-blue-600 text-white border-blue-600'
                                                                                : 'bg-white text-gray-600 border-gray-200 hover:border-blue-400'
                                                                            }`}
                                                                        >
                                                                            {year}
                                                                        </button>
                                                                    ));
                                                                })()}
                                                            </div>
                                                        </div>

                                                        <div>
                                                            <label className="block text-sm font-medium text-gray-700 mb-2">Subjects Handling</label>
                                                            <div className="space-y-3">
                                                                <input 
                                                                    type="text" 
                                                                    name="subjects"
                                                                    className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 outline-none"
                                                                    placeholder="e.g. Java, Python (Type or select from below)"
                                                                    value={formData.subjects}
                                                                    onChange={handleChange}
                                                                />
                                                                
                                                                {/* Dynamic Subject Catalog */}
                                                                {formData.department && academicData.subjects && (
                                                                    <div className="bg-white p-3 rounded-xl border border-blue-100">
                                                                        <p className="text-xs font-bold text-gray-400 uppercase mb-2">Select from {formData.department} Curriculum:</p>
                                                                        <div className="flex flex-wrap gap-2">
                                                                            {academicData.subjects
                                                                                .filter(sub => {
                                                                                    const branch = academicData.branches.find(b => b.id === sub.branchId);
                                                                                    return branch && branch.name === formData.department;
                                                                                })
                                                                                .map(sub => (
                                                                                <button
                                                                                    key={sub.id}
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        const current = formData.subjects ? formData.subjects.split(',').map(s => s.trim()) : [];
                                                                                        if (!current.includes(sub.name)) {
                                                                                            setFormData({
                                                                                                ...formData,
                                                                                                subjects: formData.subjects ? `${formData.subjects}, ${sub.name}` : sub.name
                                                                                            });
                                                                                        }
                                                                                    }}
                                                                                    className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs rounded border border-indigo-100 transition-colors"
                                                                                >
                                                                                    + {sub.name}
                                                                                </button>
                                                                            ))}
                                                                            {academicData.subjects.filter(sub => {
                                                                                const branch = academicData.branches.find(b => b.id === sub.branchId);
                                                                                return branch && branch.name === formData.department;
                                                                            }).length === 0 && (
                                                                                <span className="text-xs text-gray-400 italic">No subjects found for this department.</span>
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </>
                                            )}

                                            <div className="grid grid-cols-2 gap-4">
                                                <InputGroup label="Qualification" name="qualification" placeholder="e.g. M.Tech" value={formData.qualification} onChange={handleChange} />
                                                <InputGroup label="Experience (Yrs)" name="experience" type="number" placeholder="5" value={formData.experience} onChange={handleChange} />
                                            </div>
                                            
                                            <InputGroup label="Joining Date" name="joiningDate" type="date" value={formData.joiningDate} onChange={handleChange} />
                                        </div>
                                    </Motion.div>
                                )}

                                {activeTab === 'hr' && (
                                    <Motion.div 
                                        key="hr"
                                        initial={{ opacity: 0, x: 20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: -20 }}
                                        className="space-y-6"
                                    >
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-2">Contract Type</label>
                                            <div className="flex gap-2 bg-gray-50 p-1 rounded-xl border border-gray-100">
                                                {['Permanent', 'Visiting', 'Adjunct', 'Contractual'].map((type) => (
                                                    <button
                                                        key={type}
                                                        type="button"
                                                        onClick={() => setFormData({...formData, contractType: type.toLowerCase()})}
                                                        className={`flex-1 py-2.5 rounded-lg text-xs font-semibold transition-all capitalize ${
                                                            formData.contractType === type.toLowerCase()
                                                            ? 'bg-white text-blue-600 shadow-sm border border-gray-100'
                                                            : 'text-gray-500 hover:text-gray-900'
                                                        }`}
                                                    >
                                                        {type}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <InputGroup label="Monthly Salary (₹)" name="salary" type="number" placeholder="e.g. 75000" value={formData.salary} onChange={handleChange} />
                                        
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <InputGroup label="PAN Number" name="panNumber" placeholder="ABCDE1234F" value={formData.panNumber} onChange={handleChange} />
                                            <InputGroup label="Bank Account No" name="bankAccount" placeholder="xxxxxxxxxx" value={formData.bankAccount} onChange={handleChange} />
                                        </div>

                                        <div className="border border-dashed border-gray-200 rounded-xl p-4 flex items-center justify-center gap-4 cursor-pointer hover:bg-gray-50 bg-gray-50/50 transition-colors">
                                            <div className="w-10 h-10 bg-white rounded-full shadow-sm flex items-center justify-center text-blue-600 border border-gray-100">
                                                <UploadCloud size={20} />
                                            </div>
                                            <div className="text-left">
                                                <p className="text-sm font-bold text-gray-900">Upload Documents</p>
                                                <p className="text-xs text-gray-500">Resume / ID Proof (Max 5MB)</p>
                                            </div>
                                        </div>
                                    </Motion.div>
                                )}
                            </AnimatePresence>
                        </form>
                    </div>

                    {/* Footer Actions */}
                    <div className="px-8 pb-8 pt-4 flex justify-end gap-4 border-t border-gray-50 mt-4">
                        {activeTab !== 'basic' && (
                            <button 
                                type="button"
                                onClick={() => setActiveTab(tabs[tabs.findIndex(t => t.id === activeTab) - 1].id)}
                                className="px-6 py-3 rounded-xl text-gray-600 font-bold hover:bg-gray-100 transition-colors"
                            >
                                Back
                            </button>
                        )}
                        
                        {activeTab !== 'hr' ? (
                            <button 
                                type="button"
                                onClick={handleNext}
                                className="px-8 py-3 bg-gray-900 text-white font-bold rounded-xl hover:bg-gray-800 transition-all flex items-center shadow-lg shadow-gray-200"
                            >
                                Next Step <ChevronRight size={16} className="ml-2" />
                            </button>
                        ) : (
                            <button 
                                onClick={handleSubmit}
                                className="px-8 py-3 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 flex items-center"
                            >
                                <Save size={18} className="mr-2" /> Create Staff
                            </button>
                        )}
                    </div>
                </Motion.div>
            </div>
        </DashboardLayout>
    );
};

const InputGroup = ({ label, name, type = "text", placeholder, value, onChange, icon }) => (
    <div className="space-y-1.5 w-full">
        <label className="block text-sm font-medium text-gray-700">{label}</label>
        <div className="relative">
            {icon && (
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    {icon}
                </div>
            )}
            <input 
                type={type}
                name={name}
                className={`w-full ${icon ? 'pl-10' : 'px-4'} py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all outline-none text-gray-900 placeholder:text-gray-400`}
                placeholder={placeholder}
                value={value}
                onChange={onChange}
            />
        </div>
    </div>
);

export default StaffCreation;
