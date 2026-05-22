import React from 'react';
import { motion } from 'framer-motion';

const Footer = () => {
    return (
        <footer className="bg-slate-900 text-white pt-12 pb-8 border-t border-slate-800">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
                    <div className="col-span-1 md:col-span-2">
                        <h3 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-indigo-400 bg-clip-text text-transparent mb-4">EduTrack</h3>
                        <p className="text-slate-400 text-sm leading-relaxed max-w-xs">
                            Empowering education with advanced AI technology. seamless management, and intelligent study assistance.
                        </p>
                    </div>
                    <div>
                        <h4 className="text-sm font-semibold text-slate-200 uppercase tracking-wider mb-4">Platform</h4>
                        <ul className="space-y-2 text-slate-400 text-sm">
                            <li><a href="#" className="hover:text-blue-400 transition-colors">Admin Portal</a></li>
                            <li><a href="#" className="hover:text-blue-400 transition-colors">Staff Portal</a></li>
                            <li><a href="#" className="hover:text-blue-400 transition-colors">Student Portal</a></li>
                        </ul>
                    </div>
                    <div>
                        <h4 className="text-sm font-semibold text-slate-200 uppercase tracking-wider mb-4">Support</h4>
                        <ul className="space-y-2 text-slate-400 text-sm">
                            <li><a href="#" className="hover:text-blue-400 transition-colors">Help Center</a></li>
                            <li><a href="#" className="hover:text-blue-400 transition-colors">Contact Us</a></li>
                            <li><a href="#" className="hover:text-blue-400 transition-colors">Privacy Policy</a></li>
                        </ul>
                    </div>
                </div>
                <div className="border-t border-slate-800 pt-8 flex flex-col md:flex-row justify-between items-center">
                    <p className="text-slate-500 text-xs">© {new Date().getFullYear()} EduTrack Systems. All rights reserved.</p>
                    <div className="flex space-x-4 mt-4 md:mt-0">
                        {/* Social Icons Placeholders */}
                        <div className="w-5 h-5 bg-slate-700 rounded-full"></div>
                        <div className="w-5 h-5 bg-slate-700 rounded-full"></div>
                        <div className="w-5 h-5 bg-slate-700 rounded-full"></div>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
