
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { CsvRow, LearningStep, ProblemLevel, Attempt, Question, UserProfile } from '../types';
import { generateProblem, generateAnswerFeedback, askQuestionAboutConcept, analyzeConceptUnderstanding, generateLearningGuide, generateGoalSummary, generateQuestionBasedOnUnderstanding } from '../services/geminiService';
import { getNextProblemState } from '../services/learningFlowService';
import { getSummaryById } from '../services/dataService';
import Button from './common/Button';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';
import AIQuestionBox from './common/AIQuestionBox';

const problemLevels: ProblemLevel[] = ['E', 'D', 'C', 'B', 'A'];

const parseMarkdown = (text: string | null | undefined): string => {
    if (!text) return "";
    let processed = text;
    
    // Ensure headings have sufficient spacing if not present
    processed = processed.replace(/([^\n])\s*###/g, '$1\n\n###');

    return processed
        .replace(/\*\*(.*?)\*\*/g, '<strong class="text-indigo-700 font-extrabold">$1</strong>')
        .replace(/###\s*(.*)/g, '<h3 class="text-lg font-extrabold mt-8 mb-3 text-slate-800 border-l-4 border-indigo-400 pl-3 leading-snug">$1</h3>')
        .replace(/\n\n/g, '<div class="h-6"></div>') // Explicit height for paragraph separation
        .replace(/\n/g, '<br />');
};

interface Page5LearningSessionProps {
  userProfile: UserProfile;
  goal: CsvRow;
  learningSteps: LearningStep[];
  onEnd: (finalAttempts: Attempt[], report?: { analysis: string; guide: string }) => void;
  onBack: () => void;
}

const Page5LearningSession: React.FC<Page5LearningSessionProps> = ({ userProfile, goal, learningSteps, onEnd, onBack }) => {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [currentAttemptIndex, setCurrentAttemptIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isPreloading, setIsPreloading] = useState(false);
  const [isSessionEnding, setIsSessionEnding] = useState(false);
  const [nextProblemAttempt, setNextProblemAttempt] = useState<Attempt | null>(null);
  const [isWaitingForNextProblem, setIsWaitingForNextProblem] = useState(false);
  
  const [showQuestion, setShowQuestion] = useState(false);
  const [isGeneratingQuestion, setIsGeneratingQuestion] = useState(false);
  const [understandingScore, setUnderstandingScore] = useState<number>(50);

  const [isReportGenerating, setIsReportGenerating] = useState(false);
  const [generatedReport, setGeneratedReport] = useState<{ analysis: string; guide: string } | null>(null);
  const [introSummary, setIntroSummary] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState(true);
  
  const [isFirstProblemReady, setIsFirstProblemReady] = useState(false);

  const [userQuestion, setUserQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [isAsking, setIsAsking] = useState(false);

  const isMounted = useRef(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  
  const maxQuestions = learningSteps.length * 3;
  const currentAttempt = attempts[currentAttemptIndex];
  const isShowingFeedback = !!currentAttempt?.userAnswer;

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  useEffect(() => {
    const initialize = async () => {
        const localSummary = getSummaryById(goal.성취번호);
        if (localSummary) {
            setIntroSummary(localSummary);
        } else {
            generateGoalSummary(goal.목표, learningSteps, userProfile.name).then(s => {
                if (isMounted.current) setIntroSummary(s);
            });
        }

        const firstStep = learningSteps[0];
        if (!firstStep) return onBack();
        
        try {
            const { explanation, question } = await generateProblem(
                { 
                    step: firstStep.step, 
                    concept: firstStep.concept, 
                    goal: goal.목표, 
                    level: 'C',
                    pattern: userProfile.pattern
                },
                []
            );
            const firstAttempt: Attempt = {
                step: firstStep,
                level: 'C',
                explanation,
                question: { concept: firstStep.concept, level: 'C', ...question },
                userAnswer: '',
                isCorrect: false,
                userQuestions: [],
                understandingLevel: 50
            };
            if(isMounted.current) {
                setAttempts([firstAttempt]);
                setIsFirstProblemReady(true);
                setIsLoading(false);
            }
        } catch (error) { 
            console.error("Background loading failed:", error);
            if (isMounted.current) setIsLoading(false);
        }
    };
    initialize();
  }, [learningSteps, goal, userProfile.name, userProfile.pattern, onBack]);

  const handleStartRealLearning = () => {
    if (isFirstProblemReady) {
        setShowIntro(false);
    } else {
        setIsLoading(true);
        setShowIntro(false);
    }
  };

  const handleUnderstandingCheck = (score: number) => {
    setUnderstandingScore(score);
    setAttempts(prev => {
        const next = [...prev];
        if (next[currentAttemptIndex]) {
            next[currentAttemptIndex].understandingLevel = score;
        }
        return next;
    });
  };

  const handleShowQuestion = async () => {
      if (!currentAttempt) return;
      setIsGeneratingQuestion(true);
      try {
          const newQuestion = await generateQuestionBasedOnUnderstanding({
              concept: currentAttempt.step.concept,
              goal: goal.목표,
              level: currentAttempt.level,
              understandingLevel: understandingScore
          }, currentAttempt.explanation);
          
          setAttempts(prev => {
              const next = [...prev];
              next[currentAttemptIndex].question = { ...next[currentAttemptIndex].question, ...newQuestion };
              return next;
          });
          setShowQuestion(true);
          setTimeout(() => {
              bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 100);
      } catch (error) {
          console.error("Failed to generate question:", error);
          alert("문제를 생성하는 중 오류가 발생했습니다. 다시 시도해주세요.");
      } finally {
          setIsGeneratingQuestion(false);
      }
  };

  const handleAnswerSubmit = async (answer: string) => {
    if (!currentAttempt || currentAttempt.userAnswer) return;

    setIsLoading(true);
    const isCorrect = answer === currentAttempt.question.correctAnswer;
    
    setAttempts(prev => {
        const next = [...prev];
        next[currentAttemptIndex] = { 
            ...next[currentAttemptIndex], 
            userAnswer: answer, 
            isCorrect,
            feedback: isCorrect ? 'understood' : 'concept_issue'
        };
        return next;
    });

    try {
        const feedbackText = await generateAnswerFeedback({
            question: currentAttempt.question,
            userAnswer: answer,
            isCorrect
        });
        if (isMounted.current) {
            setAttempts(prev => {
                const next = [...prev];
                next[currentAttemptIndex].feedbackText = feedbackText;
                return next;
            });
        }
    } catch (err) {
        if (isMounted.current) {
            setAttempts(prev => {
                const next = [...prev];
                next[currentAttemptIndex].feedbackText = "피드백을 생성하지 못했습니다. 다음 단계로 넘어가주세요.";
                return next;
            });
        }
    } finally {
        if (isMounted.current) setIsLoading(false);
    }
  };

  // Preload Next Problem Logic
  useEffect(() => {
    const preloadNext = async () => {
        if (isShowingFeedback && currentAttemptIndex === attempts.length - 1 && !nextProblemAttempt && !isPreloading && !isSessionEnding) {
            // End condition check removed from here to allow continuing if user wants, 
            // but checkEndCondition might set isSessionEnding. 
            // Logic moved to checkEndCondition usage below.

            const currentStepIdx = learningSteps.findIndex(s => s.step === currentAttempt.step.step);
            
            if (currentStepIdx >= learningSteps.length - 1) {
                setIsSessionEnding(true);
                return;
            }

            const { stepIndex, levelIndex } = getNextProblemState({
                currentStepIndex: currentStepIdx,
                currentLevelIndex: problemLevels.indexOf(currentAttempt.level),
                isCorrect: currentAttempt.isCorrect,
                totalSteps: learningSteps.length
            });

            setIsPreloading(true);
            try {
                const nextData = await generateProblem(
                    { 
                        step: learningSteps[stepIndex].step, 
                        concept: learningSteps[stepIndex].concept, 
                        goal: goal.목표, 
                        level: problemLevels[levelIndex],
                        pattern: userProfile.pattern
                    },
                    attempts.map(a => a.question.questionText)
                );
                const next = {
                    step: learningSteps[stepIndex],
                    level: problemLevels[levelIndex],
                    explanation: nextData.explanation,
                    question: { concept: learningSteps[stepIndex].concept, level: problemLevels[levelIndex], ...nextData.question },
                    userAnswer: '',
                    isCorrect: false,
                    userQuestions: [],
                    understandingLevel: 50
                };
                if(isMounted.current) setNextProblemAttempt(next);
            } catch (e) { console.error(e); }
            finally { if(isMounted.current) setIsPreloading(false); }
        }
    };
    preloadNext();
  }, [attempts, isShowingFeedback, currentAttemptIndex, nextProblemAttempt, isPreloading, isSessionEnding, userProfile.pattern, goal.목표, learningSteps, maxQuestions]);

  // Effect to handle auto-advance when data becomes available while waiting
  useEffect(() => {
      if (isWaitingForNextProblem && nextProblemAttempt) {
          setAttempts(prev => [...prev, nextProblemAttempt]);
          setCurrentAttemptIndex(prev => prev + 1);
          setNextProblemAttempt(null);
          setShowQuestion(false);
          setUnderstandingScore(50);
          setIsWaitingForNextProblem(false);
          setUserQuestion('');
          setAiAnswer('');
      }
  }, [isWaitingForNextProblem, nextProblemAttempt]);

  const handleContinue = () => {
    if (isSessionEnding) return handleEndLearning();
    
    // If not ready, show loader and wait for useEffect to pick it up
    if (!nextProblemAttempt) { 
        setIsWaitingForNextProblem(true); 
        return; 
    }

    setAttempts(prev => [...prev, nextProblemAttempt]);
    setCurrentAttemptIndex(prev => prev + 1);
    setNextProblemAttempt(null);
    setShowQuestion(false);
    setUnderstandingScore(50);
    setIsWaitingForNextProblem(false);
    setUserQuestion('');
    setAiAnswer('');
  };

  const handleGoBackStep = () => {
    if (currentAttemptIndex > 0) {
      setCurrentAttemptIndex(prev => prev - 1);
      setShowQuestion(!!attempts[currentAttemptIndex - 1].userAnswer);
      setUnderstandingScore(attempts[currentAttemptIndex - 1].understandingLevel || 50);
      setAiAnswer('');
      setUserQuestion('');
    }
  };

  const handleEndLearning = async () => {
    setIsReportGenerating(true);
    try {
        const [analysis, guide] = await Promise.all([
            analyzeConceptUnderstanding(learningSteps, attempts),
            generateLearningGuide(userProfile.name, userProfile.pattern, attempts)
        ]);
        onEnd(attempts, { analysis, guide });
    } catch (error) {
        console.error("Error generating report:", error);
        onEnd(attempts);
    } finally {
        setIsReportGenerating(false);
    }
  };

  const handleAskQuestion = async () => {
    const q = userQuestion.trim();
    if (!q || isAsking) return;
    
    const ansMatch = q.match(/^(?:답|정답)\s*[:\s]\s*(.*)/i);
    if (ansMatch && !showQuestion) {
        alert("이해도를 먼저 체크한 후 '문제로 확인하기' 버튼을 눌러 문제를 풀어주세요.");
        return;
    } else if (ansMatch && showQuestion && !isShowingFeedback) {
        handleAnswerSubmit(ansMatch[1].trim());
        setUserQuestion('');
        return;
    }

    setIsAsking(true);
    const context = `[Pattern: ${userProfile.pattern}]\n[Current Explanation]: ${currentAttempt.explanation}\n[Previous History]: ${JSON.stringify(currentAttempt.userQuestions)}`;
    try {
        const answer = await askQuestionAboutConcept(currentAttempt.step.concept, context, q);
        if (isMounted.current) {
            setAiAnswer(answer);
            setAttempts(prev => {
                const next = [...prev];
                next[currentAttemptIndex].userQuestions?.push({ question: q, answer });
                return next;
            });
        }
    } finally { if(isMounted.current) { setIsAsking(false); setUserQuestion(''); } }
  };

  if (isReportGenerating) {
      return (
          <div className="min-h-[60vh] flex items-center justify-center">
              <LoadingSpinner messages={["지금까지의 학습 내용을 분석하고 있어요...", "맞춤형 학습 리포트를 생성 중입니다.", "조금만 기다려주세요!"]} />
          </div>
      );
  }

  if (showIntro) {
      return (
          <div className="container mx-auto p-4 max-w-2xl">
              <Card>
                  <h2 className="text-lg font-bold text-slate-800 mb-6 text-center">미리보는 오늘의 학습 🎯</h2>
                  {introSummary ? (
                      <>
                        <div className="bg-indigo-50 p-6 rounded-xl border border-indigo-100 mb-6 prose max-w-none text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {introSummary}
                        </div>
                        <div className="flex flex-col items-center gap-4">
                            <Button onClick={handleStartRealLearning} className="w-full py-2 text-sm font-bold">
                                {isFirstProblemReady ? "이해했어요! 학습 시작 🚀" : "준비 중입니다... ⏳"}
                            </Button>
                            {!isFirstProblemReady && <p className="text-sm text-slate-400 animate-pulse">AI가 맞춤형 설명을 준비하고 있어요.</p>}
                        </div>
                      </>
                  ) : (
                      <LoadingSpinner message="학습 개요를 불러오고 있습니다..." />
                  )}
              </Card>
          </div>
      );
  }

  if (isLoading && !currentAttempt) return <div className="p-4"><LoadingSpinner messages={["개념 설명을 준비 중입니다...", "이해를 도울 예시와 비유를 가져오고 있어요."]} /></div>;

  return (
    <div className="container mx-auto p-4 max-w-4xl pb-32">
      <div className="mb-6 px-2">
        <div className="flex items-center gap-2 mb-1 text-indigo-600 font-bold tracking-tight">
             <span className="bg-indigo-600 text-white px-2 py-0.5 rounded text-xs">STEP {currentAttempt.step.step}</span>
             <span className="text-lg">/ {learningSteps.length}</span>
        </div>
        <h2 className="text-xl font-extrabold text-slate-800">{currentAttempt.step.concept}</h2>
        <p className="text-slate-500 mt-1">{goal.목표}</p>
      </div>

      <div className="space-y-10">
        {/* Stage 1: Explanation */}
        <Card className="border-l-8 border-indigo-500 shadow-md !p-8 sm:!p-10">
            <h3 className="text-lg font-black mb-6 text-indigo-800 flex items-center">
                <span className="mr-3 bg-indigo-100 p-2 rounded-lg">💡</span> 개념 학습하기
            </h3>
            <div className="max-w-none text-slate-800 leading-relaxed text-base space-y-3" dangerouslySetInnerHTML={{ __html: parseMarkdown(currentAttempt.explanation) }} />
        </Card>

        {/* Stage 2: Understanding Check & Q&A */}
        {!showQuestion && (
            <Card className="bg-white border-2 border-slate-100 shadow-xl !p-8">
                <h4 className="font-extrabold text-base text-slate-800 mb-8 flex items-center">
                    <span className="mr-3 bg-slate-100 p-2 rounded-lg">🤔</span> 현재 나의 이해도는 어떤가요?
                </h4>
                <div className="flex flex-col gap-6">
                    <div className="px-2">
                        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
                            <div className="flex-grow w-full">
                                <input 
                                    type="range" min="0" max="100" step="25" 
                                    value={understandingScore} 
                                    onChange={(e) => handleUnderstandingCheck(parseInt(e.target.value))}
                                    className="w-full h-2 bg-indigo-100 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                                />
                                <div className="flex justify-between text-xs text-slate-500 mt-2 font-bold px-1">
                                    <span className="flex flex-col items-center"><span>0%</span></span>
                                    <span className="flex flex-col items-center"><span>25%</span></span>
                                    <span className="flex flex-col items-center"><span>50%</span></span>
                                    <span className="flex flex-col items-center"><span>75%</span></span>
                                    <span className="flex flex-col items-center"><span>100%</span></span>
                                </div>
                            </div>
                            <div className="flex-shrink-0 mt-4 sm:mt-0">
                                <span className="inline-block bg-indigo-50 text-indigo-700 px-5 py-2 rounded-full font-black text-lg border border-indigo-100 whitespace-nowrap">
                                    {understandingScore}% 이해함!
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="mt-2 pt-6 border-t border-slate-100">
                        <AIQuestionBox
                            userQuestion={userQuestion}
                            onUserQuestionChange={setUserQuestion}
                            onAsk={handleAskQuestion}
                            isAsking={isAsking}
                            aiAnswer={aiAnswer}
                            placeholder="설명이 어렵나요? 질문해주시면 쉽게 다시 설명해드려요!"
                        />
                    </div>

                    <div className="flex justify-center mt-4">
                        <Button onClick={handleShowQuestion} disabled={isGeneratingQuestion} className="bg-indigo-600 hover:bg-indigo-700 px-8 py-2 shadow-lg scale-105 rounded-xl text-sm font-bold">
                             {isGeneratingQuestion ? "맞춤형 문제 생성 중... ⏳" : "문제로 이해 확인하기 📝"}
                        </Button>
                    </div>
                </div>
            </Card>
        )}

        {/* Stage 3: The Question */}
        {showQuestion && (
            <div className="animate-in fade-in slide-in-from-bottom-6 duration-700">
                <Card className="border-l-8 border-emerald-500 shadow-md !p-8 sm:!p-10">
                    <h3 className="text-lg font-black mb-6 text-emerald-800 flex items-center">
                        <span className="mr-3 bg-emerald-100 p-2 rounded-lg">✍️</span> 확인 문제
                    </h3>
                    <div className="text-base leading-relaxed mb-8 text-slate-800 font-medium" dangerouslySetInnerHTML={{ __html: parseMarkdown(currentAttempt.question.questionText)}} />
                    
                    {!isShowingFeedback ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {currentAttempt.question.options.map((opt, i) => (
                                <Button key={i} variant="ghost" className="!text-left !px-6 !py-5 border-2 border-slate-100 hover:border-emerald-300 hover:bg-emerald-50 shadow-sm rounded-xl transition-all" onClick={() => handleAnswerSubmit(opt)}>
                                    <span className="inline-block w-8 h-8 bg-slate-100 text-slate-600 rounded-lg text-center leading-8 font-bold mr-3">{String.fromCharCode(65 + i)}</span>
                                    <span className="text-slate-700 font-bold" dangerouslySetInnerHTML={{__html: parseMarkdown(opt) }}></span>
                                </Button>
                            ))}
                        </div>
                    ) : (
                        <div className={`p-8 rounded-2xl ${currentAttempt.isCorrect ? 'bg-green-50 border-2 border-green-200' : 'bg-red-50 border-2 border-red-200'}`}>
                            <div className="flex items-center gap-3 mb-6">
                                <span className={`text-3xl ${currentAttempt.isCorrect ? 'text-green-600' : 'text-red-600'}`}>
                                    {currentAttempt.isCorrect ? '✅' : '❌'}
                                </span>
                                <h4 className={`text-xl font-black ${currentAttempt.isCorrect ? 'text-green-700' : 'text-red-700'}`}>
                                    {currentAttempt.isCorrect ? '훌륭합니다! 정답이에요. ✨' : '조금 더 공부가 필요할 것 같아요.'}
                                </h4>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4 mb-8">
                                <div className="bg-white/60 p-4 rounded-xl">
                                    <p className="text-xs text-slate-500 font-bold uppercase mb-1">나의 선택</p>
                                    <p className="text-base font-bold text-slate-800">{currentAttempt.userAnswer}</p>
                                </div>
                                <div className="bg-white/60 p-4 rounded-xl">
                                    <p className="text-xs text-slate-500 font-bold uppercase mb-1">정답</p>
                                    <p className="text-base font-bold text-emerald-700">{currentAttempt.question.correctAnswer}</p>
                                </div>
                            </div>

                            {isLoading ? <LoadingSpinner message="해설을 가져오는 중..." /> : (
                                <div className="animate-in fade-in slide-in-from-top-2 duration-500">
                                    <div className="bg-white/80 p-6 rounded-2xl border border-slate-100">
                                        <h5 className="font-black text-slate-800 mb-3 flex items-center gap-2">
                                            <span className="text-indigo-500">🔍</span> 해설 보기
                                        </h5>
                                        <div className="prose max-w-none text-slate-700 leading-relaxed font-medium text-base" dangerouslySetInnerHTML={{ __html: parseMarkdown(currentAttempt.feedbackText) }} />
                                    </div>
                                    {isWaitingForNextProblem ? (
                                        <div className="mt-10">
                                            <LoadingSpinner message="다음 단계 설명을 불러오고 있습니다... 잠시만 기다려주세요!" />
                                        </div>
                                    ) : (
                                        <div className="mt-10 flex justify-center" ref={bottomRef}>
                                            <Button onClick={handleContinue} className="px-10 py-2 text-sm font-bold rounded-xl shadow-lg hover:scale-105 transition-transform">
                                                {isSessionEnding ? '학습 결과 리포트 보기 📊' : '다음 단계로 가기 🚀'}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </Card>
            </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-xl border-t border-slate-200 p-5 shadow-2xl z-20">
        <div className="container mx-auto max-w-4xl flex flex-col sm:flex-row justify-between items-center gap-4">
            <div className="flex gap-3 w-full sm:w-auto">
                <Button 
                    variant="ghost" 
                    onClick={handleGoBackStep} 
                    disabled={currentAttemptIndex === 0}
                    className="flex-1 sm:flex-initial border-2 border-slate-100 py-2 px-4 text-sm font-bold rounded-xl"
                >
                    ⬅️ 이전 단계
                </Button>
                <Button 
                    variant="ghost" 
                    onClick={handleEndLearning}
                    className="flex-1 sm:flex-initial text-rose-600 hover:bg-rose-50 border-2 border-rose-100 py-2 px-4 text-sm font-black rounded-xl"
                >
                    🛑 학습 종료
                </Button>
            </div>
            
            <div className="flex items-center gap-4 bg-slate-100/50 px-5 py-2.5 rounded-2xl border border-slate-100">
                <div className="flex flex-col items-end">
                    <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Progress</span>
                    <span className="text-indigo-600 font-black text-sm">{currentAttemptIndex + 1} / {learningSteps.length} Steps</span>
                </div>
                <div className="w-32 sm:w-48 h-3 bg-slate-200 rounded-full overflow-hidden shadow-inner">
                    <div className="h-full bg-gradient-to-r from-indigo-400 to-indigo-600 transition-all duration-700 ease-out shadow-sm" style={{ width: `${((currentAttemptIndex + 1)/learningSteps.length)*100}%` }}></div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Page5LearningSession;
