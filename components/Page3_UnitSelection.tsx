
import React, { useState, useMemo } from 'react';
import { getUnits } from '../services/dataService';
import Button from './common/Button';
import Card from './common/Card';

interface Page3UnitSelectionProps {
  selections: { gradeSubject?: string; domain?: string };
  onNext: (unit: string) => void;
  onBack: () => void;
}

const Page3UnitSelection: React.FC<Page3UnitSelectionProps> = ({ selections, onNext, onBack }) => {
  const [selectedUnit, setSelectedUnit] = useState('');
  
  const units = useMemo(() => {
    return getUnits(selections);
  }, [selections]);

  const handleNext = () => {
    if (!selectedUnit) {
      alert('단원을 선택해주세요.');
      return;
    }
    onNext(selectedUnit);
  };

  return (
    <div className="container mx-auto p-4 max-w-2xl">
      <Card>
        <h2 className="text-xl font-bold text-slate-800 mb-4">단원 설정</h2>
        <p className="text-slate-600 mb-4">
          학습할 단원을 선택해주세요. 
          <span className="font-semibold text-indigo-600 ml-2">
            {selections.gradeSubject || selections.domain}
          </span>
        </p>

        <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
            {units.map(unit => (
                <div key={unit}>
                    <input
                        type="radio"
                        id={unit}
                        name="unit"
                        value={unit}
                        checked={selectedUnit === unit}
                        onChange={() => setSelectedUnit(unit)}
                        className="sr-only"
                    />
                    <label
                        htmlFor={unit}
                        className={`block w-full text-left px-4 py-3 rounded-md border cursor-pointer transition-colors duration-200 ${
                          selectedUnit === unit
                                ? 'bg-indigo-100 text-indigo-800 border-indigo-400 ring-2 ring-indigo-300'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-indigo-50'
                        }`}
                    >
                        {unit}
                    </label>
                </div>
            ))}
        </div>

        <div className="flex justify-between mt-8">
          <Button onClick={onBack} variant="ghost">이전</Button>
          <Button onClick={handleNext}>다음</Button>
        </div>
      </Card>
    </div>
  );
};

export default Page3UnitSelection;
