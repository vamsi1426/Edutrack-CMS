import React from 'react';
import { Link } from 'react-router-dom';
import { motion as Motion } from 'framer-motion';
import { BookOpen, UserCheck, BrainCircuit, ShieldCheck } from 'lucide-react';

const LandingPage = () => {
    const fadeIn = {
        hidden: { opacity: 0, y: 20 },
        visible: { opacity: 1, y: 0 }
    };

    return (
        <div className="overflow-hidden">
            {/* Hero Section */}
            <section className="relative bg-gradient-to-br from-indigo-50 via-white to-blue-50 py-20 lg:py-32 overflow-hidden">
                <div className="absolute top-0 right-0 w-1/3 h-full bg-gradient-to-l from-blue-100/50 to-transparent skew-x-12 transform origin-top-right z-0"></div>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                    <div className="text-center max-w-3xl mx-auto">
                        <Motion.h1 
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            transition={{ duration: 0.6 }}
                            variants={fadeIn}
                            className="text-5xl md:text-7xl font-extrabold text-gray-900 tracking-tight mb-6"
                        >
                            The Future of <br />
                            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">Academic Excellence</span>
                        </Motion.h1>
                        <Motion.p 
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            transition={{ duration: 0.6, delay: 0.2 }}
                            variants={fadeIn}
                            className="text-xl text-gray-600 mb-10 leading-relaxed"
                        >
                            EduTrack bridges the gap between students, faculty, and administration with a unified, AI-powered ecosystem designed for modern institutions.
                        </Motion.p>
                        <Motion.div 
                            initial="hidden"
                            whileInView="visible"
                            viewport={{ once: true }}
                            transition={{ duration: 0.6, delay: 0.4 }}
                            variants={fadeIn}
                            className="flex flex-col sm:flex-row justify-center gap-4"
                        >
                            <Link to="/login" className="px-8 py-4 bg-blue-600 text-white rounded-full font-bold text-lg hover:bg-blue-700 transition-all shadow-xl hover:shadow-2xl transform hover:-translate-y-1">
                                Get Started
                            </Link>
                            <Link to="/about" className="px-8 py-4 bg-white text-gray-700 border border-gray-200 rounded-full font-bold text-lg hover:bg-gray-50 transition-all shadow-md hover:shadow-lg">
                                Learn More
                            </Link>
                        </Motion.div>
                    </div>
                </div>
            </section>

            {/* Features Section */}
            <section className="py-20 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center mb-16">
                        <h2 className="text-3xl font-bold text-gray-900 mb-4">Why Choose EduTrack?</h2>
                        <p className="text-gray-500 max-w-2xl mx-auto">Streamline operations and enhance learning with our cutting-edge modules.</p>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                        <FeatureCard 
                            icon={<UserCheck className="w-8 h-8 text-blue-600" />}
                            title="Smart Attendance"
                            description="Automated tracking with real-time analytics for students and staff."
                        />
                        <FeatureCard 
                            icon={<BookOpen className="w-8 h-8 text-indigo-600" />}
                            title="Academic Hub"
                            description="Centralized management of grades, assignments, and course materials."
                        />
                        <FeatureCard 
                            icon={<BrainCircuit className="w-8 h-8 text-purple-600" />}
                            title="AI Study Assistant"
                            description="Personalized 24/7 learning support powered by advanced RAG models."
                        />
                         <FeatureCard 
                            icon={<ShieldCheck className="w-8 h-8 text-emerald-600" />}
                            title="Admin Control"
                            description="Complete oversight of fees, staff allocation, and institutional performance."
                        />
                    </div>
                </div>
            </section>
        </div>
    );
};

const FeatureCard = ({ icon, title, description }) => (
    <Motion.div 
        whileHover={{ y: -5 }}
        className="p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:shadow-xl transition-all duration-300"
    >
        <div className="w-14 h-14 bg-white rounded-xl shadow-sm flex items-center justify-center mb-4">
            {icon}
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
        <p className="text-gray-500">{description}</p>
    </Motion.div>
);

export default LandingPage;
