
import React, { useState, useEffect } from 'react';

interface LoadingSpinnerProps {
    message?: string;
    messages?: string[]; // Array of messages to rotate through
    interval?: number;   // Time in ms to switch messages
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ 
    message = "AI가 생각 중입니다...", 
    messages,
    interval = 3000 
}) => {
  const [currentMessage, setCurrentMessage] = useState(messages ? messages[0] : message);

  useEffect(() => {
    if (!messages || messages.length === 0) {
        setCurrentMessage(message);
        return;
    }

    let index = 0;
    const timer = setInterval(() => {
        index = (index + 1) % messages.length;
        setCurrentMessage(messages[index]);
    }, interval);

    return () => clearInterval(timer);
  }, [messages, message, interval]);

  return (
    <div className="flex flex-col items-center justify-center space-y-4 my-8">
      <div className="relative">
        <div className="absolute inset-0 bg-blue-100 rounded-full animate-ping opacity-75"></div>
        <svg className="relative animate-spin h-12 w-12 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      </div>
      <p className="text-lg text-slate-600 font-medium animate-pulse text-center px-4 transition-all duration-500 ease-in-out">
        {currentMessage}
      </p>
    </div>
  );
};

export default LoadingSpinner;
