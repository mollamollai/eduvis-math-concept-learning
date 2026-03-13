
export enum LearningPattern {
    ACTIVITY = "[활동패턴]핵심개념 중심으로 간결하게 설명",
    SINCERITY = "[성실패턴]관련 개념을 구체적으로 자세하게 설명",
    RELATIONSHIP = "[관계패턴]핵심 개념과 주변 개념을 구분해서 쉽고 친절하게 설명",
    LOGIC = "[논리패턴]개념과 원리를 중심으로 논리적인 설명",
    UNKNOWN = "[학습패턴몰라요]",
}

export enum LearningMethod {
    GRADE_SUBJECT = "학년 과목",
    DOMAIN = "영역",
    INPUT = "입력",
}

export interface UserProfile {
    name: string;
    pattern: LearningPattern;
    method: LearningMethod;
}

export interface CsvRow {
    '학년과목': string;
    '영역': string;
    '단원': string;
    '성취번호': string;
    '목표': string;
    '단계1': string;
    '단계2': string;
    '단계3': string;
    '단계4': string;
    '단계5': string;
    '수준A': string;
    '수준B': string;
    '수준C': string;
    '수준D': string;
    '수준E': string;
}

export interface LearningStep {
    step: number;
    concept: string;
}

export type ProblemLevel = 'A' | 'B' | 'C' | 'D' | 'E';

export interface Question {
    concept: string;
    level: ProblemLevel;
    questionText: string;
    options: string[];
    correctAnswer: string;
}

export interface Attempt {
    step: LearningStep;
    level: ProblemLevel;
    question: Question;
    userAnswer: string;
    isCorrect: boolean;
    understandingLevel?: number; // 0, 20, 40, 60, 80, 100
    userQuestions?: { question: string; answer: string }[]; // History of questions in this step
    feedback?: 'understood' | 'concept_issue' | 'level_issue';
    explanation?: string; 
    feedbackText?: string; 
}
