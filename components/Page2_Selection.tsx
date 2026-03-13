
import React, { useState, useMemo } from 'react';
import { UserProfile, CsvRow } from '../types';
import { getUniqueGradeSubjects, getUniqueDomains } from '../services/dataService';
import { findClosestGoal } from '../services/geminiService';
import Button from './common/Button';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';

interface Page2SelectionProps {
  userProfile: UserProfile;
  onNext: (data: { gradeSubject?: string; domain?: string; goal?: CsvRow }) => void;
  onBack: () => void;
}

const Page2Selection: React.FC<Page2SelectionProps> = ({ userProfile, onNext, onBack }) => {
  const [selectedValue, setSelectedValue] = useState('');
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const gradeSubjects = useMemo(() => getUniqueGradeSubjects(), []);
  const domains = useMemo(() => getUniqueDomains(), []);

  const handleNext = async () => {
    if (userProfile.method === '입력') {
      if (!inputText.trim()) {
        alert('공부하고 싶은 개념이나 목표를 입력해주세요.');
        return;
      }
      setIsLoading(true);
      try {
        const goal = await findClosestGoal(inputText);
        if (goal) {
          onNext({ goal });
        } else {
          alert('관련된 학습 목표를 찾을 수 없습니다. 다른 키워드로 시도해보세요.');
        }
      } catch (error) {
        console.error("Error finding closest goal:", error);
        alert('목표를 찾는 중 오류가 발생했습니다.');
      } finally {
        setIsLoading(false);
      }
    } else {
      if (!selectedValue) {
        alert('항목을 선택해주세요.');
        return;
      }
      if (userProfile.method === '학년 과목') {
        onNext({ gradeSubject: selectedValue });
      } else {
        onNext({ domain: selectedValue });
      }
    }
  };

  const renderContent = () => {
    if (isLoading) {
      return <LoadingSpinner message="AI가 맞춤 목표를 찾고 있습니다..." />;
    }
    switch (userProfile.method) {
      case '학년 과목':
        return (
          <div>
            <h2 className="text-xl font-bold text-slate-800 mb-4">학년/과목 선택</h2>
            <select
              value={selectedValue}
              onChange={(e) => setSelectedValue(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white"
            >
              <option value="">학년/과목을 선택하세요</option>
              {gradeSubjects.map(gs => <option key={gs} value={gs}>{gs}</option>)}
            </select>
          </div>
        );
      case '영역':
        return (
          <div>
            <h2 className="text-xl font-bold text-slate-800 mb-4">영역 선택</h2>
            <select
              value={selectedValue}
              onChange={(e) => setSelectedValue(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white"
            >
              <option value="">영역을 선택하세요</option>
              {domains.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        );
      case '입력':
        return (
          <div>
            <h2 className="text-xl font-bold text-slate-800 mb-4">개념/목표 입력</h2>
            <p className="text-slate-600 mb-3">공부하고 싶은 수학 개념이나 학습 목표를 자유롭게 입력해주세요.</p>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="w-full h-32 px-4 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="예: 이차함수의 최대, 최소 구하기"
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="container mx-auto p-4 max-w-2xl">
      <Card>
        {renderContent()}
        <div className="flex justify-between mt-8">
          <Button onClick={onBack} variant="ghost">이전</Button>
          <Button onClick={handleNext} disabled={isLoading}>다음</Button>
        </div>
      </Card>
    </div>
  );
};

export default Page2Selection;