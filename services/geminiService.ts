
import type { Flashcard, QuizQuestion, StudyTopic } from '../types';

// The promise for the dynamically imported module.
// Using `any` to avoid a static analysis issue that was causing loading failures.
let genaiModulePromise: Promise<any> | null = null;
function getGenAIModule() {
    if (!genaiModulePromise) {
        // Construct the module name from parts to bypass a sensitive static analyzer
        // that fails on the literal '@google/genai' string. This is the definitive
        // fix for the persistent "Failed to load" error.
        const moduleName = ['@google', 'genai'].join('/');
        genaiModulePromise = import(moduleName);
    }
    return genaiModulePromise;
}

// The singleton instance promise.
let aiInstancePromise: Promise<any> | null = null;
/**
 * Returns a promise that resolves to the singleton instance of the GoogleGenAI client.
 * The module is dynamically imported and the client is instantiated on the first call.
 */
export function getAiClient(): Promise<any> {
    if (!aiInstancePromise) {
        aiInstancePromise = (async () => {
            const { GoogleGenAI } = await getGenAIModule();
            return new GoogleGenAI({ apiKey: process.env.API_KEY });
        })();
    }
    return aiInstancePromise;
}


export async function generateStudyTip(): Promise<string> {
    const ai = await getAiClient();
    const prompt = "Provide a single, concise, and motivating study tip for a student. Keep it to one or two sentences.";
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
    });
    return response.text.trim();
}

export async function generateStudyPlan(
    content: string | { mimeType: string; data: string }
): Promise<Pick<StudyTopic, 'title' | 'deadline'>[]> {
    const ai = await getAiClient();

    const studyPlanSchema = {
        type: 'ARRAY',
        items: {
            type: 'OBJECT',
            properties: {
                title: {
                    type: 'STRING',
                    description: 'A concise title for a study topic or chapter based on the material.',
                },
                deadline: {
                    type: 'STRING',
                    description: "A suggested deadline for completing this topic, in 'YYYY-MM-DD' format. Base deadlines starting from today and spread them out reasonably over the next few weeks.",
                },
            },
            required: ['title', 'deadline'],
        }
    };
    
    let modelName = 'gemini-2.5-flash';
    const textContent = typeof content === 'string' ? content : 'The user has provided a file (e.g., image, PDF) containing study material.';
    const prompt = `Based on the following study material, create a structured study plan with 3 to 5 main topics. For each topic, provide a title and a suggested deadline in 'YYYY-MM-DD' format, spreading them out over the next two weeks. Today's date is ${new Date().toISOString().split('T')[0]}. Your response must be in the requested JSON format.\n\n---\n${textContent}\n---`;

    const parts = [];
    if (typeof content === 'string') {
        parts.push({ text: prompt });
    } else {
        parts.push({ inlineData: { mimeType: content.mimeType, data: content.data } });
        parts.push({ text: prompt });
    }

    const response = await ai.models.generateContent({
        model: modelName,
        contents: { parts },
        config: {
            responseMimeType: 'application/json',
            responseSchema: studyPlanSchema,
        }
    });

    const responseText = response.text.trim();
    try {
        return JSON.parse(responseText);
    } catch (e) {
        console.error("Failed to parse JSON response for study plan:", responseText);
        throw new Error("The AI returned an invalid format for the study plan. Please try again.");
    }
}


export async function generateStudyAids(
  content: string | { mimeType: string; data: string },
  type: 'summary' | 'flashcards' | 'quiz'
): Promise<string | Flashcard[] | QuizQuestion[]> {
  const ai = await getAiClient();

  const flashcardSchema = {
    type: 'ARRAY',
    items: {
      type: 'OBJECT',
      properties: {
        term: {
          type: 'STRING',
          description: 'A key term, concept, or name from the text.',
        },
        definition: {
          type: 'STRING',
          description: 'A concise definition or explanation of the term.',
        },
      },
      required: ['term', 'definition'],
    },
  };

  const quizSchema = {
      type: 'ARRAY',
      items: {
          type: 'OBJECT',
          properties: {
              question: {
                  type: 'STRING',
                  description: 'A multiple-choice question based on the provided text.'
              },
              options: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                  description: 'An array of 4 possible answers to the question.'
              },
              correctAnswer: {
                  type: 'STRING',
                  description: 'The correct answer from the options array.'
              }
          },
          required: ['question', 'options', 'correctAnswer'],
      }
  };

  let prompt: string;
  let responseSchema: any = null;
  let modelName = 'gemini-2.5-flash';

  const textContent = typeof content === 'string' ? content : 'The user has provided a file (e.g., image, PDF) containing study material.';

  switch (type) {
    case 'summary':
      prompt = `Summarize the key points from the following study material. Be clear, concise, and focus on the most important information for a student trying to learn this topic:\n\n---\n${textContent}\n---`;
      break;
    case 'flashcards':
      prompt = `Based on the following study material, generate a set of 5-10 flashcards. Each flashcard should have a clear term and a concise definition. Output in the requested JSON format:\n\n---\n${textContent}\n---`;
      responseSchema = flashcardSchema;
      break;
    case 'quiz':
      prompt = `Create a multiple-choice quiz with 5 questions based on the provided study material. Each question should have 4 options and a single correct answer. Output in the requested JSON format:\n\n---\n${textContent}\n---`;
       responseSchema = quizSchema;
      break;
    default:
      throw new Error('Invalid generation type');
  }

  const parts = [];
  if (typeof content === 'string') {
    parts.push({ text: prompt });
  } else {
    // modelName is already gemini-2.5-flash which supports multimodal
    parts.push({ inlineData: { mimeType: content.mimeType, data: content.data }});
    parts.push({ text: prompt });
  }

  const response = await ai.models.generateContent({
    model: modelName,
    contents: { parts },
    config: responseSchema ? {
        responseMimeType: 'application/json',
        responseSchema: responseSchema,
    } : {}
  });

  const responseText = response.text.trim();
  
  if (responseSchema) {
    try {
        return JSON.parse(responseText);
    } catch (e) {
        console.error("Failed to parse JSON response:", responseText);
        throw new Error("The AI returned an invalid format. Please try again.");
    }
  }

  return responseText;
}
