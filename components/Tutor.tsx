

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { getAiClient } from '../services/geminiService';
import { ChatMessage } from '../types';
import { PaperAirplaneIcon, MicrophoneIcon, SpinnerIcon, SpeakerWaveIcon, ChatBubbleLeftRightIcon } from './icons/Icons';

// Local type definition to avoid static import issues.
type GeminiBlob = {
    data: string;
    mimeType: string;
};

// Helper functions for audio encoding/decoding, must be defined outside the component
function decode(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

function encode(bytes: Uint8Array): string {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

function createBlob(data: Float32Array): GeminiBlob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

const Tutor: React.FC = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputValue, setInputValue] = useState('');
    const [isRecording, setIsRecording] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    // The `LiveSession` type is not exported, so using `any` for the session promise.
    const [sessionPromise, setSessionPromise] = useState<Promise<any> | null>(null);
    const [error, setError] = useState<string | null>(null);
    
    // UI feedback states
    const [liveUserTranscript, setLiveUserTranscript] = useState('');
    const [liveModelTranscript, setLiveModelTranscript] = useState('');
    const [isModelResponding, setIsModelResponding] = useState(false);

    const mediaStreamRef = useRef<MediaStream | null>(null);
    const inputAudioContextRef = useRef<AudioContext | null>(null);
    const outputAudioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const chatRef = useRef<any | null>(null);

    // Refs to hold mutable data inside callbacks
    const inputTranscriptionRef = useRef('');
    const outputTranscriptionRef = useRef('');
    const isProcessingRef = useRef(false);
    const isModelRespondingRef = useRef(false);
    
    const chatContainerRef = useRef<HTMLDivElement>(null);

    // Sync state to refs for use in callbacks
    useEffect(() => { isProcessingRef.current = isProcessing; }, [isProcessing]);
    useEffect(() => { isModelRespondingRef.current = isModelResponding; }, [isModelResponding]);

    useEffect(() => {
        if(chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [messages, liveUserTranscript, liveModelTranscript, isProcessing]);

    const stopMicrophone = useCallback(() => {
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        if (scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        setIsRecording(false);
    }, []);

    const cleanupAudioContexts = useCallback(() => {
        if (inputAudioContextRef.current && inputAudioContextRef.current.state !== 'closed') {
            inputAudioContextRef.current.close();
        }
        if (outputAudioContextRef.current && outputAudioContextRef.current.state !== 'closed') {
            outputAudioContextRef.current.close();
        }
    }, []);

    const startMicrophone = useCallback(async (p: Promise<any>) => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;
            
            if (!inputAudioContextRef.current || inputAudioContextRef.current.state === 'closed') {
                inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
            }
            const context = inputAudioContextRef.current;
            if (context.state === 'suspended') {
                await context.resume();
            }
            
            const source = context.createMediaStreamSource(stream);
            const processor = context.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = processor;

            processor.onaudioprocess = (audioProcessingEvent) => {
                const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                const pcmBlob = createBlob(inputData);
                p.then((session) => session.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(processor);
            processor.connect(context.destination);
            setIsRecording(true);
        } catch (err) {
            console.error(`Error in startMicrophone: ${err}`);
            setError("Failed to start microphone. Please check browser permissions.");
        }
    }, []);

    const endConversation = useCallback(async () => {
        stopMicrophone();
        if (sessionPromise) {
            try {
                const session = await sessionPromise;
                session.close();
            } catch (e) {
                console.error(`Error closing session: ${e}`);
            }
        }
    }, [sessionPromise, stopMicrophone]);
    
    // Main effect for cleanup on unmount
    useEffect(() => {
        return () => {
            endConversation();
            cleanupAudioContexts();
        };
    }, [endConversation, cleanupAudioContexts]);


    const handleVoiceToggle = useCallback(async () => {
        if (isRecording) {
            await endConversation();
            return;
        }

        setError(null);

        try {
            const ai = await getAiClient();
            setIsProcessing(true); 
            
            if (!outputAudioContextRef.current || outputAudioContextRef.current.state === 'closed') {
                outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            }
            let nextStartTime = 0;

            const newSessionPromise = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        setIsProcessing(false);
                        startMicrophone(newSessionPromise);
                    },
                    onmessage: async (message: any) => {
                        if (message.serverContent?.outputTranscription) {
                            const newText = message.serverContent.outputTranscription.text;
                            outputTranscriptionRef.current += newText;
                             if (!isModelRespondingRef.current) {
                                setIsModelResponding(true);
                            }
                            setLiveModelTranscript(outputTranscriptionRef.current);
                        }
                        if (message.serverContent?.inputTranscription) {
                            inputTranscriptionRef.current += message.serverContent.inputTranscription.text;
                            setLiveUserTranscript(inputTranscriptionRef.current);
                        }

                        if (message.serverContent?.turnComplete) {
                            const userInput = inputTranscriptionRef.current.trim();
                            const modelOutput = outputTranscriptionRef.current.trim();
                            
                            setMessages(prev => {
                                let newMessages = [...prev];
                                if (userInput) newMessages.push({ sender: 'user', text: userInput });
                                if (modelOutput) newMessages.push({ sender: 'model', text: modelOutput });
                                return newMessages;
                            });

                            inputTranscriptionRef.current = '';
                            outputTranscriptionRef.current = '';
                            setLiveUserTranscript('');
                            setLiveModelTranscript('');
                            setIsModelResponding(false);
                        }
                        
                        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                        if (base64Audio) {
                            if (isProcessingRef.current) setIsProcessing(false); 
                            
                            const outCtx = outputAudioContextRef.current!;
                            nextStartTime = Math.max(nextStartTime, outCtx.currentTime);
                            const audioBuffer = await decodeAudioData(decode(base64Audio), outCtx, 24000, 1);
                            const source = outCtx.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outCtx.destination);
                            source.start(nextStartTime);
                            nextStartTime += audioBuffer.duration;
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error(`Live API Error: ${e.message}`);
                        setError('A voice connection error occurred. The session has been closed. Please try again.');
                        setIsRecording(false);
                        setIsProcessing(false);
                        setSessionPromise(null);
                    },
                    onclose: (e: CloseEvent) => {
                        setSessionPromise(null);
                        setIsRecording(false);
                        setIsProcessing(false);
                        // Final cleanup of any dangling transcripts
                        setLiveUserTranscript('');
                        setLiveModelTranscript('');
                        setIsModelResponding(false);
                        inputTranscriptionRef.current = '';
                        outputTranscriptionRef.current = '';
                    },
                },
                config: {
                    responseModalities: ['AUDIO'],
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                    systemInstruction: 'You are a friendly and helpful study tutor for a student. Keep your answers concise and clear.'
                }
            });
            setSessionPromise(newSessionPromise);
        } catch (error) {
            console.error(`Failed to start recording: ${error}`);
            setError('Could not start microphone. Please ensure permissions are granted and try again.');
            setIsProcessing(false);
        }
    }, [isRecording, endConversation, startMicrophone]);
    
    const handleSendMessage = async () => {
        if(!inputValue.trim()) return;
        
        setError(null);
        const userMessage = inputValue;
        setMessages(prev => [...prev, {sender: 'user', text: userMessage}]);
        setInputValue('');
        setIsProcessing(true);

        try {
            const ai = await getAiClient();
            if (!chatRef.current) {
                chatRef.current = ai.chats.create({
                    model: 'gemini-2.5-flash',
                    config: { systemInstruction: 'You are a friendly and helpful study tutor for a student.' }
                });
            }

            const response = await chatRef.current.sendMessage({ message: userMessage });
            const modelResponse = response.text;
            setMessages(prev => [...prev, {sender: 'model', text: modelResponse}]);
        } catch (err) {
            console.error(`Error sending text message: ${err}`);
            setMessages(prev => [...prev, {sender: 'model', text: "Sorry, I ran into an issue. Please try again."}]);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleTestAudioOutput = async () => {
        setError(null);
        setIsProcessing(true);

        try {
            const ai = await getAiClient();
            if (!outputAudioContextRef.current || outputAudioContextRef.current.state === 'closed') {
                outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
            }

            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash-preview-tts",
                contents: [{ parts: [{ text: 'Hello! Audio output is working.' }] }],
                config: {
                    responseModalities: ['AUDIO'],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
                },
            });
            
            const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (!base64Audio) throw new Error("No audio data received from the API.");
            
            const outCtx = outputAudioContextRef.current!;
            const audioBuffer = await decodeAudioData(decode(base64Audio), outCtx, 24000, 1);
            const source = outCtx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(outCtx.destination);
            source.start();

        } catch (err) {
            console.error(`Audio test failed: ${err}`);
            setError("Failed to play test audio. Check the console for more details.");
        } finally {
            setIsProcessing(false);
        }
    };

    const isLoading = isProcessing && !isRecording;

    return (
        <div className="h-full flex flex-col max-w-3xl mx-auto">
             <header>
                <h1 className="text-3xl font-bold text-slate-900 dark:text-white">AI Tutor</h1>
                <p className="text-slate-500 dark:text-slate-400 mt-1">Ask me anything about your study material. Use your voice for a real conversation!</p>
            </header>

            {error && <div className="mt-4 p-3 text-center text-red-600 bg-red-100 dark:text-red-300 dark:bg-red-900/40 rounded-lg">{error}</div>}

            <div ref={chatContainerRef} className="flex-1 my-6 p-4 bg-white dark:bg-slate-800 rounded-xl shadow-inner overflow-y-auto space-y-4">
                {messages.length === 0 && !isRecording && !isLoading && !isModelResponding && (
                     <div className="flex flex-col items-center justify-center h-full text-center text-slate-500 dark:text-slate-400">
                        <ChatBubbleLeftRightIcon className="w-16 h-16 mb-4" />
                        <h2 className="text-xl font-semibold text-slate-700 dark:text-slate-300">Start a Conversation</h2>
                        <p className="max-w-xs mt-1">
                            Type your question in the box below or press the microphone to start a voice chat.
                        </p>
                    </div>
                )}
                {messages.map((msg, index) => (
                     <div key={index} className={`flex items-end gap-2 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                        {msg.sender === 'model' && <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">AI</div>}
                        <div className={`max-w-xs md:max-w-md lg:max-w-lg p-3 rounded-2xl ${msg.sender === 'user' ? 'bg-blue-500 text-white rounded-br-none' : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-bl-none'}`}>
                            <p className="whitespace-pre-wrap">{msg.text}</p>
                        </div>
                     </div>
                ))}
                {isModelResponding && (
                     <div className="flex items-end gap-2 justify-start">
                        <div className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">AI</div>
                        <div className="max-w-xs md:max-w-md lg:max-w-lg p-3 rounded-2xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-bl-none">
                            <p>{liveModelTranscript}<span className="inline-block w-1 h-4 bg-slate-600 dark:bg-slate-300 ml-1 animate-pulse"></span></p>
                        </div>
                     </div>
                )}
                 {(isRecording || isLoading) && (
                    <div className="p-2 text-center text-slate-500 dark:text-slate-400 min-h-[2.5rem] italic flex justify-center items-center">
                        {isLoading ? (
                            <><SpinnerIcon className="w-5 h-5 mr-2 animate-spin" /><span>Connecting...</span></>
                        ) : (
                            <span>{liveUserTranscript || 'Listening...'}</span>
                        )}
                    </div>
                )}
            </div>
            
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-md flex items-center gap-2 md:gap-4 mt-auto">
                <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                    placeholder="Type a message or use the mic"
                    className="flex-1 bg-slate-100 dark:bg-slate-700 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={isRecording || isLoading}
                />
                 <button 
                    onClick={handleTestAudioOutput} 
                    className="p-3 rounded-full text-slate-500 hover:text-indigo-500 transition disabled:text-slate-400 disabled:cursor-not-allowed"
                    title="Test Audio Output"
                    disabled={isRecording || isLoading}
                 >
                   <SpeakerWaveIcon />
                </button>
                 <button 
                    onClick={handleVoiceToggle} 
                    className={`p-3 rounded-full text-white transition ${isRecording ? 'bg-red-500 hover:bg-red-600 animate-pulse' : 'bg-green-500 hover:bg-green-600'} ${isLoading ? 'bg-slate-400 cursor-not-allowed' : ''}`}
                    title={isRecording ? 'End voice conversation' : 'Start voice conversation'}
                    disabled={isLoading}
                 >
                    {isLoading ? <SpinnerIcon className="animate-spin" /> : <MicrophoneIcon />}
                </button>
                <button onClick={handleSendMessage} className="p-3 bg-blue-500 text-white rounded-full hover:bg-blue-600 transition" disabled={isRecording || isLoading}>
                    <PaperAirplaneIcon />
                </button>
            </div>
        </div>
    );
};

export default Tutor;
