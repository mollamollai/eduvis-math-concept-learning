import { ProblemLevel } from '../types';

const problemLevels: ProblemLevel[] = ['E', 'D', 'C', 'B', 'A'];

interface GetNextProblemStateParams {
  currentStepIndex: number;
  currentLevelIndex: number;
  isCorrect: boolean;
  totalSteps: number;
}

/**
 * Calculates the next step and level based on the user's answer.
 */
export const getNextProblemState = ({
  currentStepIndex,
  currentLevelIndex,
  isCorrect,
  totalSteps
}: GetNextProblemStateParams): { stepIndex: number; levelIndex: number } => {
  let nextStepIndex = currentStepIndex;
  let nextLevelIndex = currentLevelIndex;

  if (isCorrect) {
    // On correct answer, advance both concept and level
    nextStepIndex = Math.min(totalSteps - 1, currentStepIndex + 1);
    nextLevelIndex = Math.min(problemLevels.length - 1, currentLevelIndex + 1);
  } else {
    // On incorrect answer, advance the step but lower the level.
    nextStepIndex = Math.min(totalSteps - 1, currentStepIndex + 1);
    nextLevelIndex = Math.max(0, currentLevelIndex - 1);
  }
  
  nextStepIndex = Math.max(0, nextStepIndex);
  
  return { stepIndex: nextStepIndex, levelIndex: nextLevelIndex };
};

interface CheckEndConditionParams {
    stepIndex: number;
    levelIndex: number;
    totalSteps: number;
    questionCount: number;
    maxQuestions: number;
}
/**
 * Checks if the learning session should end based on multiple conditions.
 */
export const checkEndCondition = ({
    stepIndex,
    levelIndex,
    totalSteps,
    questionCount,
    maxQuestions,
}: CheckEndConditionParams): boolean => {
    // Condition 1: Exceeded max question count
    if (questionCount >= maxQuestions) {
        console.log("Ending session: Max questions reached.");
        return true;
    }
    
    // Condition 2: Mastered the final concept at the highest level
    const isLastStep = stepIndex >= totalSteps - 1;
    const isMaxLevel = levelIndex >= problemLevels.length - 1;
    if (isLastStep && isMaxLevel) {
        console.log("Ending session: Mastered final concept at max level.");
        return true;
    }

    // Condition 3: Reached the final concept but at the lowest level
    const isMinLevel = levelIndex <= 0;
    if (isLastStep && isMinLevel) {
        console.log("Ending session: Reached final concept at min level.");
        return true;
    }

    return false;
};