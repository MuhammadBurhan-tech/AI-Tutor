
import React, { useState, Suspense, lazy } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Quizzes from './components/Quizzes';
import { Page, StudyTopic, QuizSet } from './types';
import { SpinnerIcon } from './components/icons/Icons';

const StudySession = lazy(() => import('./components/StudySession'));
const Tutor = lazy(() => import('./components/Tutor'));

const LoadingSpinner: React.FC = () => (
    <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-4">
            <SpinnerIcon className="w-12 h-12 text-blue-500 animate-spin" />
            <p className="text-slate-500 dark:text-slate-400">Loading Page...</p>
        </div>
    </div>
);

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [studyTopics, setStudyTopics] = useState<StudyTopic[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSet[]>([]);

  const handleSetStudyTopics = (topics: StudyTopic[]) => {
    setStudyTopics(topics);
  };

  const handleNewQuiz = (quiz: QuizSet) => {
    setQuizzes(prevQuizzes => [...prevQuizzes, quiz]);
    setCurrentPage('quizzes');
  };

  const handleToggleTopicCompletion = (topicTitle: string) => {
    setStudyTopics(prevTopics =>
      prevTopics.map(t =>
        t.title === topicTitle ? { ...t, completed: !t.completed } : t
      )
    );
  };

  const renderContent = () => {
    switch (currentPage) {
      case 'dashboard':
        return <Dashboard topics={studyTopics} onToggleTopic={handleToggleTopicCompletion} setCurrentPage={setCurrentPage} />;
      case 'study':
        return (
            <Suspense fallback={<LoadingSpinner />}>
                <StudySession onNewPlan={handleSetStudyTopics} onNewQuiz={handleNewQuiz} />
            </Suspense>
        );
      case 'tutor':
        return (
            <Suspense fallback={<LoadingSpinner />}>
                <Tutor />
            </Suspense>
        );
      case 'quizzes':
        return <Quizzes quizzes={quizzes} />;
      default:
        return <Dashboard topics={studyTopics} onToggleTopic={handleToggleTopicCompletion} setCurrentPage={setCurrentPage} />;
    }
  };

  return (
    <div className="flex h-screen bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-sans">
      <Sidebar currentPage={currentPage} setCurrentPage={setCurrentPage} />
      <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
        {renderContent()}
      </main>
    </div>
  );
};

export default App;
