import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { 
    LayoutDashboard, Users, UserPlus, BookOpen, GraduationCap, 
    CreditCard, Settings, LogOut, ChevronRight, Menu, Bell, Search,
    FileText, CheckSquare, Upload, User, BarChart, Calendar, ClipboardCheck
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const Sidebar = ({ role, isOpen, setIsOpen, isCollapsed }) => {
    const navigate = useNavigate();
    const { logout } = useAuth();

    const getLinks = () => {
        if (role === 'admin') {
            return [
                { name: 'Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
                { name: 'Staff Creation', path: '/admin/staff-creation', icon: UserPlus },
                { name: 'Staff Management', path: '/admin/staff-management', icon: Users },
                { name: 'Student Management', path: '/admin/student-management', icon: GraduationCap },
                { name: 'Student Creation', path: '/admin/student-creation', icon: UserPlus },
                { name: 'Course Setup', path: '/admin/course-setup', icon: BookOpen },
                { name: 'Fee Management', path: '/admin/fee-management', icon: CreditCard },
                { name: 'Examination Management', path: '/admin/examination-timetable', icon: Calendar },
                { name: 'Academic Control', path: '/admin/academic-control', icon: Settings },
            ];
        }
        if (role === 'staff') {
            return [
                { name: 'Dashboard', path: '/staff/dashboard', icon: LayoutDashboard },
                { name: 'Attendance', path: '/staff/attendance', icon: CheckSquare },
                { name: 'Marks Entry', path: '/staff/marks-entry', icon: FileText },
                { name: 'Exam Duties', path: '/staff/exams', icon: ClipboardCheck },
                { name: 'Study Material', path: '/staff/study-material', icon: Upload },
            ];
        }
        if (role === 'student') {
            return [
                { name: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
                { name: 'Attendance View', path: '/student/attendance-view', icon: CheckSquare },
                { name: 'Academics', path: '/student/academics', icon: BarChart },
                { name: 'Exam Schedule', path: '/student/exams', icon: Calendar },
                { name: 'Fees', path: '/student/fees', icon: CreditCard },
                { name: 'Study Materials', path: '/student/materials', icon: BookOpen },
                { name: 'Smart Search', path: '/student/smart-search', icon: Search },
                { name: 'Profile', path: '/student/profile', icon: User },
            ];
        }
        return [];
    };

    const links = getLinks();

    return (
        <>
            {/* Mobile Overlay */}
            <AnimatePresence>
                {isOpen && (
                    <Motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setIsOpen(false)}
                        className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
                    />
                )}
            </AnimatePresence>

            {/* Sidebar Container */}
            <Motion.aside 
                layout
                className={`fixed top-0 left-0 h-full bg-white border-r border-gray-100 z-50 flex flex-col transition-all duration-300 shadow-xl
                    ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
                    ${isCollapsed ? 'lg:w-20' : 'lg:w-64'}
                     w-64
                `}
            >
                {/* Logo Area */}
                <NavLink to="/" className={`h-20 flex items-center px-8 ${isCollapsed ? 'lg:justify-center lg:px-0' : ''} border-b border-gray-50 transition-all duration-300 hover:bg-gray-50 cursor-pointer`}>
                     <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl flex-shrink-0">E</div>
                     <Motion.span 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className={`text-xl font-extrabold text-gray-900 tracking-tight ml-3 ${isCollapsed ? 'lg:hidden' : ''}`}
                     >
                         EduTrack
                     </Motion.span>
                </NavLink>

                {/* Navigation */}
                <div className="flex-1 overflow-y-auto py-6 px-3 space-y-1 custom-scrollbar">
                    {links.map((link) => (
                        <NavLink
                            key={link.path}
                            to={link.path}
                            onClick={() => setIsOpen(false)}
                            className={({ isActive }) => `
                                relative flex items-center rounded-xl font-medium transition-all duration-200 group px-4 py-3.5
                                ${isCollapsed ? 'lg:justify-center lg:p-3' : ''}
                                ${isActive 
                                    ? 'bg-blue-50 text-blue-700 shadow-sm' 
                                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                                }
                            `}
                            title={isCollapsed ? link.name : ''}
                        >
                            {({ isActive }) => (
                                <>
                                    <link.icon className={`w-5 h-5 transition-colors flex-shrink-0 mr-3 ${isCollapsed ? 'lg:mr-0' : ''} ${isActive ? 'text-blue-600' : 'text-gray-400 group-hover:text-gray-600'}`} />
                                    <span className={`truncate ${isCollapsed ? 'lg:hidden' : ''}`}>{link.name}</span>
                                    
                                    {isActive && (
                                        <Motion.div 
                                            layoutId="activeIndicator"
                                            className={`absolute right-3 w-1.5 h-1.5 bg-blue-600 rounded-full ${isCollapsed ? 'lg:hidden' : ''}`}
                                        />
                                    )}
                                </>
                            )}
                        </NavLink>
                    ))}
                </div>

                {/* Footer / Logout */}
                <div className="p-4 border-t border-gray-50">
                    <button 
                         onClick={async () => {
                             try {
                                 await logout();
                                 navigate('/login');
                             } catch (error) {
                                 console.error("Logout failed:", error);
                             }
                         }}
                         className={`flex items-center w-full rounded-xl transition-colors text-red-600 bg-red-50 hover:bg-red-100 px-4 py-3 text-sm font-medium ${isCollapsed ? 'lg:justify-center lg:p-3' : ''}`}
                         title="Logout"
                    >
                        <LogOut className={`w-5 h-5 flex-shrink-0 mr-3 ${isCollapsed ? 'lg:mr-0' : ''}`} />
                        <span className={`${isCollapsed ? 'lg:hidden' : ''}`}>Logout</span>
                    </button>
                </div>
            </Motion.aside>
        </>
    );
};

const DashboardLayout = ({ children, role }) => {
    // Mobile strict toggle
    const [isMobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    
    // Desktop strict toggle (Collapsed vs Expanded)
    // Default to true (Collapsed) as per user request ("left sidebar is only showing icons")
    const [isDesktopCollapsed, setDesktopCollapsed] = useState(true);

    return (
        <div className="min-h-screen bg-gray-50/50">
            <Sidebar 
                role={role} 
                isOpen={isMobileSidebarOpen} 
                setIsOpen={setMobileSidebarOpen} 
                isCollapsed={isDesktopCollapsed}
            />
            
            {/* Main Content Wrapper - Adjust padding based on sidebar state */}
            <div className={`transition-all duration-300 min-h-screen flex flex-col ${isDesktopCollapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
                {/* Dashboard Header */}
                <header className="h-20 bg-white/80 backdrop-blur-xl border-b border-gray-100 sticky top-0 z-30 px-4 sm:px-8 flex items-center justify-between">
                    <div className="flex items-center">
                        {/* Mobile Toggle */}
                        <button 
                            onClick={() => setMobileSidebarOpen(true)}
                            className="mr-4 p-2 -ml-2 text-gray-500 hover:bg-gray-100 rounded-lg lg:hidden"
                        >
                            <Menu size={24} />
                        </button>
                        
                        {/* Desktop Toggle (Hamburger Menu) */}
                        {/* User said: "top navbar have left cormer hamburger menu" - specifically for toggling sidebar */}
                        <button 
                            onClick={() => setDesktopCollapsed(!isDesktopCollapsed)}
                            className="hidden lg:block mr-4 p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                            <Menu size={24} />
                        </button>

                        <div className="flex items-center gap-2">
                             {/* Logo in header (only shown on mobile or if needed, but sidebar has logo too.
                                 User said: "top navbar have left cormer hamburger menu , edutrack logo (edutrack)"
                             */}
                             <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl lg:hidden">E</div>
                             <span className="text-xl font-extrabold text-gray-900 tracking-tight lg:hidden">EduTrack</span>
                            
                             {/* On Desktop, show Page Title instead of Logo if Logo is in Sidebar */}
                             <h2 className="text-xl font-bold text-gray-800 hidden lg:block ml-2">
                                {role === 'admin' ? 'Administration' : role === 'staff' ? 'Staff Portal' : 'Student Portal'}
                             </h2>
                        </div>
                    </div>

                    <div className="flex items-center space-x-4">
                        <button className="p-2 text-gray-400 hover:text-gray-600 transition-colors relative">
                            <Bell size={20} />
                            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
                        </button>
                        <div className="h-8 w-8 rounded-full bg-gradient-to-r from-blue-500 to-indigo-500 flex items-center justify-center text-white font-bold text-sm shadow-md ring-2 ring-white">
                            {role.charAt(0).toUpperCase()}
                        </div>
                    </div>
                </header>

                {/* Main Content */}
                <main className="flex-1 p-4 sm:p-8 overflow-x-hidden">
                    {children}
                </main>
            </div>
        </div>
    );
};

export default DashboardLayout;
