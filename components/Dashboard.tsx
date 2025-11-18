import React, { useState, useEffect } from 'react';
import type { StudyTopic, Page } from '../types';
import { CheckCircleIcon, ClockIcon, SparklesIcon, ChatBubbleLeftRightIcon, LightBulbIcon } from './icons/Icons';

interface DashboardProps {
    topics: StudyTopic[];
    onToggleTopic: (title: string) => void;
    setCurrentPage: (page: Page) => void;
}

const Dashboard: React.FC<DashboardProps> = ({ topics, onToggleTopic, setCurrentPage }) => {
    const [studyTip, setStudyTip] = useState("Remember to take breaks! A short rest can significantly boost your focus and retention.");
    const [isTipLoading, setIsTipLoading] = useState(false);
    
    const completedTopics = topics.filter(t => t.completed).length;
    const progress = topics.length > 0 ? (completedTopics / topics.length) * 100 : 0;

    if (topics.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="bg-white dark:bg-slate-800 p-8 rounded-xl shadow-md">
                    <div className="bg-blue-100 dark:bg-blue-900 p-4 rounded-full mb-6 inline-block">
                       <SparklesIcon className="text-blue-500 w-8 h-8" />
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Ready to Start Learning?</h1>
                    <p className="text-slate-500 dark:text-slate-400 mb-6 max-w-md mx-auto">
                        Your personalized dashboard will appear here once you upload your study materials.
                        Let's create your first study session!
                    </p>
                    <button
                        onClick={() => setCurrentPage('study')}
                        className="bg-blue-500 text-white font-semibold px-6 py-3 rounded-lg hover:bg-blue-600 transition shadow-lg"
                    >
                        Create New Study Session
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-8">
            <header>
                <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Welcome Back!</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1">Ready to supercharge your learning today?</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md text-center">
                    <h2 className="text-xl font-semibold mb-2">Overall Progress</h2>
                    <div className="relative mb-4 w-32 h-32 mx-auto">
                        <svg className="w-full h-full" viewBox="0 0 36 36" transform="rotate(-90 18 18)">
                            <path className="text-slate-200 dark:text-slate-700"
                                d="M18 2.0845
                                a 15.9155 15.9155 0 0 1 0 31.831
                                a 15.9155 15.9155 0 0 1 0 -31.831"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="3" />
                            <path className="text-blue-500 transition-all duration-500"
                                stroke="currentColor"
                                strokeWidth="3"
                                strokeDasharray={`${progress}, 100`}
                                d="M18 2.0845
                                a 15.9155 15.9155 0 0 1 0 31.831
                                a 15.9155 15.9155 0 0 1 0 -31.831"
                                fill="none"
                                strokeLinecap="round" />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-2xl font-bold text-slate-900 dark:text-white">{Math.round(progress)}%</span>
                        </div>
                    </div>
                     <p className="mt-4 text-slate-500 dark:text-slate-400">{completedTopics} of {topics.length} topics completed.</p>
                </div>

                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md">
                    <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
                    <div className="space-y-3">
                         <button
                            onClick={() => setCurrentPage('study')}
                            className="w-full flex items-center gap-3 text-left bg-blue-50 hover:bg-blue-100 dark:bg-slate-700 dark:hover:bg-slate-600 p-4 rounded-lg transition-colors"
                        >
                            <SparklesIcon className="w-5 h-5 text-blue-500 flex-shrink-0" />
                            <div>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">New Study Session</span>
                                <p className="text-sm text-slate-500 dark:text-slate-400">Generate new study aids.</p>
                            </div>
                        </button>
                         <button
                            onClick={() => setCurrentPage('tutor')}
                            className="w-full flex items-center gap-3 text-left bg-blue-50 hover:bg-blue-100 dark:bg-slate-700 dark:hover:bg-slate-600 p-4 rounded-lg transition-colors"
                        >
                            <ChatBubbleLeftRightIcon className="w-5 h-5 text-blue-500 flex-shrink-0" />
                            <div>
                                <span className="font-semibold text-slate-800 dark:text-slate-200">Talk to AI Tutor</span>
                                <p className="text-sm text-slate-500 dark:text-slate-400">Ask questions and chat.</p>
                            </div>
                        </button>
                    </div>
                </div>
                
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md md:col-span-2 xl:col-span-1">
                    <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                        <LightBulbIcon className="text-yellow-400"/>
                        <span>Study Tip of the Day</span>
                    </h2>
                    {isTipLoading 
                        ? (
                            <div className="space-y-2 animate-pulse">
                                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-full"></div>
                                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-5/6"></div>
                            </div>
                        )
                        : <p className="text-slate-600 dark:text-slate-300 italic">"{studyTip}"</p>
                    }
                </div>
            </div>

            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md">
                <h2 className="text-xl font-semibold mb-4">Study Planner</h2>
                {topics.length > 0 ? (
                    <ul className="space-y-4">
                        {topics.map(topic => (
                            <li 
                                key={topic.title} 
                                className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-700 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors"
                                onClick={() => onToggleTopic(topic.title)}
                            >
                                <div className="flex items-center">
                                    <div className="w-6 text-center">
                                    {topic.completed 
                                        ? <CheckCircleIcon className="text-green-500 inline-block" /> 
                                        : <ClockIcon className="text-yellow-500 inline-block" />
                                    }
                                    </div>
                                    <span className={`ml-3 ${topic.completed ? 'line-through text-slate-500 dark:text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>{topic.title}</span>
                                </div>
                                <span className="text-sm text-slate-400 dark:text-slate-500 flex-shrink-0 ml-4">{topic.deadline}</span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-slate-500 dark:text-slate-400 text-center py-4">Your study topics will appear here once you start a new session.</p>
                )}
            </div>
        </div>
    );
};

export default Dashboard;