
import React, { useEffect, useState } from 'react';
import { UserProfile, CsvRow, Attempt, LearningStep, LearningMethod } from '../types';
import { analyzeConceptUnderstanding, generateLearningGuide } from '../services/geminiService';
import Button from './common/Button';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';

interface Page6ResultReportProps {
  userProfile: UserProfile;
  selections: {
    unit?: string;
    goal?: CsvRow;
    learningSteps?: LearningStep[];
  };
  attempts: Attempt[];
  initialAnalysis?: string;
  initialGuide?: string;
  onRestart: () => void;
  onStartTeaching: (goal: CsvRow, steps: LearningStep[]) => void;
}

const parseMarkdown = (text: string | null | undefined): string => {
    if (!text) return "";
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/### (.*)/g, '<h3 class="text-xl font-bold my-4 text-slate-700">$1</h3>')
        .replace(/---/g, '<hr class="my-6 border-slate-200" />')
        .replace(/\n/g, '<br />');
};

const Page6ResultReport: React.FC<Page6ResultReportProps> = ({ userProfile, selections, attempts, initialAnalysis, initialGuide, onRestart, onStartTeaching }) => {
  const [analysis, setAnalysis] = useState<string | null>(initialAnalysis || null);
  const [guide, setGuide] = useState<string | null>(initialGuide || null);
  const [isLoading, setIsLoading] = useState(!initialAnalysis || !initialGuide);

  useEffect(() => {
    // If initial data is provided, do not fetch again
    if (initialAnalysis && initialGuide) {
        setIsLoading(false);
        return;
    }

    const generateReport = async () => {
      setIsLoading(true);
      try {
        const [analysisResult, guideResult] = await Promise.all([
          analyzeConceptUnderstanding(selections.learningSteps || [], attempts),
          userProfile.pattern !== '[학습패턴몰라요]' ? generateLearningGuide(userProfile.name, userProfile.pattern, attempts) : Promise.resolve('학습 패턴을 선택하지 않아 맞춤 가이드를 제공할 수 없습니다.')
        ]);
        setAnalysis(analysisResult);
        setGuide(guideResult);
      } catch (error) {
        console.error("Error generating report:", error);
        setAnalysis("리포트 생성 중 오류가 발생했습니다.");
        setGuide("가이드 생성 중 오류가 발생했습니다.");
      } finally {
        setIsLoading(false);
      }
    };
    
    generateReport();
  }, [userProfile.name, userProfile.pattern, selections.learningSteps, attempts, initialAnalysis, initialGuide]);
  
  const saveFullReport = () => {
    const element = document.getElementById('report-content');
    if (!element) return;

    window.scrollTo(0, 0);

    // @ts-ignore
    if (typeof window !== 'undefined' && window.html2pdf) {
        const opt = {
            margin:       10,
            filename:     `개념학습 분석 리포트_${selections.goal?.성취번호}_${userProfile.name}.pdf`,
            image:        { type: 'jpeg', quality: 1.0 },
            html2canvas:  { 
                scale: 2, 
                useCORS: true, 
                logging: false,
                scrollY: 0,
                windowWidth: document.documentElement.offsetWidth
            },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
            pagebreak:    { mode: ['avoid-all', 'css', 'legacy'] }
        };
        // @ts-ignore
        window.html2pdf().set(opt).from(element).save();
    } else {
        alert("PDF 생성 기능을 로드하지 못했습니다. 잠시 후 다시 시도해주세요.");
    }
  };
  
  const handleTeachAI = () => {
      if (selections.goal && selections.learningSteps) {
          onStartTeaching(selections.goal, selections.learningSteps);
      } else {
          alert("학습 목표 정보가 부족하여 실행할 수 없습니다.");
      }
  };

  const handleCopyUnderstanding = async () => {
      if (!selections.goal) return;
      
      const goalId = selections.goal.성취번호;
      const scores: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      
      // Populate scores from attempts. Use the latest attempt for a specific step if multiple exist.
      attempts.forEach(att => {
          if (att.step?.step && att.step.step >= 1 && att.step.step <= 5) {
              scores[att.step.step] = att.understandingLevel || 0;
          }
      });

      // Format string: "성취번호: 01-01, 단계1: 50, 단계2: 75, ..."
      const parts = [1, 2, 3, 4, 5].map(step => `단계${step}: ${scores[step]}`);
      const textToCopy = `성취번호: ${goalId}, ${parts.join(', ')}`;
      
      try {
          await navigator.clipboard.writeText(textToCopy);
          alert(`클립보드에 복사되었습니다!\n\n${textToCopy}\n\n다른 앱에 붙여넣기(Ctrl+V) 하세요.`);
      } catch (err) {
          console.error('Failed to copy: ', err);
          alert("복사에 실패했습니다.");
      }
  };

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <Card className="!p-0 overflow-hidden border border-slate-200">
        {isLoading ? (
          <div className="p-12"><LoadingSpinner message="AI가 맞춤형 리포트와 가이드를 생성하고 있습니다..." /></div>
        ) : (
          <>
            <div id="report-content" className="p-8 sm:p-12 bg-white">
                <h1 className="text-3xl font-extrabold text-indigo-700 text-center mb-10 pb-4 border-b-4 border-indigo-100">학습 결과 리포트</h1>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex justify-between items-center">
                        <span className="text-slate-500 font-medium">이름</span>
                        <span className="text-slate-800 font-bold">{userProfile.name}</span>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex justify-between items-center">
                        <span className="text-slate-500 font-medium">학습패턴</span>
                        <span className="text-indigo-600 font-bold">{userProfile.pattern.split(']')[0].substring(1)}</span>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex justify-between items-center">
                        <span className="text-slate-500 font-medium">학년과목</span>
                        <span className="text-slate-800 font-bold">{selections.goal?.['학년과목']}</span>
                    </div>
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex justify-between items-center">
                        <span className="text-slate-500 font-medium">학습단원</span>
                        <span className="text-slate-800 font-bold">{selections.unit || selections.goal?.단원}</span>
                    </div>
                </div>
                
                <div className="bg-indigo-50 p-5 rounded-xl border border-indigo-100 mb-10">
                    <span className="text-indigo-400 text-xs font-bold uppercase tracking-wider block mb-1">Learning Goal</span>
                    <h2 className="text-xl font-bold text-indigo-900">{selections.goal?.목표}</h2>
                </div>

                <div className="space-y-12">
                    <section>
                        <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center">
                            <span className="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center mr-3 text-sm">01</span>
                            개념 이해 분석
                        </h2>
                        <div className="prose max-w-none p-6 bg-slate-50 rounded-2xl text-slate-700 border border-slate-100 shadow-sm" dangerouslySetInnerHTML={{ __html: parseMarkdown(analysis) }}></div>
                    </section>

                    <section>
                        <h2 className="text-2xl font-bold text-indigo-600 mb-6 flex items-center">
                            <span className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-lg flex items-center justify-center mr-3 text-sm">02</span>
                            다음 학습을 위한 Guide
                        </h2>
                        <div className="prose max-w-none p-8 bg-blue-50/50 rounded-2xl text-slate-700 border border-blue-100 shadow-sm relative overflow-hidden" style={{ minHeight: '300px' }}>
                            {/* Decorative background icon */}
                            <div className="absolute -right-4 -bottom-4 opacity-5 pointer-events-none">
                                <svg width="200" height="200" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                                </svg>
                            </div>
                            <div className="relative z-10" dangerouslySetInnerHTML={{ __html: parseMarkdown(guide) }}></div>
                        </div>
                    </section>
                </div>
            </div>

            <div className="p-8 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row justify-center items-center gap-4 flex-wrap">
              <Button onClick={onRestart} variant="ghost" className="hover:bg-slate-200">처음으로 돌아가기</Button>
              <Button onClick={handleTeachAI} variant="secondary" className="bg-emerald-600 hover:bg-emerald-700 shadow-md">AI에게 가르치기</Button>
              <Button onClick={saveFullReport} className="bg-indigo-600 hover:bg-indigo-700 shadow-md">리포트 다운로드 (PDF)</Button>
              <Button onClick={handleCopyUnderstanding} className="bg-amber-500 hover:bg-amber-600 text-white shadow-md">개념 이해도 📋</Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
};

export default Page6ResultReport;
