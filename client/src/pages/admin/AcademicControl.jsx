import React from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import { Settings, Calculator, Percent } from 'lucide-react';

const AcademicControl = () => {
    return (
        <DashboardLayout role="admin">
            <div className="max-w-3xl">
                <div className="mb-8">
                   <h1 className="text-2xl font-bold text-gray-900">Academic Control</h1>
                   <p className="text-gray-500">Configure global academic rules and calculations</p>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-6 border-b border-gray-100 bg-gray-50/30">
                        <h3 className="font-bold text-gray-900 flex items-center">
                            <Calculator className="w-5 h-5 mr-2 text-indigo-600" />
                            GPA Calculation Logic
                        </h3>
                    </div>
                    <div className="p-6 space-y-6">
                        <div className="flex items-center justify-between p-4 border border-gray-200 rounded-xl hover:border-indigo-300 transition-colors cursor-pointer bg-white">
                            <div>
                                <h4 className="font-semibold text-gray-900">10-Point Grading Scale (Absolute)</h4>
                                <p className="text-sm text-gray-500">Standard calculation where A+ = 10, A = 9, etc.</p>
                            </div>
                            <div className="w-5 h-5 rounded-full border-2 border-indigo-600 flex items-center justify-center">
                                <div className="w-2.5 h-2.5 rounded-full bg-indigo-600"></div>
                            </div>
                        </div>

                        <div className="flex items-center justify-between p-4 border border-gray-200 rounded-xl hover:border-indigo-300 transition-colors cursor-pointer bg-white opacity-60">
                            <div>
                                <h4 className="font-semibold text-gray-900">Relative Grading (Bell Curve)</h4>
                                <p className="text-sm text-gray-500">Grades based on class performance percentile.</p>
                            </div>
                            <div className="w-5 h-5 rounded-full border-2 border-gray-300"></div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Passing Criteria (%)</label>
                            <div className="relative w-32">
                                <input type="number" className="w-full px-3 py-2 rounded-lg border border-gray-300" defaultValue="40" />
                                <Percent className="absolute right-3 top-2.5 w-4 h-4 text-gray-400" />
                            </div>
                        </div>
                    </div>
                    
                    <div className="p-6 bg-gray-50 border-t border-gray-100 flex justify-end">
                         <button className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700">Apply Academic Rules</button>
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
};

export default AcademicControl;
