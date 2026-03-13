
import React, { useState } from 'react';
import { UserProfile, LearningPattern, LearningMethod } from '../types';
import Button from './common/Button';
import Card from './common/Card';

interface Page1WelcomeProps {
  onStart: (profile: UserProfile) => void;
}

const Page1Welcome: React.FC<Page1WelcomeProps> = ({ onStart }) => {
  const [name, setName] = useState('');
  const [pattern, setPattern] = useState<LearningPattern>(LearningPattern.ACTIVITY);
  const [method, setMethod] = useState<LearningMethod>(LearningMethod.GRADE_SUBJECT);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onStart({ name, pattern, method });
    } else {
      alert('이름을 입력해주세요.');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-100 to-indigo-200">
      <Card className="w-full max-w-lg">
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-800">수학 개념 학습</h1>
          <p className="mt-2 text-slate-500">AI와 함께 수학 개념을 정확하게 이해해보세요.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-slate-700 mb-1">이름</label>
            <input
              type="text"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="이름을 입력하세요"
              required
            />
          </div>
          <div>
            <label htmlFor="pattern" className="block text-sm font-medium text-slate-700 mb-1">학습 패턴</label>
            <select
              id="pattern"
              value={pattern}
              onChange={(e) => setPattern(e.target.value as LearningPattern)}
              className="w-full px-4 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white"
            >
              {Object.values(LearningPattern).map(p => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">학습 목표</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.values(LearningMethod).map(m => (
                <div key={m}>
                  <input
                    type="radio"
                    id={m}
                    name="method"
                    value={m}
                    checked={method === m}
                    onChange={() => setMethod(m)}
                    className="sr-only"
                  />
                  <label
                    htmlFor={m}
                    className={`block w-full text-center px-4 py-3 rounded-md border cursor-pointer transition-colors duration-200 ${
                      method === m
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-indigo-50'
                    }`}
                  >
                    {m}
                  </label>
                </div>
              ))}
            </div>
          </div>
          <Button type="submit" className="w-full !mt-8" variant="secondary">
            학습 시작하기
          </Button>
        </form>
      </Card>
    </div>
  );
};

export default Page1Welcome;
