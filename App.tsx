
import React, { useState, useCallback } from 'react';
import { UserProfile, LearningMethod, CsvRow, LearningStep, Attempt } from './types';
import Page1Welcome from './components/Page1_Welcome';
import Page2Selection from './components/Page2_Selection';
import Page3UnitSelection from './components/Page3_UnitSelection';
import Page4GoalSelection from './components/Page4_GoalSelection';
import Page5LearningSession from './components/Page5_LearningSession';
import Page6ResultReport from './components/Page6_ResultReport';
import Page7TeachSession from './components/Page7_TeachSession';
import Header from './components/Header';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [selections, setSelections] = useState<{
    gradeSubject?: string;
    domain?: string;
    unit?: string;
    goal?: CsvRow;
    learningSteps?: LearningStep[];
  }>({});
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [reportData, setReportData] = useState<{ analysis: string; guide: string } | null>(null);
  
  // State to track where the teaching session was started from
  const [teachSessionOrigin, setTeachSessionOrigin] = useState<number | null>(null);

  const handleStart = (profile: UserProfile) => {
    setUserProfile(profile);
    setCurrentPage(2);
  };

  const handleMethodSelected = useCallback((data: { gradeSubject?: string; domain?: string; goal?: CsvRow }) => {
    setSelections(prev => ({ ...prev, ...data }));
    if (data.goal) { // Direct input path
      setCurrentPage(4);
    } else {
      setCurrentPage(3);
    }
  }, []);

  const handleUnitSelected = useCallback((unit: string) => {
    setSelections(prev => ({ ...prev, unit }));
    setCurrentPage(4);
  }, []);

  const handleGoalSelected = useCallback((goal: CsvRow, steps: LearningStep[]) => {
    setSelections(prev => ({ ...prev, goal, learningSteps: steps }));
    setReportData(null); // Reset report data for new session
    setCurrentPage(5);
  }, []);

  const handleStartTeaching = useCallback((goal: CsvRow, steps: LearningStep[]) => {
      // If triggered from Page 4, set selections. If from Page 6, selections are already set.
      setSelections(prev => ({ ...prev, goal, learningSteps: steps }));
      setTeachSessionOrigin(currentPage);
      setCurrentPage(7);
  }, [currentPage]);
  
  const handleSessionEnd = useCallback((finalAttempts: Attempt[], finalReport?: { analysis: string; guide: string }) => {
    setAttempts(finalAttempts);
    if (finalReport) {
        setReportData(finalReport);
    }
    setCurrentPage(6);
  }, []);

  const handleRestart = () => {
    setUserProfile(null);
    setSelections({});
    setAttempts([]);
    setReportData(null);
    setCurrentPage(1);
  };

  const handleBackToPage1 = useCallback(() => setCurrentPage(1), []);
  const handleBackToPage2 = useCallback(() => setCurrentPage(2), []);
  const handleBackToPage4 = useCallback(() => setCurrentPage(4), []);
  const handleBackFromGoalSelection = useCallback(() => {
    selections.unit ? setCurrentPage(3) : setCurrentPage(2);
  }, [selections.unit]);
  
  const handleBackFromTeachSession = useCallback(() => {
      if (teachSessionOrigin) {
          setCurrentPage(teachSessionOrigin);
      } else {
          setCurrentPage(4);
      }
  }, [teachSessionOrigin]);


  const renderPage = () => {
    switch (currentPage) {
      case 1:
        return <Page1Welcome onStart={handleStart} />;
      case 2:
        if (!userProfile) return <Page1Welcome onStart={handleStart} />;
        return <Page2Selection userProfile={userProfile} onNext={handleMethodSelected} onBack={handleBackToPage1} />;
      case 3:
        if (!userProfile) return <Page1Welcome onStart={handleStart} />;
        return <Page3UnitSelection selections={selections} onNext={handleUnitSelected} onBack={handleBackToPage2} />;
      case 4:
        if (!userProfile) return <Page1Welcome onStart={handleStart} />;
        return <Page4GoalSelection 
            selections={selections} 
            onNext={handleGoalSelected} 
            onStartTeaching={handleStartTeaching}
            onBack={handleBackFromGoalSelection} 
        />;
      case 5:
        if (!userProfile || !selections.goal || !selections.learningSteps) return <Page1Welcome onStart={handleStart} />;
        return (
            <Page5LearningSession 
                userProfile={userProfile}
                goal={selections.goal} 
                learningSteps={selections.learningSteps} 
                onEnd={handleSessionEnd} 
                onBack={handleBackToPage4} 
            />
        );
      case 6:
        if (!userProfile || !selections.goal) return <Page1Welcome onStart={handleStart} />;
        return (
            <Page6ResultReport 
                userProfile={userProfile} 
                selections={selections} 
                attempts={attempts} 
                initialAnalysis={reportData?.analysis}
                initialGuide={reportData?.guide}
                onRestart={handleRestart} 
                onStartTeaching={handleStartTeaching}
            />
        );
      case 7:
        if (!userProfile || !selections.goal) return <Page1Welcome onStart={handleStart} />;
        return (
            <Page7TeachSession
                userProfile={userProfile}
                goal={selections.goal}
                onBack={handleBackFromTeachSession}
                onRestart={handleRestart}
            />
        );
      default:
        return <Page1Welcome onStart={handleStart} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {userProfile && currentPage > 1 && <Header userProfile={userProfile} />}
      <main className={`transition-opacity duration-500 ease-in-out ${currentPage > 1 ? 'pt-20' : ''}`}>
        {renderPage()}
      </main>
    </div>
  );
};

export default App;
