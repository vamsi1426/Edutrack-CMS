import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import { Lock, Mail, User, Shield, GraduationCap, ArrowRight, Fingerprint } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { doc, getDoc, query, collection, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';

const Login = () => {
    const [role, setRole] = useState('student'); // 'admin', 'staff', 'student'
    const [formData, setFormData] = useState({ id: '', password: '' });
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();
    const { login } = useAuth();
    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);
        console.log(`Attempting login for role: ${role} with ID: ${formData.id}`);
        
        try {
            let emailToLogin = formData.id.trim();
            const searchId = formData.id.trim().toUpperCase();

            // Resolve Email for Staff and Student
            if (role === 'staff' || role === 'student') {
                const searchField = role === 'staff' ? 'staffId' : 'rollNumber'; // Assuming 'rollNumber' is stored for students
                const q = query(collection(db, "users"), where(searchField, "==", searchId));
                const querySnapshot = await getDocs(q);

                if (querySnapshot.empty) {
                    throw new Error("ID not found. Please contact administration.");
                }
                
                // Get the first matching user's email
                const userDoc = querySnapshot.docs[0].data();
                emailToLogin = userDoc.email;
                console.log(`Resolved ${role} ID to email: ${emailToLogin}`);
            }

            // Firebase Login
            const userCredential = await login(emailToLogin, formData.password);
            const user = userCredential.user;
            console.log("Firebase Auth Successful. User UID:", user.uid);

            // Fetch Role to Redirect Correctly
            const docRef = doc(db, "users", user.uid);
            const userDoc = await getDoc(docRef);
            
            if (userDoc.exists()) {
                const userData = userDoc.data();
                const userRole = userData.role;

                // Validate Role Match
                if (userRole !== role) {
                     setError(`This account is not authorized as a ${role}.`);
                     setIsLoading(false);
                     return;
                }

                if (userRole === 'admin') navigate('/admin/dashboard');
                else if (userRole === 'staff') navigate('/staff/dashboard');
                else if (userRole === 'student') navigate('/student/dashboard');
                else setError('User has no assigned role.');
            } else {
                 throw new Error("User record not found in database.");
            }

        } catch (err) {
            console.error("Login Error:", err);
            if (err.message.includes("ID not found")) {
                setError(err.message);
            } else if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
                setError('Invalid Credentials. Please check ID and password.');
            } else {
                setError('Login failed: ' + err.message);
            }
        } finally {
            setIsLoading(false);
        }
    };

    const getPlaceholder = () => {
        if (role === 'admin') return { label: 'Official Email', icon: <Mail size={18} />, type: 'email', placeholder: 'admin@university.edu' };
        if (role === 'staff') return { label: 'Staff ID', icon: <User size={18} />, type: 'text', placeholder: 'STF-2024-001' };
        return { label: 'Roll Number', icon: <Fingerprint size={18} />, type: 'text', placeholder: 'e.g. 24A91A0501' };
    };

    const inputConfig = getPlaceholder();

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
             {/* Dynamic Background */}
             <div className={`absolute top-0 left-0 w-full h-full bg-gradient-to-br z-0 transition-all duration-700
                ${role === 'admin' ? 'from-slate-50 to-blue-50' : 
                  role === 'staff' ? 'from-slate-50 to-purple-50' : 
                  'from-slate-50 to-emerald-50'}`}
             ></div>
             
             {/* Decorative Blobs */}
             <div className="absolute top-0 left-1/4 w-96 h-96 bg-white/40 rounded-full blur-3xl"></div>
             <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-white/40 rounded-full blur-3xl"></div>

             <Motion.div 
               initial={{ opacity: 0, y: 30 }}
               animate={{ opacity: 1, y: 0 }}
               className="max-w-md w-full relative z-10 bg-white/80 backdrop-blur-xl p-8 rounded-2xl shadow-xl border border-white/60"
             >
                <div className="text-center mb-8">
                    <h2 className="text-3xl font-extrabold text-gray-900 mb-2">Welcome Back</h2>
                    <p className="text-sm text-gray-500">Sign in to access your dashboard</p>
                </div>
                
                {/* Role Toggles */}
                <div className="flex bg-gray-100/80 p-1.5 rounded-xl mb-8 relative">
                    {['admin', 'staff', 'student'].map((r) => (
                        <button
                            key={r}
                            onClick={() => { setRole(r); setFormData({ id: '', password: '' }); setError(''); }}
                            className={`flex-1 flex items-center justify-center py-2.5 rounded-lg text-sm font-semibold capitalize transition-all duration-300 relative z-10 ${
                                role === r ? 'text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                            }`}
                        >
                            {r === 'admin' && <Shield className="w-4 h-4 mr-2" />}
                            {r === 'staff' && <User className="w-4 h-4 mr-2" />}
                            {r === 'student' && <GraduationCap className="w-4 h-4 mr-2" />}
                            {r}
                        </button>
                    ))}
                    {/* Sliding pill background */}
                    <Motion.div 
                        className="absolute top-1.5 bottom-1.5 bg-white rounded-lg shadow-sm"
                        layoutId="activeTab"
                        initial={false}
                        animate={{ 
                            left: role === 'admin' ? '6px' : role === 'staff' ? '33.33%' : '66.66%',
                            x: role === 'admin' ? 0 : role === 'staff' ? 4 : 8,
                            width: 'calc(33.33% - 8px)'
                        }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                </div>

                <form className="space-y-6" onSubmit={handleLogin}>
                    <AnimatePresence>
                        {error && (
                            <Motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                className="bg-red-50 text-red-600 p-3 rounded-lg text-sm font-medium border border-red-100 flex items-center gap-2 mb-4"
                            >
                                <Shield size={16} /> {error}
                            </Motion.div>
                        )}
                    </AnimatePresence>
                    
                    <AnimatePresence mode="wait">
                        <Motion.div
                            key={role}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.2 }}
                            className="space-y-5"
                        >
                            {/* Dynamic ID/Email Input */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1.5">{inputConfig.label}</label>
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-blue-500 transition-colors">
                                        {inputConfig.icon}
                                    </div>
                                    <input 
                                        type={inputConfig.type}
                                        required
                                        className="block w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all outline-none"
                                        placeholder={inputConfig.placeholder}
                                        value={formData.id}
                                        onChange={(e) => setFormData({...formData, id: e.target.value})}
                                    />
                                </div>
                            </div>

                            {/* Password Input */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1.5">Password</label>
                                <div className="relative group">
                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-blue-500 transition-colors">
                                        <Lock size={18} />
                                    </div>
                                    <input 
                                        type="password"
                                        required
                                        className="block w-full pl-11 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all outline-none"
                                        placeholder="••••••••"
                                        value={formData.password}
                                        onChange={(e) => setFormData({...formData, password: e.target.value})}
                                    />
                                </div>
                                <div className="flex justify-end mt-2">
                                    <a href="#" className="text-xs font-medium text-blue-600 hover:text-blue-500">
                                        Forgot password?
                                    </a>
                                </div>
                            </div>
                        </Motion.div>
                    </AnimatePresence>

                    <Motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={isLoading}
                        className={`w-full flex items-center justify-center py-3 px-4 border border-transparent rounded-xl shadow-lg text-sm font-bold text-white focus:outline-none focus:ring-2 focus:ring-offset-2 transition-all duration-300
                            ${role === 'admin' ? 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500' : 
                              role === 'staff' ? 'bg-purple-600 hover:bg-purple-700 focus:ring-purple-500' : 
                              'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500'}
                            ${isLoading ? 'opacity-70 cursor-wait' : ''}`}
                    >
                         {isLoading ? 'Signing In...' : (
                             <>
                                 Sign In
                                 <ArrowRight className="ml-2 w-4 h-4" />
                             </>
                         )}
                    </Motion.button>
                </form>
             </Motion.div>
        </div>
    );
};

export default Login;
