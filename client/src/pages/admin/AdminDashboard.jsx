import React, { useState, useEffect } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { motion as Motion } from 'framer-motion';
import { Users, BookOpen, GraduationCap, CreditCard } from 'lucide-react';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { 
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
    PieChart, Pie, Cell, Legend 
} from 'recharts';

const AdminDashboard = () => {
    const [stats, setStats] = useState({
        students: 0,
        staff: 0,
        courses: 0,
        fees: 0
    });
    const [chartData, setChartData] = useState({
        attendance: [],
        performance: []
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                // 1. Fetch Students (Count, Fees, & Chart Data)
                const studentQuery = query(collection(db, "users"), where("role", "==", "student"));
                const studentSnap = await getDocs(studentQuery);
                const studentCount = studentSnap.size;
                
                let totalFees = 0;
                const branchStats = {}; // For actual Attendance calculations
                const cgpaBuckets = { 
                    'Outstanding (>9)': 0, 
                    'Excellent (8-9)': 0, 
                    'Good (6-8)': 0, 
                    'Average (<6)': 0 
                };

                studentSnap.docs.forEach(doc => {
                    const data = doc.data();
                    
                    // Fee Calc
                    totalFees += Number(data.paidFee || 0);

                    // Branch Calc - safely normalize name (fixing weird spaces like "CSE- ML")
                    let rawBranch = data.branch || 'General';
                    const br = rawBranch.trim().replace(/\s*-\s*/g, '-'); 
                    
                    if (!branchStats[br]) {
                        branchStats[br] = { count: 0, totalAttd: 0 };
                    }
                    branchStats[br].count += 1;
                    branchStats[br].totalAttd += Number(data.attendancePercentage || 0);

                    // CGPA Calc (Real Data)
                    const gpa = parseFloat(data.currentCgpa || 0);
                    if (gpa >= 9.0) cgpaBuckets['Outstanding (>9)']++;
                    else if (gpa >= 8.0) cgpaBuckets['Excellent (8-9)']++;
                    else if (gpa >= 6.0) cgpaBuckets['Good (6-8)']++;
                    else cgpaBuckets['Average (<6)']++;
                });

                // 2. Fetch Staff Count
                const staffQuery = query(collection(db, "users"), where("role", "==", "staff"));
                const staffSnap = await getDocs(staffQuery);
                const staffCount = staffSnap.size;

                // 3. Fetch Courses Count
                const structureDoc = await getDoc(doc(db, "institution", "academic_structure"));
                let courseCount = 0;
                if (structureDoc.exists()) {
                    courseCount = (structureDoc.data().courses || []).length;
                }

                setStats({
                    students: studentCount,
                    staff: staffCount,
                    courses: courseCount,
                    fees: totalFees
                });

                // Process Charts
                // A. Attendance (Dynamically Calculated from Real Data)
                const attendanceChart = Object.keys(branchStats).map(branch => {
                    const stat = branchStats[branch];
                    const avgAttd = stat.count > 0 ? Math.round(stat.totalAttd / stat.count) : 0;
                    return {
                        name: branch,
                        avg: avgAttd, 
                        students: stat.count
                    };
                });

                // B. Performance (Real Data)
                const performanceChart = Object.keys(cgpaBuckets).map(key => ({
                    name: key,
                    value: cgpaBuckets[key]
                })).filter(item => item.value > 0); 
                // Fallback if no CGPA data
                if (performanceChart.length === 0) {
                     performanceChart.push({ name: 'No Data', value: 1 });
                }

                setChartData({
                    attendance: attendanceChart,
                    performance: performanceChart
                });

            } catch (error) {
                console.error("Error fetching dashboard stats:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, []);

    const container = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: {
                staggerChildren: 0.1
            }
        }
    };

    const item = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0 }
    };

    // Chart Colors
    const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e'];

    return (
        <DashboardLayout role="admin">
            <Motion.div 
                variants={container}
                initial="hidden"
                animate="show"
                className="space-y-6 pb-20"
            >
                <div>
                   <h1 className="text-2xl font-bold text-gray-900">Dashboard Overview</h1>
                   <p className="text-gray-500">Welcome back, Admin</p>
                </div>

                {/* KPI Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <KPICard 
                        variants={item} 
                        title="Total Students" 
                        value={loading ? "..." : stats.students} 
                        icon={<Users className="text-blue-600" />} 
                        color="bg-blue-50 border-blue-100" 
                    />
                    <KPICard 
                        variants={item} 
                        title="Total Staff" 
                        value={loading ? "..." : stats.staff} 
                        icon={<GraduationCap className="text-purple-600" />} 
                        color="bg-purple-50 border-purple-100" 
                    />
                    <KPICard 
                        variants={item} 
                        title="Total Courses" 
                        value={loading ? "..." : stats.courses} 
                        icon={<BookOpen className="text-indigo-600" />} 
                        color="bg-indigo-50 border-indigo-100" 
                    />
                    <KPICard 
                        variants={item} 
                        title="Fees Collected" 
                        value={loading ? "..." : `₹${stats.fees.toLocaleString()}`} 
                        icon={<CreditCard className="text-emerald-600" />} 
                        color="bg-emerald-50 border-emerald-100" 
                    />
                </div>

                {/* Charts Area */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Attendance Chart */}
                    <Motion.div variants={item} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-96 flex flex-col">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-gray-800">Avg. Attendance by Branch</h3>
                            <div className="text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded">Live Estimates</div>
                        </div>
                        <div className="flex-1 w-full min-h-0">
                            {loading ? (
                                <div className="h-full flex items-center justify-center text-gray-400">Loading...</div>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData.attendance} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                        <XAxis 
                                            dataKey="name" 
                                            axisLine={false} 
                                            tickLine={false} 
                                            tick={{ fill: '#9ca3af', fontSize: 12, fontWeight: 600 }} 
                                            dy={10}
                                        />
                                        <YAxis 
                                            axisLine={false} 
                                            tickLine={false} 
                                            tick={{ fill: '#9ca3af', fontSize: 12 }} 
                                        />
                                        <Tooltip 
                                            cursor={{ fill: '#f9fafb' }}
                                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                        />
                                        <Bar 
                                            dataKey="avg" 
                                            name="Attendance %" 
                                            fill="#4f46e5" 
                                            radius={[6, 6, 0, 0]} 
                                            barSize={40}
                                        />
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </Motion.div>

                    {/* Academic Performance Chart */}
                    <Motion.div variants={item} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 h-96 flex flex-col">
                        <div className="flex justify-between items-center mb-6">
                             <h3 className="text-lg font-bold text-gray-800">Grade Distribution</h3>
                             <div className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded">Current CGPA</div>
                        </div>
                        <div className="flex-1 w-full min-h-0 relative">
                             {loading ? (
                                <div className="h-full flex items-center justify-center text-gray-400">Loading...</div>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={chartData.performance}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={60}
                                            outerRadius={80}
                                            paddingAngle={5}
                                            dataKey="value"
                                        >
                                            {chartData.performance.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip 
                                            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                        />
                                        <Legend 
                                            verticalAlign="bottom" 
                                            height={36} 
                                            iconType="circle"
                                            formatter={(value) => <span className="text-xs font-bold text-gray-500 ml-1">{value}</span>}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </Motion.div>
                </div>
            </Motion.div>
        </DashboardLayout>
    );
};

const KPICard = ({ title, value, icon, color, variants }) => (
    <Motion.div 
        variants={variants}
        whileHover={{ y: -5 }}
        className={`p-6 rounded-2xl border ${color} shadow-sm bg-white hover:shadow-md transition-all duration-300 relative overflow-hidden`}
    >
        <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-white/0 to-gray-50/50 rounded-full -mr-8 -mt-8 pointer-events-none"></div>
        <div className="flex items-center justify-between mb-4 relative z-10">
            <h3 className="text-gray-600 text-sm font-medium">{title}</h3>
            <div className={`p-2.5 rounded-xl bg-gray-50/80`}>{icon || "Icon"}</div>
        </div>
        <p className="text-3xl font-extrabold text-gray-900 relative z-10">{value}</p>
    </Motion.div>
);

export default AdminDashboard;
