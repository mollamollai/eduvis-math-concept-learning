import React from 'react';
import Button from './Button';
import LoadingSpinner from './LoadingSpinner';

interface AIQuestionBoxProps {
    userQuestion: string;
    onUserQuestionChange: (value: string) => void;
    onAsk: () => void;
    isAsking: boolean;
    aiAnswer: string;
    placeholder: string;
}

const parseMarkdown = (text: string | null | undefined): string => {
    if (!text) return "";
    return text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/### (.*)/g, '<h3 class="text-lg font-bold mb-2">$1</h3>')
        .replace(/\n/g, '<br />');
};


const AIQuestionBox: React.FC<AIQuestionBoxProps> = ({
    userQuestion,
    onUserQuestionChange,
    onAsk,
    isAsking,
    aiAnswer,
    placeholder
}) => {
    return (
        <div className="mt-6 border-t pt-4">
            <h4 className="text-md font-bold mb-2 text-slate-700">AI튜터에게 물어보기 💬</h4>
            <div className="flex flex-col sm:flex-row gap-2">
                <input
                    type="text"
                    value={userQuestion}
                    onChange={(e) => onUserQuestionChange(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !isAsking && userQuestion.trim()) onAsk(); }}
                    placeholder={placeholder}
                    className="flex-grow px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500"
                    disabled={isAsking}
                />
                <Button onClick={onAsk} disabled={isAsking || !userQuestion.trim()} className="sm:w-auto w-full">
                    {isAsking ? '답변 중...' : '질문 전송'}
                </Button>
            </div>
            {isAsking && <LoadingSpinner message="AI가 답변을 생각하고 있어요..." />}
            {aiAnswer && !isAsking && (
                <div className="mt-4 p-3 bg-indigo-50 rounded-lg prose max-w-none text-slate-800" dangerouslySetInnerHTML={{ __html: parseMarkdown(aiAnswer) }}>
                </div>
            )}
        </div>
    );
};

export default AIQuestionBox;
