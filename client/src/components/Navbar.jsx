import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { motion } from 'framer-motion';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  // Hide navbar on dashboard pages to rely on Sidebar, OR keep it but simplify.
  // The user asked for navigation on the home page specifically.
  // "first user open the website - can see home page have navbar elements - edutrack at left side , right side admin , login are there"
  
  // If we are in a dashboard route, we might want to hide this public navbar
  const isDashboard = location.pathname.includes('/dashboard');
  if (isDashboard) return null;

  return (
    <nav className="fixed w-full z-50 bg-white/80 backdrop-blur-md border-b border-gray-100 transition-all duration-300">
       <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
         <div className="flex items-center justify-between h-20">
            <Link to="/" className="flex items-center gap-2">
                <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">E</div>
                <span className="text-2xl font-extrabold text-gray-900 tracking-tight">EduTrack</span>
            </Link>
            
            {/* Desktop Menu */}
             <div className="hidden md:flex items-center space-x-6">
                 <Link to="/admin/register" className="text-gray-600 hover:text-blue-600 font-medium transition-colors px-4 py-2 rounded-lg hover:bg-gray-50">
                    Admin
                 </Link>
                 <Link to="/login" className="px-6 py-2.5 bg-blue-600 text-white rounded-full font-semibold shadow-lg shadow-blue-200 hover:bg-blue-700 hover:shadow-xl hover:translate-y-[-1px] transition-all duration-300">
                    Login
                 </Link>
             </div>

             {/* Mobile Button */}
             <div className="md:hidden flex items-center">
               <button onClick={() => setIsOpen(!isOpen)} className="text-gray-600 hover:text-blue-600 focus:outline-none p-2">
                 {isOpen ? <X size={24} /> : <Menu size={24} />}
               </button>
             </div>
         </div>
       </div>

       {/* Mobile Menu */}
        <motion.div 
            initial={false}
            animate={isOpen ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
            className="md:hidden overflow-hidden bg-white border-b border-gray-100"
        >
           <div className="px-4 pt-4 pb-6 space-y-3">
              <Link to="/admin/register" onClick={() => setIsOpen(false)} className="block w-full text-center px-4 py-3 text-gray-700 hover:bg-gray-50 rounded-lg font-medium">
                  Admin Registration
              </Link>
              <Link to="/login" onClick={() => setIsOpen(false)} className="block w-full text-center px-4 py-3 bg-blue-600 text-white rounded-lg font-bold shadow-md">
                  Login
              </Link>
           </div>
        </motion.div>
    </nav>
  );
};

export default Navbar;
