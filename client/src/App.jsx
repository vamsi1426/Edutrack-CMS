import React from 'react';
import { Routes, Route, Outlet } from 'react-router-dom';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import AdminRegister from './pages/AdminRegister';
import AdminDashboard from './pages/admin/AdminDashboard';
import StaffCreation from './pages/admin/StaffCreation';
import StaffManagement from './pages/admin/StaffManagement';
import StudentManagement from './pages/admin/StudentManagement';
import CourseSetup from './pages/admin/CourseSetup';
import FeeManagement from './pages/admin/FeeManagement';
import AcademicControl from './pages/admin/AcademicControl';
import ExaminationTimetable from './pages/admin/ExaminationTimetable';
import StaffDashboard from './pages/staff/StaffDashboard';
import StudentCreation from './pages/admin/StudentCreation';
import StudentDashboard from './pages/student/StudentDashboard';

import StaffAttendance from './pages/staff/StaffAttendance';
import StaffMarksEntry from './pages/staff/StaffMarksEntry';
import StaffStudyMaterial from './pages/staff/StaffStudyMaterial';
import StaffExamSchedule from './pages/staff/StaffExamSchedule';

import StudentAttendanceView from './pages/student/StudentAttendanceView';
import StudentAcademics from './pages/student/StudentAcademics';
import StudentFees from './pages/student/StudentFees';
import StudentMaterials from './pages/student/StudentMaterials';
import StudentExamSchedule from './pages/student/StudentExamSchedule';
import StudentSmartSearch from './pages/student/StudentSmartSearch';
import StudentProfile from './pages/student/StudentProfile';

import { AuthProvider } from './contexts/AuthContext';

function App() {
  return (
    <AuthProvider>
        <Routes>
        {/* Public Routes with Main Navbar & Footer */}
        <Route element={<Layout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/admin/register" element={<AdminRegister />} />
        </Route>
        
        {/* Dashboard Routes WITHOUT Main Navbar (They use DashboardLayout internally) */}
        <Route path="/admin">
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="staff-creation" element={<StaffCreation />} />
            <Route path="staff-management" element={<StaffManagement />} />
            <Route path="student-management" element={<StudentManagement />} /> 
            <Route path="course-setup" element={<CourseSetup />} />
            <Route path="fee-management" element={<FeeManagement />} />
            <Route path="academic-control" element={<AcademicControl />} />
            <Route path="examination-timetable" element={<ExaminationTimetable />} /> 
            <Route path="student-creation" element={<StudentCreation />} /> 
            <Route path="*" element={<AdminDashboard />} />
        </Route>

        <Route path="/staff">
            <Route path="dashboard" element={<StaffDashboard />} />
            <Route path="attendance" element={<StaffAttendance />} />
            <Route path="marks-entry" element={<StaffMarksEntry />} />
            <Route path="study-material" element={<StaffStudyMaterial />} />
 
            <Route path="exams" element={<StaffExamSchedule />} />
            <Route path="*" element={<StaffDashboard />} />
        </Route>

        <Route path="/student">
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="attendance-view" element={<StudentAttendanceView />} />
            <Route path="academics" element={<StudentAcademics />} />
            <Route path="fees" element={<StudentFees />} />
            <Route path="materials" element={<StudentMaterials />} />
            <Route path="exams" element={<StudentExamSchedule />} />
            <Route path="smart-search" element={<StudentSmartSearch />} />
            <Route path="profile" element={<StudentProfile />} />
            <Route path="*" element={<StudentDashboard />} />
        </Route>
        </Routes>
    </AuthProvider>
  );
}

export default App;
