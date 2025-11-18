import React, { useState, useCallback, useEffect } from 'react';
import { generateStudyAids, generateStudyPlan } from '../services/geminiService';
import type { Flashcard, QuizQuestion, StudyTopic, QuizSet } from '../types';
import { ArrowUpOnSquareIcon, LightBulbIcon, DocumentTextIcon, QuestionMarkCircleIcon, SparklesIcon } from './icons/Icons';

type GenerationType = 'summary' | 'flashcards' | 'quiz';

const FlashcardView: React.FC<{ card: Flashcard }> = ({ card }) => {
    const [flipped, setFlipped] = useState(false);
    return (
        <div className="w-full h-48 perspective-1000" onClick={() => setFlipped(!flipped)}>
            <div className={`relative w-full h-full transition-transform duration-700 transform-style-preserve-3d ${flipped ? 'rotate-y-180' : ''}`}>
                <div className="absolute w-full h-full backface-hidden bg-white dark:bg-slate-700 rounded-lg shadow-lg flex items-center justify-center p-4">
                    <p className="text-lg font-semibold text-center">{card.term}</p>
                </div>
                <div className="absolute w-full h-full backface-hidden bg-blue-500 text-white rounded-lg shadow-lg flex items-center justify-center p-4 transform rotate-y-180">
                    <p className="text-center">{card.definition}</p>
                </div>
            </div>
        </div>
    );
};

interface StudySessionProps {
    onNewPlan: (topics: StudyTopic[]) => void;
    onNewQuiz: (quiz: QuizSet) => void;
}

const StudySession: React.FC<StudySessionProps> = ({ onNewPlan, onNewQuiz }) => {
    const [fileContent, setFileContent] = useState<string | { mimeType: string; data: string } | null>(null);
    const [fileName, setFileName] = useState('');
    const [loading, setLoading] = useState<GenerationType | null>(null);
    const [error, setError] = useState<string | null>(null);

    const [summary, setSummary] = useState('');
    const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
    const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
    const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
    const [quizSubmitted, setQuizSubmitted] = useState(false);
    
    const [isDragging, setIsDragging] = useState(false);
    const [activeTab, setActiveTab] = useState<GenerationType | null>(null);

    useEffect(() => {
        // CSS for flashcard flip animation
        const style = document.createElement('style');
        style.innerHTML = `
          .perspective-1000 { perspective: 1000px; }
          .transform-style-preserve-3d { transform-style: preserve-3d; }
          .rotate-y-180 { transform: rotateY(180deg); }
          .backface-hidden { backface-visibility: hidden; }
        `;
        document.head.appendChild(style);
        return () => {
            document.head.removeChild(style);
        };
    }, []);

    const processFile = (file: File | null) => {
        if (!file) return;

        setFileName(file.name);
        setSummary('');
        setFlashcards([]);
        setQuiz([]);
        setActiveTab(null);
        setError(null);
        
        const reader = new FileReader();

        if (file.type.startsWith('image/') || file.type === 'application/pdf') {
            reader.onload = (e) => {
                const base64 = (e.target?.result as string).split(',')[1];
                setFileContent({ mimeType: file.type, data: base64 });
            };
            reader.readAsDataURL(file);
        } else {
            reader.onload = (e) => {
                setFileContent(e.target?.result as string);
            };
            reader.readAsText(file);
        }
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        processFile(event.target.files?.[0] || null);
    };

    const handleDragEvents = (e: React.DragEvent<HTMLLabelElement>, dragging: boolean) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(dragging);
    };

    const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
        handleDragEvents(e, false);
        processFile(e.dataTransfer.files?.[0] || null);
    };

    const handleGeneration = useCallback(async (type: GenerationType) => {
        if (!fileContent) {
            setError('Please upload a study material first.');
            return;
        }
        setLoading(type);
        setError(null);
        try {
            const result = await generateStudyAids(fileContent, type);
            if (type === 'summary') setSummary(result as string);
            if (type === 'flashcards') setFlashcards(result as Flashcard[]);
            if (type === 'quiz') {
                const newQuiz = result as QuizQuestion[];
                setQuiz(newQuiz);
                setUserAnswers({});
                setQuizSubmitted(false);
                if (fileName && newQuiz.length > 0) {
                    onNewQuiz({ title: `Quiz from: ${fileName}`, questions: newQuiz });
                }
            }
            setActiveTab(type);

            // Generate and set the study plan in the background, only if not generating a quiz
            if (type !== 'quiz') {
                const plan = await generateStudyPlan(fileContent);
                const newTopics = plan.map(topic => ({ ...topic, completed: false }));
                onNewPlan(newTopics);
            }

        } catch (err) {
            setError('Failed to generate content. Please try again.');
            console.error(err);
        } finally {
            setLoading(null);
        }
    }, [fileContent, onNewPlan, onNewQuiz, fileName]);

    const handleAnswerChange = (questionIndex: number, answer: string) => {
        setUserAnswers(prev => ({ ...prev, [questionIndex]: answer }));
    };

    const handleSubmitQuiz = () => {
        setQuizSubmitted(true);
    };

    const calculateScore = () => {
        return quiz.reduce((score, question, index) => {
            return score + (question.correctAnswer === userAnswers[index] ? 1 : 0);
        }, 0);
    };
    
    const studyAidsExist = summary || flashcards.length > 0 || quiz.length > 0;

    return (
        <div className="max-w-4xl mx-auto space-y-6">
            <header>
                <h1 className="text-3xl font-bold text-slate-900 dark:text-white">New Study Session</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1">Upload your notes, and let AI create study tools for you.</p>
            </header>

            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md">
                <label 
                    htmlFor="file-upload" 
                    className={`cursor-pointer flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-lg p-8 transition-colors ${isDragging ? 'bg-blue-50 dark:bg-blue-900/50 border-blue-400' : 'hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                    onDragEnter={(e) => handleDragEvents(e, true)}
                    onDragLeave={(e) => handleDragEvents(e, false)}
                    onDragOver={(e) => handleDragEvents(e, true)}
                    onDrop={handleDrop}
                >
                    <ArrowUpOnSquareIcon className={`w-8 h-8 transition-transform ${isDragging ? 'scale-110' : ''}`} />
                    <span className="mt-2 font-semibold">
                        {isDragging ? "Drop your file here!" : "Click or drag to upload"}
                    </span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">Text, PDF, or Images</span>
                </label>
                <input id="file-upload" type="file" className="hidden" onChange={handleFileChange} accept=".txt, .md, .pdf, image/*" />
                {fileName && <p className="text-center mt-4">Selected file: {fileName}</p>}
            </div>

            {fileContent && (
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-md">
                    <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
                        <SparklesIcon className="text-blue-500" />
                        <span>Generate Study Aids</span>
                    </h2>
                    <div className="flex flex-wrap gap-4">
                        <button onClick={() => handleGeneration('summary')} className="flex items-center gap-2 bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 disabled:bg-slate-400 transition" disabled={!!loading}>
                           <DocumentTextIcon /> {loading === 'summary' ? 'Generating...' : 'Summarize'}
                        </button>
                        <button onClick={() => handleGeneration('flashcards')} className="flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 disabled:bg-slate-400 transition" disabled={!!loading}>
                            <LightBulbIcon /> {loading === 'flashcards' ? 'Generating...' : 'Flashcards'}
                        </button>
                         <button onClick={() => handleGeneration('quiz')} className="flex items-center gap-2 bg-purple-500 text-white px-4 py-2 rounded-lg hover:bg-purple-600 disabled:bg-slate-400 transition" disabled={!!loading}>
                           <QuestionMarkCircleIcon /> {loading === 'quiz' ? 'Generating...' : 'Quiz'}
                        </button>
                    </div>
                </div>
            )}
            
            {loading && <div className="text-center p-4">Brewing up some knowledge... Please wait.</div>}
            {error && <div className="text-center p-4 text-red-500 bg-red-100 dark:bg-red-900/40 rounded-lg">{error}</div>}

            {studyAidsExist && (
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-md">
                    <div className="flex border-b border-slate-200 dark:border-slate-700">
                        {summary && (
                            <button onClick={() => setActiveTab('summary')} className={`flex items-center gap-2 px-4 py-3 font-semibold transition-colors ${activeTab === 'summary' ? 'border-b-2 border-blue-500 text-blue-500' : 'text-slate-500 hover:text-blue-500'}`}><DocumentTextIcon /> Summary</button>
                        )}
                         {flashcards.length > 0 && (
                            <button onClick={() => setActiveTab('flashcards')} className={`flex items-center gap-2 px-4 py-3 font-semibold transition-colors ${activeTab === 'flashcards' ? 'border-b-2 border-blue-500 text-blue-500' : 'text-slate-500 hover:text-blue-500'}`}><LightBulbIcon /> Flashcards</button>
                        )}
                        {quiz.length > 0 && (
                            <button onClick={() => setActiveTab('quiz')} className={`flex items-center gap-2 px-4 py-3 font-semibold transition-colors ${activeTab === 'quiz' ? 'border-b-2 border-blue-500 text-blue-500' : 'text-slate-500 hover:text-blue-500'}`}><QuestionMarkCircleIcon /> Quiz</button>
                        )}
                    </div>

                    <div className="p-6">
                        {activeTab === 'summary' && (
                            <div>
                                <h3 className="text-lg font-semibold mb-2">Summary</h3>
                                <p className="whitespace-pre-wrap text-slate-600 dark:text-slate-300">{summary}</p>
                            </div>
                        )}
                        {activeTab === 'flashcards' && (
                            <div>
                                <h3 className="text-lg font-semibold mb-4">Flashcards</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {flashcards.map((card, index) => <FlashcardView key={index} card={card} />)}
                                </div>
                            </div>
                        )}
                        {activeTab === 'quiz' && (
                           <div>
                                <h3 className="text-lg font-semibold mb-4">Practice Quiz</h3>
                                {quizSubmitted && (
                                    <div className="mb-6 p-4 bg-blue-100 dark:bg-blue-900 rounded-lg text-center">
                                        <p className="font-semibold text-lg text-blue-800 dark:text-blue-200">Quiz Complete!</p>
                                        <p className="text-blue-700 dark:text-blue-300">You scored {calculateScore()} out of {quiz.length}</p>
                                    </div>
                                )}
                                <div className="space-y-6">
                                    {quiz.map((q, index) => (
                                        <div key={index} className="p-4 bg-slate-50 dark:bg-slate-700 rounded-lg">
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
                                                        <label key={option} className={`flex items-center p-3 rounded-lg border transition-colors ${ isSelected && !quizSubmitted ? 'bg-blue-100 dark:bg-blue-900 border-blue-300' : 'bg-white dark:bg-slate-600'} ${feedbackClass} ${!quizSubmitted ? 'cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-500' : 'cursor-default'}`}>
                                                            <input type="radio" name={`question-${index}`} value={option} checked={isSelected} onChange={() => handleAnswerChange(index, option)} disabled={quizSubmitted} className="h-4 w-4 text-blue-600 border-slate-300 focus:ring-blue-500" />
                                                            <span className="ml-3 text-slate-700 dark:text-slate-200">{option}</span>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {!quizSubmitted && quiz.length > 0 && (
                                    <div className="mt-6 text-center">
                                        <button onClick={handleSubmitQuiz} className="bg-purple-500 text-white font-semibold px-6 py-3 rounded-lg hover:bg-purple-600 transition shadow-lg disabled:bg-slate-400 disabled:cursor-not-allowed" disabled={Object.keys(userAnswers).length !== quiz.length}>Check Answers</button>
                                        {Object.keys(userAnswers).length !== quiz.length && <p className="text-sm text-slate-500 mt-2">Please answer all questions to submit.</p>}
                                    </div>
                                )}
                           </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default StudySession;