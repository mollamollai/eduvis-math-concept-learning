
import React from 'react';
import { UserProfile } from '../types';

interface HeaderProps {
  userProfile: UserProfile;
}

const Header: React.FC<HeaderProps> = ({ userProfile }) => {
  return (
    <header className="fixed top-0 left-0 right-0 bg-white/80 backdrop-blur-sm shadow-md z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <h1 className="text-2xl font-bold text-blue-600">수학 개념 학습</h1>
          <div className="flex items-center space-x-4 text-sm sm:text-base">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-slate-700">{userProfile.name}</span>
              <span className="text-slate-500">님</span>
            </div>
            <span className="hidden sm:block h-6 w-px bg-slate-300"></span>
            <div className="hidden sm:block text-slate-600 bg-slate-200 px-3 py-1 rounded-full">{userProfile.pattern.split(']')[0].substring(1)}</div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
