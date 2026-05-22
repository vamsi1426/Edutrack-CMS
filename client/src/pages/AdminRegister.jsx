import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from '../firebase/config';
import { motion as Motion } from 'framer-motion';
import { User, Mail, Lock, Building, ArrowRight } from 'lucide-react';

const AdminRegister = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        fullName: '',
        department: '',
        email: '',
        password: '',
    });
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        setError(''); // Clear error on input
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        setError('');
        console.log("Starting registration process...");

        if (formData.password.length < 6) {
            setError('Password must be at least 6 characters long.');
            setIsLoading(false);
            return;
        }

        try {
            console.log("Creating user in Auth...");
            const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
            const user = userCredential.user;
            console.log("User created:", user.uid);

            // Save Admin Profile
            console.log("Saving profile to Firestore...");
            await setDoc(doc(db, "users", user.uid), {
                uid: user.uid,
                fullName: formData.fullName,
                department: formData.department,
                email: formData.email,
                role: 'admin',
                createdAt: new Date().toISOString()
            });
            console.log("Profile saved successfully.");

            // Navigate to Dashboard
            navigate('/admin/dashboard');

        } catch (err) {
            console.error("Registration Error:", err);
            if (err.code === 'auth/email-already-in-use') {
                setError('This email is already registered.');
            } else {
                setError('Failed to create account: ' + err.message);
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center relative overflow-hidden">
             {/* Background shapes */}
             <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 rounded-full bg-blue-100/50 blur-3xl"></div>
             <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-indigo-100/50 blur-3xl"></div>

             <Motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5 }}
                className="max-w-lg w-full bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl p-8 sm:p-10 relative z-10 border border-white/50"
             >
                <div className="text-center mb-10">
                    <h2 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
                        Admin Registration
                    </h2>
                    <p className="mt-2 text-sm text-gray-500">
                        Create an account to manage your university
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {error && (
                        <Motion.div 
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-red-50 text-red-600 text-sm p-3 rounded-xl border border-red-100 flex items-center gap-2"
                        >
                            <span className="font-bold">Error:</span> {error}
                        </Motion.div>
                    )}

                    <div className="space-y-5">
                        <InputGroup 
                            icon={<User className="w-5 h-5" />}
                            type="text"
                            name="fullName"
                            placeholder="Full Name"
                            value={formData.fullName}
                            onChange={handleChange}
                        />
                        <InputGroup 
                            icon={<Building className="w-5 h-5" />}
                            type="text"
                            name="department"
                            placeholder="Department"
                            value={formData.department}
                            onChange={handleChange}
                        />
                        <InputGroup 
                            icon={<Mail className="w-5 h-5" />}
                            type="email"
                            name="email"
                            placeholder="Official Email"
                            value={formData.email}
                            onChange={handleChange}
                        />
                         <InputGroup 
                            icon={<Lock className="w-5 h-5" />}
                            type="password"
                            name="password"
                            placeholder="Create a strong password"
                            value={formData.password}
                            onChange={handleChange}
                        />
                    </div>

                    <Motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        type="submit"
                        disabled={isLoading}
                        className={`w-full flex items-center justify-center py-3.5 px-4 border border-transparent rounded-xl shadow-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all duration-300 ${isLoading ? 'opacity-70 cursor-wait' : ''}`}
                    >
                        {isLoading ? 'Creating Account...' : (
                            <>
                                Create Account
                                <ArrowRight className="ml-2 w-4 h-4" />
                            </>
                        )}
                    </Motion.button>
                </form>

                <div className="mt-8 text-center text-sm text-gray-500">
                    Already have an account?{' '}
                    <Link to="/login" className="font-semibold text-blue-600 hover:text-blue-500 hover:underline transition-colors">
                        Sign In
                    </Link>
                </div>
             </Motion.div>
        </div>
    );
};

const InputGroup = ({ icon, type, name, placeholder, value, onChange }) => (
    <div className="relative group">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400 group-focus-within:text-blue-500 transition-colors">
            {icon}
        </div>
        <input 
            type={type}
            name={name}
            required
            className="block w-full pl-11 pr-4 py-3.5 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-all duration-300"
            placeholder={placeholder}
            value={value}
            onChange={onChange}
        />
    </div>
);

export default AdminRegister;
