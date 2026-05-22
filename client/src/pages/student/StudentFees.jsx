import React, { useState, useEffect, useMemo } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase/config';
import { doc, getDoc } from 'firebase/firestore';
import { DollarSign, Clock, Download, CreditCard, FileText, AlertCircle, CheckCircle, Info } from 'lucide-react';

const StudentFees = () => {
    const { currentUser } = useAuth();
    const [loading, setLoading] = useState(true);
    const [profile, setProfile] = useState(null);
    const [feeStructure, setFeeStructure] = useState(null);

    // Fetch Data
    useEffect(() => {
        const fetchData = async () => {
            if (!currentUser) return;
            try {
                // 1. Fetch Student Profile
                const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
                if (userDoc.exists()) {
                    const userData = userDoc.data();
                    setProfile(userData);

                    // 2. Fetch Fee Structure Configuration
                    if (userData.course && userData.branch) {
                        const feeType = userData.feeType || 'Normal';
                        // Construct ID: e.g. B.Tech_CSE_Normal
                        const fKey = `${userData.course}_${userData.branch}_${feeType.replace(/\s+/g, '')}`;
                        
                        const feeDoc = await getDoc(doc(db, 'fee_structures', fKey));
                        if (feeDoc.exists()) {
                            setFeeStructure(feeDoc.data());
                        }
                    }
                }
            } catch (err) {
                console.error("Error fetching fee details:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [currentUser]);

    // --- Derived Calculations ---
    const feeData = useMemo(() => {
        if (!profile) return null;

        // Financials from Profile (Real Real-time status)
        const totalYearlyFee = feeStructure?.totalFee || profile.totalFee || 0;
        const paid = profile.paidFee || 0;
        const pending = Math.max(0, totalYearlyFee - paid);
        
        // Structure for Display
        const breakdown = feeStructure?.feeHeads || [
            { id: 'def', name: 'Tuition & Base Fees', amount: totalYearlyFee }
        ];

        // Mock History for now (until we have a Transactions collection)
        // If they paid something, show it as a transaction
        const history = [];
        if (paid > 0) {
            history.push({
                id: 'PAY_' + Math.floor(Math.random()*10000),
                date: new Date(profile.createdAt || Date.now()).toLocaleDateString(),
                amount: paid,
                semester: profile.currentSemester ? `Sem ${profile.currentSemester}` : 'Admission Fee',
                status: 'Success'
            });
        }

        const totalCourseFee = totalYearlyFee * 4; // Assumption: 4 years course
        const completion = totalCourseFee > 0 ? Math.round((paid / totalCourseFee) * 100) : 0;

        return {
            totalYearly: totalYearlyFee,
            totalCourse: totalCourseFee,
            paid: paid,
            pending: pending,
            breakdown: breakdown,
            history: history,
            completion: completion,
            feeMode: feeStructure?.feeMode || 'Yearly'
        };

    }, [profile, feeStructure]);


    if (loading) {
        return (
            <DashboardLayout role="student">
                <div className="flex h-[50vh] items-center justify-center">
                    <div className="text-indigo-600 font-bold animate-pulse">Loading Financials...</div>
                </div>
            </DashboardLayout>
        );
    }

    if (!feeData) {
        return (
            <DashboardLayout role="student">
                 <div className="p-8 text-center text-gray-500">Student profile not found.</div>
            </DashboardLayout>
        );
    }

    return (
        <DashboardLayout role="student">
            <div className="max-w-6xl mx-auto space-y-8 pb-20">
                {/* Header */}
                 <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Fee & Financials</h1>
                        <p className="text-gray-500 mt-1">
                            {profile.course} • {profile.branch} • {profile.feeType || 'Normal'} Seat
                        </p>
                    </div>
                </div>

                {/* 1. Main Financial Overview Card */}
                <div className="bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 rounded-3xl p-8 text-white shadow-xl relative overflow-hidden">
                    {/* Background Pattern */}
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl -mr-16 -mt-16"></div>
                    
                    <div className="flex flex-col lg:flex-row justify-between items-center gap-10 relative z-10">
                        {/* Left: Due Amount */}
                        <div className="flex-1 w-full lg:w-auto text-center lg:text-left">
                            <div className="flex items-center justify-center lg:justify-start gap-2 text-gray-400 mb-2">
                                <AlertCircle size={18} className="text-orange-400" />
                                <span className="font-medium text-sm uppercase tracking-wider">Outstanding Due (Current Year)</span>
                            </div>
                            <h2 className="text-5xl md:text-6xl font-black text-white mb-6">
                                ₹ {feeData.pending.toLocaleString()}
                            </h2>
                            <div className="flex flex-wrap gap-4 justify-center lg:justify-start">
                                <div className={`px-4 py-3 rounded-xl font-bold text-sm border flex items-center gap-2 backdrop-blur-sm ${
                                    feeData.pending > 0 
                                    ? 'bg-orange-500/10 border-orange-500/30 text-orange-200' 
                                    : 'bg-green-500/10 border-green-500/30 text-green-200'
                                }`}>
                                    {feeData.pending > 0 ? (
                                        <><AlertCircle size={18} /> Payment Pending</>
                                    ) : (
                                        <><CheckCircle size={18} /> Fully Paid</>
                                    )}
                                </div>
                                <div className="px-4 py-3 rounded-xl font-medium text-sm text-gray-400 bg-white/5 border border-white/10 flex items-center gap-2 backdrop-blur-sm">
                                    <Info size={18} /> Contact Office for Support
                                </div>
                            </div>
                        </div>

                        {/* Right: Progress Ring & Stats */}
                        <div className="flex-1 w-full lg:w-auto bg-white/10 p-6 rounded-2xl border border-white/10 backdrop-blur-md">
                            <div className="flex justify-between items-end mb-4 border-b border-white/10 pb-4">
                                <div>
                                    <div className="text-xs text-gray-400 font-bold uppercase mb-1">Total Yearly Fee</div>
                                    <div className="text-xl font-bold">₹ {feeData.totalYearly.toLocaleString()}</div>
                                </div>
                                <div className="text-right">
                                     <div className="text-xs text-gray-400 font-bold uppercase mb-1">Total Paid</div>
                                     <div className="text-2xl font-bold text-green-400">₹ {feeData.paid.toLocaleString()}</div>
                                </div>
                            </div>
                            
                            <div className="relative pt-2">
                                <div className="flex justify-between text-xs font-bold text-gray-400 mb-2">
                                    <span>Course Completion (Financial)</span>
                                    <span>{feeData.completion}%</span>
                                </div>
                                <div className="w-full h-3 bg-gray-700 rounded-full overflow-hidden">
                                    <div 
                                        style={{ width: `${feeData.completion}%`, transition: 'width 1s ease 0.2s' }}
                                        className="h-full bg-gradient-to-r from-green-400 to-emerald-500 rounded-full"
                                    ></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    
                    {/* 2. Fee Structure Breakdown (Dynamic from Admin) */}
                    <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden h-fit">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                            <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                <FileText className="text-indigo-600" size={20} /> Fee Breakdown
                            </h3>
                            <span className="text-xs font-bold bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full">
                                {feeData.feeMode}
                            </span>
                        </div>
                        <div className="p-0">
                            <table className="w-full text-left">
                                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase border-b border-gray-100">
                                    <tr>
                                        <th className="px-6 py-4">Fee Component</th>
                                        <th className="px-6 py-4 text-right">Amount (₹)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {feeData.breakdown.map((head, idx) => (
                                        <tr key={head.id || idx} className="hover:bg-gray-50/50">
                                            <td className="px-6 py-4 font-medium text-gray-700">{head.name}</td>
                                            <td className="px-6 py-4 text-right font-bold text-gray-900">₹ {Number(head.amount).toLocaleString()}</td>
                                        </tr>
                                    ))}
                                    <tr className="bg-gray-50/80">
                                        <td className="px-6 py-4 font-bold text-gray-900 uppercase">Total Payable</td>
                                        <td className="px-6 py-4 text-right font-black text-indigo-600 text-lg">
                                            ₹ {feeData.totalYearly.toLocaleString()}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* 3. Recent Payment History */}
                    <div className="lg:col-span-1 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden h-fit">
                        <div className="p-6 border-b border-gray-100">
                            <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                <HistoryIcon /> Payment History
                            </h3>
                        </div>
                        <div className="divide-y divide-gray-50">
                            {feeData.history.length > 0 ? feeData.history.map((txn) => (
                                <div key={txn.id} className="p-5 hover:bg-gray-50 transition-colors group">
                                    <div className="flex justify-between items-start mb-2">
                                        <div>
                                            <div className="font-bold text-gray-900 text-sm">{txn.semester}</div>
                                            <div className="text-xs text-gray-400 font-mono mt-0.5">{txn.id}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="font-bold text-gray-900">₹ {txn.amount.toLocaleString()}</div>
                                            <div className="text-[10px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded mt-1 inline-block">PAID</div>
                                        </div>
                                    </div>
                                    <div className="flex justify-between items-center mt-3">
                                        <div className="flex items-center gap-1 text-xs text-gray-400">
                                            <Clock size={12} /> {txn.date}
                                        </div>
                                        <button className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100">
                                            <Download size={16} />
                                        </button>
                                    </div>
                                </div>
                            )) : (
                                <div className="p-8 text-center text-gray-400 text-sm italic">
                                    No payments recorded yet.
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

const HistoryIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-indigo-600"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 12"/><path d="M3 3v9h9"/><path d="M12 7v5l4 2"/></svg>
);

export default StudentFees;
