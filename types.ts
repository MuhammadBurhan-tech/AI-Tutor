export type Page = 'dashboard' | 'study' | 'tutor' | 'quizzes';

export interface Flashcard {
  term: string;
  definition: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
}

export interface QuizSet {
  title: string;
  questions: QuizQuestion[];
}

export interface StudyTopic {
  title: string;
  completed: boolean;
  deadline: string;
}

export interface ChatMessage {
    sender: 'user' | 'model';
    text: string;
    image?: string; // base64 image data
}
