
import React, { useState, useEffect, useRef } from 'react';
import { UserProfile, CsvRow } from '../types';
import { interactWithTeachAI, analyzeTeachingSession } from '../services/geminiService';
import Button from './common/Button';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';

interface Page7TeachSessionProps {
    userProfile: UserProfile;
    goal: CsvRow;
    onBack: () => void;
    onGoToResult?: () => void; // Keep optionally for compatibility
    onRestart: () => void;
}

interface Message {
    role: 'ai' | 'user';
    text: string;
}

const parseMarkdown = (text: string | null | undefined): string => {
    if (!text) return "";
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/### (.*)/g, '<h3 class="text-xl font-bold my-4 text-slate-700">$1</h3>')
        .replace(/\n/g, '<br />');
};

const Page7TeachSession: React.FC<Page7TeachSessionProps> = ({ userProfile, goal, onBack, onRestart }) => {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isSessionEnded, setIsSessionEnded] = useState(false);
    const [turnCount, setTurnCount] = useState(0);
    const [reportData, setReportData] = useState<{ conceptExplanation: string, analysis: string, guide: string } | null>(null);

    const scrollRef = useRef<HTMLDivElement>(null);
    const maxSteps = 5;

    // Initial Greeting
    useEffect(() => {
        const initChat = async () => {
            setIsLoading(true);
            try {
                // Initial prompt empty context to trigger start
                // Pass 0 or 1 as step to initialize properly
                const response = await interactWithTeachAI(
                    userProfile,
                    goal,
                    [],
                    'start',
                    1, 
                    maxSteps
                );
                setMessages([{ role: 'ai', text: response.text }]);
                setTurnCount(1); // Start at step 1
            } catch (error) {
                console.error("Failed to start teach session:", error);
                // Fallback message utilizing current goal Step 1 concept if available
                // @ts-ignore
                const firstStep = goal.단계1 || "기초 개념";
                setMessages([{ role: 'ai', text: `안녕 ${userProfile.name}! 👋\n오늘 공부한 "${goal.목표}" 내용을 네가 나한테 설명해주면, 내가 잘 이해했는지 확인하고 도와줄게.\n\n먼저 가장 기초가 되는 **"${firstStep}"**부터 설명해줄래?` }]);
                setTurnCount(1);
            } finally {
                setIsLoading(false);
            }
        };
        initChat();
    }, [userProfile, goal]);

    // Auto-scroll
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages, isLoading]);

    const handleSendMessage = async () => {
        if (!input.trim() || isLoading) return;

        // Current turn count is actually the current step being discussed.
        const currentStep = turnCount; 
        const userMsg: Message = { role: 'user', text: input };
        setMessages(prev => [...prev, userMsg]);
        setInput('');
        setIsLoading(true);

        const history = messages.map(m => `${m.role === 'user' ? 'Student' : 'AI (Friend)'}: ${m.text}`);

        try {
            const response = await interactWithTeachAI(
                userProfile,
                goal,
                history,
                input,
                currentStep, 
                maxSteps
            );

            setMessages(prev => [...prev, { role: 'ai', text: response.text }]);
            
            // Advance step for next turn
            // Note: In a real advanced scenario, we might only advance if the AI thinks the user understood.
            // But for this flow, we advance the counter to guide the AI to prompt the next step.
            const nextStep = currentStep + 1;
            setTurnCount(nextStep);

            if (currentStep >= maxSteps || response.isFinished) {
                // End session
                handleEndSession(response.text);
            }

        } catch (error) {
            console.error("Error in teach session:", error);
            setMessages(prev => [...prev, { role: 'ai', text: "미안해, 잠깐 딴생각 하느라 못 들었어. 다시 말해줄래? 😅" }]);
            setIsLoading(false);
        } finally {
            if (turnCount < maxSteps) {
                setIsLoading(false);
            }
        }
    };

    const handleEndSession = async (finalAiMessage?: string) => {
        setIsLoading(true);
        
        try {
            const history = messages.map(m => `${m.role === 'user' ? 'Student' : 'AI (Friend)'}: ${m.text}`);
            if (finalAiMessage) history.push(`AI (Friend): ${finalAiMessage}`);
            
            const resultReport = await analyzeTeachingSession(goal, history);
            setReportData(resultReport);
            setIsSessionEnded(true);
        } catch (error) {
            console.error("Error generating report:", error);
            setReportData({ 
                conceptExplanation: "개념 설명을 불러올 수 없습니다.",
                analysis: "리포트 생성 중 오류가 발생했습니다.", 
                guide: "다시 시도해주세요." 
            });
            setIsSessionEnded(true);
        } finally {
            setIsLoading(false);
        }
    };

    if (isSessionEnded && reportData) {
        return (
             <div className="container mx-auto p-4 max-w-4xl">
                <Card>
                    <div id="report-content" className="p-4 bg-white">
                        <h1 className="text-3xl font-extrabold text-slate-800 text-center mb-8">가르치기 결과 리포트</h1>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8 text-sm">
                            <div className="bg-slate-100 p-4 rounded-lg"><strong>이름:</strong> {userProfile.name}</div>
                            <div className="bg-slate-100 p-4 rounded-lg"><strong>학습패턴:</strong> {userProfile.pattern}</div>
                            <div className="bg-slate-100 p-4 rounded-lg"><strong>학년과목:</strong> {goal['학년과목']}</div>
                            <div className="bg-slate-100 p-4 rounded-lg"><strong>학습단원:</strong> {goal.단원}</div>
                        </div>
                        <div className="bg-slate-100 p-4 rounded-lg mb-8"><strong>학습목표:</strong> {goal.목표}</div>

                        <div className="space-y-8">
                            <div>
                                <h2 className="text-2xl font-bold text-indigo-700 mb-4 border-b-2 border-indigo-200 pb-2">AI 선생님의 핵심 개념 정리 📝</h2>
                                <div className="prose max-w-none p-4 bg-yellow-50 rounded-lg text-slate-700 border border-yellow-200" dangerouslySetInnerHTML={{ __html: parseMarkdown(reportData.conceptExplanation) }}></div>
                            </div>

                            <div>
                                <h2 className="text-2xl font-bold text-indigo-700 mb-4 border-b-2 border-indigo-200 pb-2">가르치기 분석</h2>
                                <div className="prose max-w-none p-4 bg-slate-50 rounded-lg text-slate-700" dangerouslySetInnerHTML={{ __html: parseMarkdown(reportData.analysis) }}></div>
                            </div>

                            <div>
                                <h2 className="text-2xl font-bold text-indigo-700 mb-4 border-b-2 border-indigo-200 pb-2">다음 학습을 위한 Guide</h2>
                                <div className="prose max-w-none p-4 bg-blue-50 rounded-lg text-slate-700" dangerouslySetInnerHTML={{ __html: parseMarkdown(reportData.guide) }}></div>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-center mt-8">
                         <Button onClick={onRestart} className="bg-indigo-600 hover:bg-indigo-700">처음으로 돌아가기</Button>
                    </div>
                </Card>
            </div>
        );
    }

    return (
        <div className="container mx-auto p-4 max-w-3xl h-[calc(100vh-100px)] flex flex-col">
            <Card className="flex-grow flex flex-col overflow-hidden !p-0">
                <div className="p-4 bg-indigo-600 text-white flex justify-between items-center shadow-md z-10">
                    <div>
                        <h2 className="font-bold text-lg">AI에게 가르치기 🧑‍🏫</h2>
                        <p className="text-xs text-indigo-200">{goal.단원} - {goal.목표}</p>
                    </div>
                    <div className="text-sm bg-indigo-500 px-3 py-1 rounded-full">
                        {Math.min(turnCount, maxSteps)} / {maxSteps} 단계
                    </div>
                </div>

                <div className="flex-grow overflow-y-auto p-4 space-y-4 bg-slate-50" ref={scrollRef}>
                    {messages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[80%] rounded-2xl px-4 py-3 shadow-sm ${
                                msg.role === 'user' 
                                    ? 'bg-indigo-600 text-white rounded-br-none' 
                                    : 'bg-white text-slate-800 border border-slate-200 rounded-bl-none'
                            }`}>
                                <div dangerouslySetInnerHTML={{ __html: parseMarkdown(msg.text) }} />
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex justify-start">
                             <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-none px-4 py-3 shadow-sm">
                                <div className="flex space-x-2">
                                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                                    <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{animationDelay: '0.4s'}}></div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <div className="p-4 bg-white border-t border-slate-200">
                    <div className="flex gap-2 mb-4">
                        <textarea
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleSendMessage();
                                }
                            }}
                            placeholder={turnCount > maxSteps ? "세션이 종료되었습니다." : "친구에게 개념을 설명해주세요... (Shift+Enter로 줄바꿈)"}
                            className="flex-grow px-4 py-3 border border-slate-300 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none"
                            disabled={isLoading || turnCount > maxSteps}
                            rows={2}
                        />
                        <button 
                            onClick={handleSendMessage}
                            disabled={isLoading || !input.trim() || turnCount > maxSteps}
                            className="bg-indigo-600 text-white rounded-full w-12 h-12 flex items-center justify-center hover:bg-indigo-700 disabled:opacity-50 transition-colors self-end mb-1"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                            </svg>
                        </button>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <div className="flex gap-2">
                            <Button variant="ghost" onClick={onBack} disabled={isLoading} className="border border-slate-200 py-1 px-3">⬅️ 이전 단계로</Button>
                            <Button variant="ghost" onClick={() => handleEndSession()} className="text-rose-600 hover:bg-rose-50 border border-rose-200 py-1 px-3 font-bold" disabled={isLoading}>🛑 가르치기 종료</Button>
                        </div>
                        <div className="text-slate-400 font-medium">Step {Math.min(turnCount, maxSteps)} / {maxSteps}</div>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default Page7TeachSession;
