import React, { useState } from 'react';
import type { QuizSet } from '../types';
import { QuestionMarkCircleIcon } from './icons/Icons';

const QuizTaker: React.FC<{ quiz: QuizSet; onBack: () => void }> = ({ quiz, onBack }) => {
    const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
    const [quizSubmitted, setQuizSubmitted] = useState(false);

    const handleAnswerChange = (questionIndex: number, answer: string) => {
        setUserAnswers(prev => ({ ...prev, [questionIndex]: answer }));
    };

    const handleSubmitQuiz = () => {
        setQuizSubmitted(true);
    };

    const calculateScore = () => {
        return quiz.questions.reduce((score, question, index) => {
            return score + (question.correctAnswer === userAnswers[index] ? 1 : 0);
        }, 0);
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{quiz.title}</h2>
                <button onClick={onBack} className="bg-slate-200 dark:bg-slate-700 px-4 py-2 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 transition">
                    Back to Quizzes
                </button>
            </div>
            {quizSubmitted && (
                <div className="p-4 bg-blue-100 dark:bg-blue-900 rounded-lg text-center">
                    <p className="font-semibold text-lg text-blue-800 dark:text-blue-200">Quiz Complete!</p>
                    <p className="text-blue-700 dark:text-blue-300">You scored {calculateScore()} out of {quiz.questions.length}</p>
                </div>
            )}
            <div className="space-y-6">
                {quiz.questions.map((q, index) => (
                    <div key={index} className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg shadow-sm">
                        <p className="font-semibold mb-3">{index + 1}. {q.question}</p>
                        <div className="space-y-2">
                            {q.options.map((option) => {
                                const isSelected = userAnswers[index] === option;
                                const isCorrect = q.correctAnswer === option;
                                
                                let feedbackClass = 'border-transparent';
                                if (quizSubmitted) {
                                    if (isCorrect) {
                                        feedbackClass = 'bg-green-100 dark:bg-green-900/50 border-green-500 ring-1 ring-green-500';
                                    } else if (isSelected && !isCorrect) {
                                        feedbackClass = 'bg-red-100 dark:bg-red-900/50 border-red-500 ring-1 ring-red-500';
                                    }
                                }

                                return (
                                    <label key={option} className={`flex items-center p-3 rounded-lg border transition-colors ${ isSelected && !quizSubmitted ? 'bg-blue-100 dark:bg-blue-900 border-blue-300' : 'bg-white dark:bg-slate-700'} ${feedbackClass} ${!quizSubmitted ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-600' : 'cursor-default'}`}>
                                        <input type="radio" name={`question-${index}`} value={option} checked={isSelected} onChange={() => handleAnswerChange(index, option)} disabled={quizSubmitted} className="h-4 w-4 text-blue-600 border-slate-300 focus:ring-blue-500" />
                                        <span className="ml-3 text-slate-700 dark:text-slate-200">{option}</span>
                                    </label>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
             {!quizSubmitted && quiz.questions.length > 0 && (
                <div className="mt-6 text-center">
                    <button onClick={handleSubmitQuiz} className="bg-purple-500 text-white font-semibold px-6 py-3 rounded-lg hover:bg-purple-600 transition shadow-lg disabled:bg-slate-400 disabled:cursor-not-allowed" disabled={Object.keys(userAnswers).length !== quiz.questions.length}>Check Answers</button>
                    {Object.keys(userAnswers).length !== quiz.questions.length && <p className="text-sm text-slate-500 mt-2">Please answer all questions to submit.</p>}
                </div>
            )}
        </div>
    );
};

const Quizzes: React.FC<{ quizzes: QuizSet[] }> = ({ quizzes }) => {
    const [selectedQuizIndex, setSelectedQuizIndex] = useState<number | null>(null);

    if (selectedQuizIndex !== null) {
        return <QuizTaker quiz={quizzes[selectedQuizIndex]} onBack={() => setSelectedQuizIndex(null)} />;
    }

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <header>
                <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Your Quizzes</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1">Review and retake quizzes you've generated.</p>
            </header>

            {quizzes.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center bg-white dark:bg-slate-800 p-8 rounded-xl shadow-md">
                    <div className="bg-purple-100 dark:bg-purple-900 p-4 rounded-full mb-6 inline-block">
                       <QuestionMarkCircleIcon className="text-purple-500 w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">No Quizzes Yet!</h2>
                    <p className="text-slate-500 dark:text-slate-400">
                        Go to a Study Session to generate a new quiz from your study materials.
                    </p>
                </div>
            ) : (
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md space-y-4">
                    {quizzes.map((quiz, index) => (
                        <div 
                            key={index} 
                            className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-700 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-600 transition-colors"
                            onClick={() => setSelectedQuizIndex(index)}
                        >
                            <div>
                                <h3 className="font-semibold text-lg">{quiz.title}</h3>
                                <p className="text-sm text-slate-500 dark:text-slate-400">{quiz.questions.length} questions</p>
                            </div>
                            <button className="bg-blue-500 text-white font-semibold px-4 py-2 rounded-lg hover:bg-blue-600 transition text-sm">
                                Take Quiz
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Quizzes;
