
import React, { useState, useMemo } from 'react';
import { getGoals } from '../services/dataService';
import { CsvRow, LearningStep } from '../types';
import Button from './common/Button';
import Card from './common/Card';
import LoadingSpinner from './common/LoadingSpinner';

interface Page4GoalSelectionProps {
  selections: { gradeSubject?: string; domain?: string; unit?: string; goal?: CsvRow };
  onNext: (goal: CsvRow, steps: LearningStep[]) => void;
  onStartTeaching: (goal: CsvRow, steps: LearningStep[]) => void;
  onBack: () => void;
}

const Page4GoalSelection: React.FC<Page4GoalSelectionProps> = ({ selections, onNext, onStartTeaching, onBack }) => {
  const [selectedGoalId, setSelectedGoalId] = useState<string | undefined>(selections.goal?.성취번호);
  
  const goals = useMemo(() => {
    if (selections.goal) {
        return [selections.goal]; // From direct input
    }
    return getGoals(selections);
  }, [selections]);

  const getSteps = (selectedGoal: CsvRow): LearningStep[] => {
      const steps: LearningStep[] = [];
      for (let i = 1; i <= 5; i++) {
          const key = `단계${i}` as keyof CsvRow;
          if (Object.prototype.hasOwnProperty.call(selectedGoal, key)) {
              const concept = selectedGoal[key] as string;
              if (typeof concept === 'string' && concept.trim() !== '') {
                  steps.push({ step: i, concept: concept.trim() });
              }
          }
      }
      return steps;
  };

  const handleNext = () => {
    if (!selectedGoalId) {
      alert('목표를 선택해주세요.');
      return;
    }
    const selectedGoal = goals.find(g => g.성취번호 === selectedGoalId);
    if (!selectedGoal) {
      alert('유효하지 않은 목표입니다.');
      return;
    }

    const steps = getSteps(selectedGoal);
    if (steps.length === 0) {
        alert("선택된 목표에 대한 학습 단계를 찾을 수 없습니다.");
        return;
    }

    onNext(selectedGoal, steps);
  };

  const handleTeachAI = () => {
      if (!selectedGoalId) {
          alert('목표를 선택해주세요.');
          return;
      }
      const selectedGoal = goals.find(g => g.성취번호 === selectedGoalId);
      if (!selectedGoal) {
          alert('유효하지 않은 목표입니다.');
          return;
      }
      const steps = getSteps(selectedGoal);
      if (steps.length === 0) {
          alert("선택된 목표에 대한 정보를 찾을 수 없습니다.");
          return;
      }
      onStartTeaching(selectedGoal, steps);
  };

  return (
    <div className="container mx-auto p-4 max-w-2xl">
      <Card>
        <h2 className="text-xl font-bold text-slate-800 mb-4">목표 설정</h2>
         <p className="text-slate-600 mb-4">
          {selections.goal ? "AI가 추천하는 학습 목표입니다. 확인 후 다음 버튼을 눌러주세요." : "학습할 목표를 선택해주세요."}
        </p>
        
        <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
            {goals.map(goal => (
                 <div key={goal.성취번호}>
                    <input
                        type="radio"
                        id={goal.성취번호}
                        name="goal"
                        value={goal.성취번호}
                        checked={selectedGoalId === goal.성취번호}
                        onChange={() => setSelectedGoalId(goal.성취번호)}
                        className="sr-only"
                    />
                    <label
                        htmlFor={goal.성취번호}
                        className={`block w-full text-left px-4 py-3 rounded-md border cursor-pointer transition-colors duration-200 ${
                          selectedGoalId === goal.성취번호
                                ? 'bg-indigo-100 text-indigo-800 border-indigo-400 ring-2 ring-indigo-300'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-indigo-50'
                        }`}
                    >
                        {goal.목표}
                    </label>
                </div>
            ))}
        </div>

        <div className="flex justify-between mt-8">
          <Button onClick={onBack} variant="ghost">이전</Button>
          <div className="flex space-x-2">
            <Button onClick={handleTeachAI} variant="secondary">AI에게 가르치기</Button>
            <Button onClick={handleNext}>학습 시작</Button>
          </div>
        </div>
      </Card>
    </div>
  );
};

export default Page4GoalSelection;
