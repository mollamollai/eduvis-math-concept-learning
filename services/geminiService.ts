
import { GoogleGenAI, Type } from "@google/genai";
import { CsvRow, LearningStep, ProblemLevel, Question, Attempt, LearningPattern, UserProfile } from '../types';
import { patterns as learningPatterns } from './learningPatterns';
import { getAllData } from "./dataService";

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const parseJsonSafely = <T,>(text: string, fallback: T): T => {
    try {
        const cleanedText = text.replace(/```json\n?|```/g, '').trim();
        return JSON.parse(cleanedText) as T;
    } catch (error) {
        console.error("Failed to parse JSON:", text, error);
        return fallback;
    }
}

export const findClosestGoal = async (inputText: string): Promise<CsvRow | null> => {
    const allData = getAllData();
    const goalsList = allData.map(row => `ID: ${row.성취번호}, 목표: ${row.목표}`).join('\n');
    const prompt = `Find most relevant goal ID for: "${inputText}". List:\n${goalsList}\nOnly return ID.`;
    try {
        const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
        const bestId = response.text.trim();
        return allData.find(row => row.성취번호 === bestId) || null;
    } catch (error) { return null; }
};

export const generateGoalSummary = async (goal: string, steps: LearningStep[], userName: string): Promise<string> => {
    const prompt = `Middle/High school math tutor intro for "${userName}" about "${goal}". Steps:\n${steps.map(s => s.concept).join(', ')}. Korean, 5-8 sentences, friendly, no LaTeX.`;
    try {
        const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
        return response.text;
    } catch (e) { return "학습을 시작해봅시다!"; }
};

export const generateProblem = async (
    params: { step: number, concept: string, goal: string, level: ProblemLevel, pattern: LearningPattern },
    previous: string[]
): Promise<{ explanation: string; question: Omit<Question, 'concept' | 'level'> }> => {
    const patternKey = params.pattern.match(/\[(.*?)\]/)?.[1] || "알 수 없는 패턴";
    const patternInfo = learningPatterns[patternKey as keyof typeof learningPatterns];
    
    const prompt = `
당신은 대한민국 최고의 수학 튜터입니다. 

### 🚨 [가장 중요한 명령] 🚨
지금 설명해야 할 구체적인 학습 단계는 **"${params.concept}"**입니다. 
전체 대단원 목표인 "${params.goal}" 중에서 오직 **"${params.concept}"**의 내용에만 집중해서 설명하세요.
**절대로** 다른 단원의 개념(예: 피타고라스 정리, 이차함수 등)을 가져와서 설명하거나 문제를 만들지 마세요. 

### 1. 학습자 패턴 맞춤 가이드:
- **현재 학습자의 패턴**: ${patternKey}
- **핵심 성향**: ${patternInfo?.disposition}
- **이 학습자를 위한 구체적인 설명 레시피**: ${JSON.stringify(patternInfo?.knowledgeLearningRecipes)}

### 2. 개념 설명 (explanation) 생성 지침 (가독성 필수 준수):
**다음 마크다운 형식을 엄격하게 지켜서 가독성이 뛰어난 설명을 작성하세요.**

1. **소주제 분리**: 전체 설명을 내용의 흐름에 따라 **3~4개의 명확한 문단**으로 나누고, 각 문단 앞에 **"### [소주제 제목]"**을 붙이세요.
2. **줄바꿈 필수**: 
   - 소주제 제목 위에는 반드시 **두 번의 줄바꿈(\n\n)**을 넣어 시각적 간격을 주세요.
   - 문단 사이에도 **두 번의 줄바꿈(\n\n)**을 넣어 여백을 확보하세요.
   - **절대** 긴 글을 줄바꿈 없이 빽빽하게 나열하지 마세요.
3. **핵심 강조**: 중요한 개념, 용어, 핵심 문장은 **"**굵게**"** 표시하세요. (예: **핵심 개념**)
4. **패턴 반영**: 
   - **활동패턴**: 비유와 함께 **결론과 핵심 방법** 위주로 짧고 강력하게 전달.
   - **성실패턴**: 단계별 절차와 규칙을 **1, 2, 3 번호를 매겨 매우 꼼꼼하게** 설명.
   - **관계패턴**: 개념 간의 연결 고리를 **친절한 대화체**로 풀어서 이전 지식과 연결.
   - **논리패턴**: 원리와 근거를 중심으로 **추론적이고 논리적인 체계**를 갖춰 설명.
5. **수식**: LaTeX($...$) 대신 유니코드 기호(x², ×, √, π, ÷, ≤, ≥, ≠ 등)만 사용하세요.

**[출력 예시 - 형식을 꼭 따르세요]**
### [첫 번째 핵심]
첫 번째 설명입니다. 여기서 **중요한 점**은 이것입니다.

### [두 번째 핵심]
두 번째 설명입니다. 줄바꿈을 통해 읽기 편하게 작성합니다.

### 3. 문제 생성 (question) 가이드:
- 난이도 수준: ${params.level}
- **반드시 "${params.concept}"**에서 설명한 내용을 확인하는 6지 선다형 문제를 만드세요.
- **🚨 [매우 중요] 보기 구성 규칙 🚨**:
  1. 각 보기의 내용은 서로 명확히 구분되어야 하며, 절대로 중복된 내용이나 의미가 같은 보기가 나오지 않도록 엄격하게 작성하세요.
  2. 6개의 보기 중 하나는 반드시 정답이어야 합니다.
  3. **보기 중 마지막 보기(예: 6번)는 반드시 "잘 모르겠음 (도움이 필요해요)"로 설정하세요.** (즉, 실제 개념 관련 보기는 5개, 마지막 1개는 "잘 모르겠음" 입니다.)

출력은 반드시 다음 JSON 형식이어야 합니다:
{
  "explanation": "### [제목] ... \n\n ...",
  "questionText": "문제 내용",
  "options": ["보기1", "보기2", "보기3", "보기4", "보기5", "잘 모르겠음 (도움이 필요해요)"],
  "correctAnswer": "정답인 보기의 정확한 텍스트"
}
`;
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
             responseMimeType: 'application/json',
             responseSchema: {
                 type: Type.OBJECT,
                 properties: {
                     explanation: { type: Type.STRING },
                     questionText: { type: Type.STRING },
                     options: { type: Type.ARRAY, items: { type: Type.STRING }},
                     correctAnswer: { type: Type.STRING }
                 },
                 required: ['explanation', 'questionText', 'options', 'correctAnswer']
             }
        }
    });
    const parsed = parseJsonSafely(response.text, { explanation: '', questionText: '', options: [], correctAnswer: '' });
    
    const conceptOptions = parsed.options.filter(opt => !opt.includes("잘 모르겠음") && !opt.includes("도움이 필요해요"));
    if (!conceptOptions.includes(parsed.correctAnswer) && !parsed.correctAnswer.includes("잘 모르겠음")) {
        conceptOptions.push(parsed.correctAnswer);
    }
    
    const uniqueOptions = Array.from(new Set(conceptOptions)).slice(0, 5);
    const shuffledOptions = uniqueOptions.sort(() => Math.random() - 0.5);
    shuffledOptions.push("잘 모르겠음 (도움이 필요해요)");

    return { explanation: parsed.explanation, question: { questionText: parsed.questionText, options: shuffledOptions, correctAnswer: parsed.correctAnswer } };
};

export const generateQuestionBasedOnUnderstanding = async (
    params: { concept: string, goal: string, level: ProblemLevel, understandingLevel: number },
    explanation: string
): Promise<Omit<Question, 'concept' | 'level'>> => {
    let difficultyInstruction = "";
    if (params.understandingLevel <= 50) {
        difficultyInstruction = "학습자의 이해도가 50% 이하입니다. 개념의 가장 기초적이고 기본적인 내용을 묻는 쉬운 문제를 출제하세요.";
    } else if (params.understandingLevel >= 75) {
        difficultyInstruction = "학습자의 이해도가 75% 이상입니다. 개념에 대해 조금 더 깊이 있게 생각할 수 있는 응용 또는 심화 문제를 출제하세요.";
    } else {
        difficultyInstruction = "학습자의 이해도가 보통 수준입니다. 개념을 적절히 이해했는지 확인하는 일반적인 수준의 문제를 출제하세요.";
    }

    const prompt = `
당신은 대한민국 최고의 수학 튜터입니다.
이전에 학습자에게 다음 개념을 설명했습니다:
[개념 설명 시작]
${explanation}
[개념 설명 끝]

### 문제 생성 가이드:
- 목표: "${params.goal}" 중 "${params.concept}"에 대한 이해도 확인
- 난이도 수준: ${params.level}
- **이해도 기반 난이도 조절**: ${difficultyInstruction}
- **반드시 6지 선다형 문제**를 만드세요.
- **🚨 [매우 중요] 보기 구성 규칙 🚨**:
  1. 각 보기의 내용은 서로 명확히 구분되어야 하며, 절대로 중복된 내용이나 의미가 같은 보기가 나오지 않도록 엄격하게 작성하세요.
  2. 6개의 보기 중 하나는 반드시 정답이어야 합니다.
  3. **보기 중 마지막 보기(예: 6번)는 반드시 "잘 모르겠음 (도움이 필요해요)"로 설정하세요.** (즉, 실제 개념 관련 보기는 5개, 마지막 1개는 "잘 모르겠음" 입니다.)

출력은 반드시 다음 JSON 형식이어야 합니다:
{
  "questionText": "문제 내용",
  "options": ["보기1", "보기2", "보기3", "보기4", "보기5", "잘 모르겠음 (도움이 필요해요)"],
  "correctAnswer": "정답인 보기의 정확한 텍스트"
}
`;
    const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
             responseMimeType: 'application/json',
             responseSchema: {
                 type: Type.OBJECT,
                 properties: {
                     questionText: { type: Type.STRING },
                     options: { type: Type.ARRAY, items: { type: Type.STRING }},
                     correctAnswer: { type: Type.STRING }
                 },
                 required: ['questionText', 'options', 'correctAnswer']
             }
        }
    });
    const parsed = parseJsonSafely(response.text, { questionText: '', options: [], correctAnswer: '' });
    
    const conceptOptions = parsed.options.filter(opt => !opt.includes("잘 모르겠음") && !opt.includes("도움이 필요해요"));
    if (!conceptOptions.includes(parsed.correctAnswer) && !parsed.correctAnswer.includes("잘 모르겠음")) {
        conceptOptions.push(parsed.correctAnswer);
    }
    
    const uniqueOptions = Array.from(new Set(conceptOptions)).slice(0, 5);
    const shuffledOptions = uniqueOptions.sort(() => Math.random() - 0.5);
    shuffledOptions.push("잘 모르겠음 (도움이 필요해요)");

    return { questionText: parsed.questionText, options: shuffledOptions, correctAnswer: parsed.correctAnswer };
};

export const generateAnswerFeedback = async (attempt: { question: Question; userAnswer: string; isCorrect: boolean }): Promise<string> => {
    const prompt = `Provide step-by-step solution for: ${attempt.question.questionText}. Student answered ${attempt.userAnswer}. Correct: ${attempt.isCorrect}. Korean, supportive, no LaTeX. Use emojis.`;
    const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
    return response.text;
};

export const analyzeConceptUnderstanding = async (steps: LearningStep[], attempts: Attempt[]): Promise<string> => {
    const historyData = attempts.map(a => ({
        step: a.step.concept,
        selfCheckScore: a.understandingLevel,
        isCorrect: a.isCorrect,
        questionsAsked: a.userQuestions?.map(q => q.question)
    }));
    
    const prompt = `
        AI Math Learning Analyst Report.
        Review this student's history: ${JSON.stringify(historyData)}
        1. Summarize strengths based on problem solving and high self-check scores.
        2. Identify weaknesses where self-check was low or questions were asked.
        3. Mention specific questions the user asked to show you listened.
        4. Give detailed next steps. 
        Korean, Markdown, no LaTeX. Friendly.
    `;
    const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
    return response.text;
};

export const generateLearningGuide = async (name: string, pattern: LearningPattern, attempts: Attempt[]): Promise<string> => {
    const patternKey = pattern.match(/\[(.*?)\]/)?.[1] || "알 수 없는 패턴";
    const patternData = learningPatterns[patternKey as keyof typeof learningPatterns];
    const correctCount = attempts.filter(a => a.isCorrect).length;
    const totalCount = attempts.length;

    const prompt = `
    You are a professional learning consultant. Create a highly personalized "Next Step Learning Guide" in Korean for a student.
    
    **Student Info:**
    - Name: ${name}
    - Learning Pattern: ${patternKey}
    - Pattern Characteristics: ${patternData?.disposition || "열심히 공부하는 학생"}
    - Score: ${totalCount} problems total, ${correctCount} correct.

    **Structure Your Response Exactly Like This (Markdown):**
    1. **Greeting:** "{name}님, 오늘 학습하느라 정말 고생 많으셨습니다!"
    2. **Performance Summary & Psychological Coaching:** 
       - Summarize the score (e.g., "오늘 세션에서 ${totalCount}문제 중 ${correctCount}문제를 맞혔습니다.").
       - Provide pattern-specific encouragement. (e.g., If score is low for a Logic pattern, say it's a chance to trigger intellectual curiosity).
    3. **Solution Header:** "🔍 ${patternKey}을 위한 맞춤 솔루션"
    4. **3 Detailed Solutions:**
       - Each solution should have a numbered bold title.
       - A detailed explanation of why this matters for their pattern.
       - A bullet point starting with "**Action:**" providing a concrete task.
    5. **Divider:** "---"
    6. **Closing:** A warm, motivational closing addressing the student by name.

    **Constraints:**
    - Use Markdown.
    - NO LaTeX.
    - Korean language only.
    - Be professional yet warm (Tutor persona).
    `;

    const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
    return response.text;
};

export const askQuestionAboutConcept = async (topic: string, context: string, userQuestion: string): Promise<string> => {
    const prompt = `
    수학 튜터입니다. 주제: ${topic}. 
    문맥: ${context}. 
    학습자 질문: ${userQuestion}. 
    
    지침:
    1. 학습자가 어렵다고 하면 **더 쉬운 비유와 예시**를 들어 설명하세요.
    2. 문맥에 포함된 **학습 패턴**에 맞춰 답변의 스타일을 조절하세요.
    3. 문단을 나누고 이모티콘을 사용하여 친근하게 답하세요.
    4. LaTeX를 쓰지 말고 유니코드를 사용하세요. 한글로 작성하세요.
    `;
    const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt });
    return response.text;
};

export const interactWithTeachAI = async (u: UserProfile, g: CsvRow, h: string[], i: string, step?: number, maxSteps?: number): Promise<{ text: string; isFinished: boolean }> => {
    // Current step concept (User is currently explaining this)
    // @ts-ignore
    const currentConcept = step ? g[`단계${step}`] : "기초 개념";
    
    // Next step concept (AI should guide towards this after user is done with current)
    // @ts-ignore
    const nextConcept = step && step < maxSteps ? g[`단계${step + 1}`] : null;

    const prompt = `
    **역할(Persona):** 당신은 사용자의 **'수학 실력이 뛰어난 친절한 친구'**입니다.
    **목표:** 사용자가 학습 목표 "${g.목표}"를 완벽하게 이해하고 설명할 수 있도록 돕는 것입니다. 
    **진행 방식:** 총 ${maxSteps}단계에 걸쳐 기초부터 심화까지 점진적으로 대화를 이끌어가야 합니다.

    **현재 상황:**
    - 현재 단계: ${step}/${maxSteps}
    - 사용자가 설명해야 할 핵심 개념: **"${currentConcept}"**
    - (완료 후) 다음 단계 예고: "${nextConcept || '마무리'}"
    - 이전 대화: ${h.join('|')}
    - 사용자 입력: "${i}"

    **행동 지침 (반드시 준수):**
    1. **친구 같은 대화체(반말/존댓말 혼용 가능하되 친근하게):** 딱딱한 선생님이 아니라, 같이 공부하는 친구처럼 반응하세요. (예: "오, 맞아! 정확해.", "음, 그 부분은 조금 헷갈릴 수 있어.")
    2. **적극적인 피드백 및 오류 수정:** 
       - 사용자의 설명이 맞다면 칭찬하고, 부족한 부분이 있다면 **구체적인 질문**을 던져서 스스로 깨닫게 유도하세요.
       - 설명에 **오류**가 있다면, "그렇게 생각할 수도 있는데, 사실은 ~이 아닐까?" 하는 식으로 부드럽게 바로잡아 주세요.
    3. **단계별 심화 유도:**
       - 사용자가 현재 단계(${currentConcept})를 잘 설명했다면, 자연스럽게 다음 단계(${nextConcept})에 대한 질문을 던져서 사고를 확장시키세요.
       - 예: "그럼 이걸 이용해서 ${nextConcept}은 어떻게 설명할 수 있을까?"
    4. **진행 상태 관리:**
       - 사용자의 설명이 충분치 않다면 다음 단계로 넘어가지 말고 **추가 질문**을 하세요.
       - 마지막 단계(${maxSteps})까지 완료했다면, 전체 내용을 요약하며 칭찬하고 'isFinished'를 true로 설정하세요.

    **출력 형식:**
    반드시 다음 JSON 형식으로만 출력하세요.
    {
      "text": "친구에게 건네는 피드백 및 다음 질문 (한국어)",
      "isFinished": boolean
    }
    `;
    
    try {
        const response = await ai.models.generateContent({ 
            model: 'gemini-3-flash-preview', 
            contents: prompt, 
            config: { responseMimeType: 'application/json' } 
        });
        return parseJsonSafely(response.text, { text: "으음, 잘 이해가 안 가. 다시 설명해줄래? 🤔", isFinished: false });
    } catch (error) {
        console.error("Teach AI Error:", error);
        return { text: "미안, 잠깐 딴생각했어. 다시 말해줘!", isFinished: false };
    }
};

export const analyzeTeachingSession = async (g: CsvRow, h: string[]): Promise<{ conceptExplanation: string, analysis: string, guide: string }> => {
    const prompt = `Analyze "Teach AI" session for "${g.목표}". History: ${h.join('|')}. JSON {conceptExplanation, analysis, guide}. Korean, no LaTeX.`;
    const response = await ai.models.generateContent({ model: 'gemini-3-flash-preview', contents: prompt, config: { responseMimeType: 'application/json' } });
    return parseJsonSafely(response.text, { conceptExplanation: '', analysis: '', guide: '' });
};
