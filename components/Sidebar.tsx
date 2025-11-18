import React, { useState } from 'react';
import type { Page } from '../types';
import { BookOpenIcon, SparklesIcon, ChatBubbleLeftRightIcon, Bars3Icon, XMarkIcon, QuestionMarkCircleIcon } from './icons/Icons';

interface SidebarProps {
  currentPage: Page;
  setCurrentPage: (page: Page) => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentPage, setCurrentPage }) => {
  const [isOpen, setIsOpen] = useState(false);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: <BookOpenIcon /> },
    { id: 'study', label: 'Study Session', icon: <SparklesIcon /> },
    { id: 'quizzes', label: 'Quizzes', icon: <QuestionMarkCircleIcon /> },
    { id: 'tutor', label: 'AI Tutor', icon: <ChatBubbleLeftRightIcon /> },
  ];

  const NavLinks = () => (
    <nav className="mt-8">
      <ul>
        {navItems.map((item) => (
          <li key={item.id} className="mb-2">
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setCurrentPage(item.id as Page);
                setIsOpen(false);
              }}
              className={`flex items-center p-3 rounded-lg transition-colors duration-200 ${
                currentPage === item.id
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-slate-300 hover:bg-slate-700 hover:text-white'
              }`}
            >
              <span className="w-5 h-5 mr-3">{item.icon}</span>
              <span className="font-medium">{item.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <>
      <div className="fixed top-4 left-4 z-50 lg:hidden">
        <button onClick={() => setIsOpen(!isOpen)} className="p-2 rounded-md bg-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
           {isOpen ? <XMarkIcon /> : <Bars3Icon />}
        </button>
      </div>
      <aside className={`fixed lg:relative inset-y-0 left-0 z-40 bg-slate-800 text-white w-64 p-6 transform ${isOpen ? 'translate-x-0' : '-translate-x-full'} transition-transform duration-300 ease-in-out lg:translate-x-0 lg:flex-shrink-0`}>
        <div className="flex items-center space-x-2">
            <SparklesIcon className="w-8 h-8 text-blue-400" />
            <h1 className="text-2xl font-bold text-white">Study Companion</h1>
        </div>
        <NavLinks />
      </aside>
    </>
  );
};

export default Sidebar;