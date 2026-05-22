import React, { useState, useEffect } from 'react';
import { doc, getDoc, setDoc, updateDoc, addDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../../firebase/config';
import DashboardLayout from '../../components/DashboardLayout';
import { motion as Motion } from 'framer-motion';
import { DollarSign, Save, Search, Filter, Plus, ChevronDown, CheckCircle, AlertCircle, FileText, CreditCard, Wallet, UserCircle, Calendar } from 'lucide-react';

const FeeManagement = () => {
    const [activeTab, setActiveTab] = useState('structure'); // 'structure', 'payments', 'add_payment'

    return (
        <DashboardLayout role="admin">
            <div className="space-y-6 pb-20">
                <div>
                   <h1 className="text-2xl font-bold text-gray-900">Fee Management</h1>
                   <p className="text-gray-500">Configure fee structures and track student payments.</p>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap gap-2 bg-white p-1 rounded-xl shadow-sm border border-gray-100 w-full md:w-fit">
                    <button
                        onClick={() => setActiveTab('structure')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${
                            activeTab === 'structure' 
                            ? 'bg-green-50 text-green-700 shadow-sm' 
                            : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                        }`}
                    >
                        <FileText size={18} /> Fee Structure Setup
                    </button>
                    <button
                        onClick={() => setActiveTab('payments')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${
                            activeTab === 'payments' 
                            ? 'bg-green-50 text-green-700 shadow-sm' 
                            : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                        }`}
                    >
                        <CreditCard size={18} /> Student Fee Payments
                    </button>
                    <button
                        onClick={() => setActiveTab('add_payment')}
                        className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-all flex items-center gap-2 ${
                            activeTab === 'add_payment' 
                            ? 'bg-green-50 text-green-700 shadow-sm' 
                            : 'text-gray-500 hover:text-gray-900 hover:bg-gray-50'
                        }`}
                    >
                        <Wallet size={18} /> Add Payment Section
                    </button>
                </div>

                {/* Content */}
                <Motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                >
                    {activeTab === 'structure' && <FeeStructureSetup />}
                    {activeTab === 'payments' && <StudentFeePayments />}
                    {activeTab === 'add_payment' && <AddPaymentSection />}
                </Motion.div>
            </div>
        </DashboardLayout>
    );
};

// --- HELPER: Key Generator ---
const getFeeStructureId = (c, b, fType) => {
    if (!c || !b) return null;
    return `${c}_${b}_${(fType||'Normal').replace(/\s+/g, '')}`;
};

// --- SUB-COMPONENT: Fee Structure Setup ---
const DEFAULT_FEE_HEADS = [
    { id: 1, name: 'Tuition Fee', amount: 60000 },
    { id: 2, name: 'Exam Fee', amount: 3000 },
    { id: 3, name: 'Library Fee', amount: 2000 },
    { id: 4, name: 'T&P Fee', amount: 5000 },
];

const FeeStructureSetup = () => {
    // Default Data
    const [course, setCourse] = useState('B.Tech');
    const [branch, setBranch] = useState('CSE');
    const [feeType, setFeeType] = useState('Normal'); // Normal, Reimbursement, Management
    const [feeMode, setFeeMode] = useState('Yearly');
    const [academicData, setAcademicData] = useState({ courses: [], branches: [] });

    const [feeHeads, setFeeHeads] = useState(DEFAULT_FEE_HEADS);
    const [isLoading, setIsLoading] = useState(false);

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
                console.error("Error fetching academic structure:", err);
            }
        };
        fetchStructure();
    }, []);

    // Load Data when Context Changes
    useEffect(() => {
        const fetchFeeStructure = async () => {
            setIsLoading(true);
            const docId = getFeeStructureId(course, branch, feeType);
            try {
                const docRef = doc(db, 'fee_structures', docId);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    if (data && Array.isArray(data.feeHeads)) {
                        setFeeHeads(data.feeHeads);
                        setFeeMode(data.feeMode || 'Yearly');
                    } else {
                        setFeeHeads(DEFAULT_FEE_HEADS); // Fallback
                    }
                } else {
                    setFeeHeads(DEFAULT_FEE_HEADS); // Default if not found
                }
            } catch (e) {
                console.error("Error loading fee structure", e);
                setFeeHeads(DEFAULT_FEE_HEADS);
            } finally {
                setIsLoading(false);
            }
        };
        fetchFeeStructure();
    }, [course, branch, feeType]);


    // Safe Total Calculation
    const totalFee = Array.isArray(feeHeads) 
        ? feeHeads.reduce((acc, curr) => acc + Number(curr?.amount || 0), 0) 
        : 0;

    const handleHeadChange = (id, field, val) => {
        if (!Array.isArray(feeHeads)) return;
        setFeeHeads(feeHeads.map(h => h.id === id ? { ...h, [field]: val } : h));
    };

    const handleAddHead = () => {
        setFeeHeads([...feeHeads, { id: Date.now(), name: 'New Fee Head', amount: 0 }]);
    };

    const handleDeleteHead = (id) => {
        setFeeHeads(feeHeads.filter(h => h.id !== id));
    };

    const handleSave = async () => {
        setIsLoading(true);
        const safeFeeHeads = Array.isArray(feeHeads) ? feeHeads.filter(h => h) : [];
        const data = {
            course, branch, feeType, feeMode,
            feeHeads: safeFeeHeads,
            totalFee: safeFeeHeads.reduce((acc, curr) => acc + Number(curr?.amount || 0), 0),
            updatedAt: new Date().toISOString()
        };
        
        const docId = getFeeStructureId(course, branch, feeType);

        try {
            await setDoc(doc(db, 'fee_structures', docId), data);
            alert(`Fee Structure Saved for ${course} - ${branch} (${feeType})!`);
        } catch (error) {
            console.error("Error saving fee structure:", error);
            alert("Failed to save fee structure.");
        } finally {
            setIsLoading(false);
        }
    };

    // Derived Lists for Dropdowns
    const courseList = academicData.courses?.length > 0 ? academicData.courses.map(c => c.name) : ['B.Tech', 'M.Tech', 'MBA'];
    
    // Filter branches based on selected course if relationships exist
    const selectedCourseId = academicData.courses?.find(c => c.name === course)?.id;
    const branchList = academicData.branches?.length > 0 
        ? academicData.branches
            .filter(b => !selectedCourseId || b.courseId === selectedCourseId)
            .map(b => b.name)
        : ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL'];

    return (
        <div className="space-y-6">
            {/* 1. Context Selection */}
            <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                    <Filter size={18} className="text-gray-400" /> Configuration Context
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Course</label>
                        <select 
                            value={course} onChange={(e) => setCourse(e.target.value)}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:ring-2 focus:ring-green-100"
                        >
                            {courseList.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Branch</label>
                        <select 
                            value={branch} onChange={(e) => setBranch(e.target.value)}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:ring-2 focus:ring-green-100"
                        >
                            {[...new Set(branchList)].map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Fee Type</label>
                        <select 
                            value={feeType} onChange={(e) => setFeeType(e.target.value)}
                            className="w-full p-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-700 outline-none focus:ring-2 focus:ring-green-100"
                        >
                            <option value="Normal">Normal</option>
                            <option value="Reimbursement">Reimbursement</option>
                            <option value="Management Quota">Management Quota</option>
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Fee Mode</label>
                        <div className="flex bg-gray-50 p-1 rounded-xl border border-gray-200">
                             <button 
                                bit=""
                                onClick={() => setFeeMode('Yearly')}
                                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${feeMode === 'Yearly' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500'}`}
                             >
                                 Year-wise
                             </button>
                             <button 
                                onClick={() => setFeeMode('Semester')}
                                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${feeMode === 'Semester' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500'}`}
                             >
                                 Sem-wise
                             </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* 2. Fee Definition Table */}
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                    <div>
                        <h3 className="text-lg font-bold text-gray-900">Fee Breakdown</h3>
                        <p className="text-xs text-gray-500">Define fee heads for {course} - {branch} ({feeType})</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="text-right">
                             <div className="text-xs text-gray-400 font-bold uppercase">Total Fee / Year</div>
                             <div className="text-2xl font-extrabold text-green-600">₹ {totalFee.toLocaleString()}</div>
                        </div>
                        <button 
                            onClick={handleSave}
                            disabled={isLoading}
                            className={`px-6 py-2.5 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 shadow-lg shadow-green-100 flex items-center gap-2 ${isLoading ? 'opacity-70 cursor-not-allowed' : ''}`}
                        >
                            {isLoading ? 'Saving...' : <><Save size={18} /> Save Structure</>}
                        </button>
                    </div>
                </div>
                
                <table className="w-full text-left">
                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                        <tr>
                            <th className="px-6 py-4 w-1/3">Fee Component</th>
                            <th className="px-6 py-4 w-64">Amount (₹)</th>
                            <th className="px-6 py-4">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                        {feeHeads.map((head) => (
                            <tr key={head.id} className="hover:bg-gray-50/50 group">
                                <td className="px-6 py-4">
                                     <input
                                        type="text"
                                        value={head.name}
                                        onChange={(e) => handleHeadChange(head.id, 'name', e.target.value)}
                                        className="w-full bg-transparent border-b border-transparent hover:border-gray-300 focus:border-blue-500 font-semibold text-gray-900 outline-none transition-colors"
                                        placeholder="Enter Fee Name"
                                    />
                                </td>
                                <td className="px-6 py-4">
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <span className="text-gray-400 font-bold">₹</span>
                                        </div>
                                        <input
                                            type="number"
                                            value={head.amount}
                                            onChange={(e) => handleHeadChange(head.id, 'amount', e.target.value)}
                                            className="pl-8 w-full p-2 bg-white border border-gray-200 rounded-lg text-sm font-bold text-gray-900 outline-none focus:border-green-500 focus:ring-2 focus:ring-green-50"
                                        />
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    <button 
                                        onClick={() => handleDeleteHead(head.id)}
                                        className="text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-all font-medium text-sm"
                                    >
                                        Remove
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <div className="p-4 bg-gray-50 border-t border-gray-100">
                    <button 
                        onClick={handleAddHead}
                        className="text-sm font-bold text-green-600 hover:underline flex items-center gap-1"
                    >
                        <Plus size={16} /> Add New Fee Head
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- SUB-COMPONENT: Student Fee Payments ---
const StudentFeePayments = () => {
    const [students, setStudents] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [academicData, setAcademicData] = useState({ branches: [] });
    const [selectedBranch, setSelectedBranch] = useState('All Branches');
    const [statusFilter, setStatusFilter] = useState('All');
    const [feeMap, setFeeMap] = useState({});

    // 1. Fetch Academic Structure (for Filters)
    useEffect(() => {
        const fetchStructure = async () => {
            try {
                const docRef = doc(db, 'institution', 'academic_structure');
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    setAcademicData(docSnap.data());
                }
            } catch (err) { console.error(err); }
        };
        fetchStructure();
    }, []);

    // 2. Fetch Fee Structures Map (for Dynamic Totals)
    useEffect(() => {
        const fetchFees = async () => {
            try {
                const q = query(collection(db, 'fee_structures'));
                const snap = await getDocs(q);
                const map = {};
                snap.docs.forEach(doc => {
                    map[doc.id] = doc.data().totalFee;
                });
                setFeeMap(map);
            } catch(e) { console.error(e); }
        };
        fetchFees();
    }, []);

    // 3. Fetch Students & Map Totals
    useEffect(() => {
        const fetchStudents = async () => {
            try {
                const q = query(collection(db, "users"), where("role", "==", "student"));
                const querySnapshot = await getDocs(q);
                const fetchedStudents = querySnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));

                const enrichedStudents = fetchedStudents.map(s => {
                    // DYNAMIC TOTAL LOOKUP
                    const fType = s.feeType || 'Normal';
                    const key = getFeeStructureId(s.course, s.branch, fType);
                    const dynamicTotal = feeMap[key] || s.totalFee || 70000;

                    return {
                        ...s,
                        total: dynamicTotal, // Use Dynamic from Fee Structure
                        paid: s.paidFee || 0,
                        status: (s.paidFee || 0) >= dynamicTotal ? 'Paid' : (s.paidFee > 0 ? 'Partial' : 'Pending'), // Re-eval status dynamic
                        branch: s.branch || 'Unknown',
                        section: s.section || 'A',
                        year: s.year || '1st'
                    };
                });
                setStudents(enrichedStudents);
            } catch (error) {
                console.error("Error fetching students:", error);
            } finally {
                setIsLoading(false);
            }
        };
        
        fetchStudents();
    }, [feeMap]); // Re-runs when fee structures are loaded

    const getStatusColor = (status) => {
        if(status === 'Paid') return 'bg-green-100 text-green-700 border-green-200';
        if(status === 'Partial') return 'bg-yellow-100 text-yellow-700 border-yellow-200';
        return 'bg-red-100 text-red-700 border-red-200';
    };

    // Filter Logic
    const filteredStudents = students
        .filter(s => selectedBranch === 'All Branches' || s.branch === selectedBranch)
        .filter(s => {
            if (statusFilter === 'All') return true;
            if (statusFilter === 'Fully Paid') return s.status === 'Paid';
            if (statusFilter === 'Partial') return s.status === 'Partial';
            if (statusFilter === 'Pending') return s.status === 'Pending';
            return true;
        });

    const branchList = academicData.branches && academicData.branches.length > 0
        ? ['All Branches', ...new Set(academicData.branches.map(b => b.name))]
        : ['All Branches', 'CSE', 'ECE'];

    return (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col h-[600px]">
            {/* Filter Toolbar */}
            <div className="p-4 border-b border-gray-100 flex flex-wrap gap-3 items-center bg-gray-50/50">
                <div className="relative flex-1 min-w-[200px]">
                     <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                     <input 
                        type="text" 
                        placeholder="Search by ID or Name..." 
                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-100" 
                    />
                </div>
                
                <select 
                    value={selectedBranch}
                    onChange={(e) => setSelectedBranch(e.target.value)}
                    className="px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 outline-none"
                >
                    {branchList.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
                <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="px-3 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 outline-none"
                >
                    <option value="All">All Status</option>
                    <option value="Fully Paid">Fully Paid</option>
                    <option value="Partial">Partial</option>
                    <option value="Pending">Pending</option>
                </select>
            </div>

            {/* Table */}
            <div className="overflow-auto flex-1">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-white sticky top-0 z-10 text-xs font-bold text-gray-500 uppercase border-b border-gray-200">
                        <tr>
                            <th className="px-6 py-4">Student Info</th>
                            <th className="px-6 py-4">Batch Details</th>
                            <th className="px-6 py-4 text-right">Total Fee</th>
                            <th className="px-6 py-4 text-right">Paid</th>
                            <th className="px-6 py-4 text-right">Balance</th>
                            <th className="px-6 py-4 text-center">Status</th>
                            <th className="px-6 py-4 text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {isLoading ? (
                            <tr>
                                <td colSpan="7" className="p-8 text-center text-gray-500">Loading students...</td>
                            </tr>
                        ) : filteredStudents.length > 0 ? (
                            filteredStudents.map((student) => {
                                const balance = (student.total || 0) - (student.paid || 0);
                                return (
                                    <tr key={student.id} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-gray-900">{student.fullName || student.name}</div>
                                            <div className="text-xs text-gray-400 font-mono">{student.studentId || student.id}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm text-gray-600 font-semibold">{student.branch} - {student.section}</div>
                                            <div className="text-xs text-gray-400">{student.year} Year</div>
                                        </td>
                                        <td className="px-6 py-4 text-right font-medium text-gray-600">
                                            ₹{(student.total || 0).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 text-right font-bold text-green-600">
                                            ₹{(student.paid || 0).toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 text-right font-bold text-red-500">
                                            ₹{balance.toLocaleString()}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusColor(student.status)}`}>
                                                {student.status === 'Paid' && <CheckCircle size={12} className="mr-1.5" />}
                                                {student.status === 'Pending' && <AlertCircle size={12} className="mr-1.5" />}
                                                {student.status === 'Partial' && <AlertCircle size={12} className="mr-1.5" />}
                                                {student.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <button className="text-xs font-bold text-gray-500 hover:text-green-600 hover:bg-green-50 px-3 py-1.5 rounded-lg transition-all">
                                                View History
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan="7" className="p-8 text-center text-gray-400">No students found.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

// --- SUB-COMPONENT: Add Payment Section ---
const AddPaymentSection = () => {
    const [rollNumber, setRollNumber] = useState('');
    const [fetchedStudent, setFetchedStudent] = useState(null);
    const [loading, setLoading] = useState(false);
    const [amount, setAmount] = useState('');
    const [remarks, setRemarks] = useState('');

    const handleSearch = async () => {
        if (!rollNumber.trim()) return alert("Please enter a Roll Number");
        setLoading(true);
        setFetchedStudent(null);
        try {
            // 1. Fetch Student
            const q = query(collection(db, "users"), where("rollNumber", "==", rollNumber.trim()));
            const qSnap = await getDocs(q);
            
            if (!qSnap.empty) {
                const docData = qSnap.docs[0].data();
                
                // 2. Dynamic Total Lookup
                let dynamicTotal = docData.totalFee || 70000;
                try {
                    const fType = docData.feeType || 'Normal';
                    const key = getFeeStructureId(docData.course, docData.branch, fType);
                    const fsRef = doc(db, 'fee_structures', key);
                    const fsSnap = await getDoc(fsRef);
                    if (fsSnap.exists()) {
                        dynamicTotal = fsSnap.data().totalFee;
                    }
                } catch(e) { console.error("Error fetching dynamic fee:", e); }

                setFetchedStudent({ 
                    id: qSnap.docs[0].id, 
                    ...docData,
                    totalFee: dynamicTotal // Override with current Structure Total
                });
            } else {
                alert("Student not found!");
            }
        } catch (error) {
            console.error("Search failed:", error);
            alert("Error searching student.");
        } finally {
            setLoading(false);
        }
    };

    const handlePayment = async () => {
        if (!amount || Number(amount) <= 0) return alert("Enter valid amount");
        if (!fetchedStudent) return;
        
        if (!window.confirm(`Confirm payment of ₹${amount} for ${fetchedStudent.firstName}?`)) return;

        setLoading(true);
        try {
            const currentPaid = Number(fetchedStudent.paidFee || 0);
            const totalFee = Number(fetchedStudent.totalFee || 70000); 
            const newPaid = currentPaid + Number(amount);
            
            // Calculate Status
            const newStatus = newPaid >= totalFee ? 'Paid' : 'Partial';

            // 1. Update User Doc
            const userRef = doc(db, 'users', fetchedStudent.id);
            await updateDoc(userRef, {
                paidFee: newPaid,
                feeStatus: newStatus,
                totalFee: totalFee // Update stored total as well to keep sync
            });

            // 2. Log Transaction
            await addDoc(collection(db, 'fee_transactions'), {
                studentId: fetchedStudent.id,
                rollNumber: fetchedStudent.rollNumber,
                studentName: `${fetchedStudent.firstName} ${fetchedStudent.lastName}`,
                amount: Number(amount),
                remarks: remarks,
                date: new Date().toISOString(),
                adminTimestamp: Date.now()
            });

            alert("Payment Recorded Successfully!");
            // Refresh logic - Re-search roughly to show updated
            handleSearch(); 
            setAmount('');
            setRemarks('');

        } catch (error) {
            console.error("Payment Error:", error);
            alert("Failed to save payment.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Left: Search & Input */}
            <div className="space-y-6">
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                        <Search size={20} className="text-indigo-600" /> Find Student
                    </h3>
                    <div className="flex gap-3">
                        <input 
                            type="text" 
                            value={rollNumber}
                            onChange={(e) => setRollNumber(e.target.value)}
                            placeholder="Enter Roll Number (e.g. 21A11A0501)"
                            className="flex-1 p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-900 outline-none focus:ring-2 focus:ring-indigo-100 uppercase"
                        />
                        <button 
                            onClick={handleSearch}
                            disabled={loading}
                            className="px-6 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 shadow-lg shadow-indigo-200 disabled:opacity-70"
                        >
                            {loading ? '...' : 'Search'}
                        </button>
                    </div>
                </div>

                {/* Fees Option (Payment Input) - Only visible if student found */}
                {fetchedStudent && (
                    <Motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm"
                    >
                         <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                            <Wallet size={20} className="text-green-600" /> Fees Option
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Payment Amount (₹)</label>
                                <input 
                                    type="number" 
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    placeholder="Enter Amount"
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-bold text-gray-900 outline-none focus:ring-2 focus:ring-green-100 text-lg"
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-gray-400 uppercase mb-1 block">Remarks / Receipt No.</label>
                                <input 
                                    type="text" 
                                    value={remarks}
                                    onChange={(e) => setRemarks(e.target.value)}
                                    placeholder="Optional details..."
                                    className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl font-medium text-gray-700 outline-none"
                                />
                            </div>
                            <button 
                                onClick={handlePayment}
                                disabled={loading}
                                className="w-full py-4 bg-green-600 text-white rounded-xl font-bold text-lg hover:bg-green-700 shadow-xl shadow-green-100 mt-2 transition-transform hover:scale-[1.02]"
                            >
                                {loading ? 'Processing...' : 'Paid & Save'}
                            </button>
                        </div>
                    </Motion.div>
                )}
            </div>

            {/* Right: Student Details Card */}
            <div>
                {fetchedStudent ? (
                     <Motion.div 
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="bg-white rounded-3xl border border-gray-200 shadow-xl overflow-hidden"
                    >
                        <div className="bg-gradient-to-r from-indigo-600 to-purple-700 p-8 text-white">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-sm">
                                    <UserCircle size={32} />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-black">{fetchedStudent.firstName} {fetchedStudent.lastName}</h2>
                                    <p className="opacity-80 font-mono tracking-widest">{fetchedStudent.rollNumber}</p>
                                </div>
                            </div>
                            <div className="flex gap-4 mt-6">
                                <div className="bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm">
                                    <div className="text-[10px] uppercase font-bold opacity-70">Course</div>
                                    <div className="font-bold">{fetchedStudent.course}</div>
                                </div>
                                <div className="bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm">
                                    <div className="text-[10px] uppercase font-bold opacity-70">Branch</div>
                                    <div className="font-bold">{fetchedStudent.branch}</div>
                                </div>
                                <div className="bg-white/10 px-4 py-2 rounded-lg backdrop-blur-sm">
                                    <div className="text-[10px] uppercase font-bold opacity-70">Section</div>
                                    <div className="font-bold">{fetchedStudent.section}</div>
                                </div>
                            </div>
                        </div>
                        
                        <div className="p-8">
                             <div className="mb-6">
                                <h4 className="text-sm font-bold text-gray-400 uppercase mb-3">Fee Status Overview</h4>
                                <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100 grid grid-cols-2 gap-4">
                                    <div>
                                        <div className="text-xl font-black text-gray-900">₹{(fetchedStudent.totalFee || 70000).toLocaleString()}</div>
                                        <div className="text-xs font-bold text-gray-400">Total Fee</div>
                                    </div>
                                    <div className="text-right">
                                        <div className={`text-xl font-black ${(fetchedStudent.paidFee || 0) > 0 ? 'text-green-600' : 'text-gray-400'}`}>
                                            ₹{(fetchedStudent.paidFee || 0).toLocaleString()}
                                        </div>
                                        <div className="text-xs font-bold text-gray-400">Currently Paid</div>
                                    </div>
                                </div>
                             </div>

                             <div className="flex justify-between items-center p-4 rounded-xl border-l-4 border-red-500 bg-red-50">
                                 <div>
                                     <div className="text-sm font-bold text-gray-900">Pending Dues</div>
                                     <div className="text-xs text-red-400 font-bold">Needs Clearance</div>
                                 </div>
                                 <div className="text-2xl font-black text-red-600">
                                     ₹{Math.max(0, (fetchedStudent.totalFee || 70000) - (fetchedStudent.paidFee || 0)).toLocaleString()}
                                 </div>
                             </div>
                        </div>
                    </Motion.div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center p-10 text-gray-300 border-2 border-dashed border-gray-200 rounded-3xl bg-gray-50">
                        <Search size={48} className="mb-4 opacity-50" />
                        <p className="font-bold">Search for a student to view details</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default FeeManagement;
