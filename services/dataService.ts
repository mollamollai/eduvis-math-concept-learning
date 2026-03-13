
import { CsvRow } from '../types';
import { CONCEPT_STEPS_CSV, PERFORMANCE_LEVELS_CSV } from './database';
import { GOAL_SUMMARIES_DB } from './summaryDatabase';

let mergedData: CsvRow[] | null = null;

function parseCsv(csvString: string): Record<string, string>[] {
  const lines = csvString.trim().split(/\r?\n/);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map(h => h.trim());

  const dataRows = lines.slice(1).map((line, lineIndex) => {
    if (!line.trim()) return null;

    const values: string[] = [];
    let currentVal = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"' && line[i + 1] === '"') {
        currentVal += '"';
        i++;
      } else if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        values.push(currentVal);
        currentVal = '';
      } else {
        currentVal += char;
      }
    }
    values.push(currentVal);

    if (values.length !== headers.length) {
        return null;
    }

    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = (values[index] || '').trim().replace(/^"|"$/g, '').replace(/""/g, '"');
    });
    return row;
  });

  return dataRows.filter((row): row is Record<string, string> => row !== null);
}


function getMergedData(): CsvRow[] {
  if (mergedData) {
    return mergedData;
  }

  const conceptStepsData = parseCsv(CONCEPT_STEPS_CSV);
  const performanceLevelsData = parseCsv(PERFORMANCE_LEVELS_CSV);

  const performanceMap = new Map<string, Record<string, string>>();
  performanceLevelsData.forEach(row => {
    if (row['성취번호']) {
      performanceMap.set(row['성취번호'], row);
    }
  });

  const combinedData: CsvRow[] = conceptStepsData.map(conceptRow => {
    const performanceRow = performanceMap.get(conceptRow['성취번호']);
    const emptyPerformance = { '수준A': '', '수준B': '', '수준C': '', '수준D': '', '수준E': '' };
    
    const combined: Partial<CsvRow> = {
      ...emptyPerformance,
      ...performanceRow,
      ...conceptRow,
    };

    return combined as CsvRow;
  });

  mergedData = combinedData;
  return mergedData;
}


export const getAllData = (): CsvRow[] => {
    return getMergedData();
}

export const getUniqueGradeSubjects = (): string[] => {
  const data = getMergedData();
  const unique = new Set(data.map(item => item['학년과목']));
  return Array.from(unique);
};

export const getUniqueDomains = (): string[] => {
  const data = getMergedData();
  const unique = new Set(data.map(item => item['영역']));
  return Array.from(unique);
};

export const getUnits = (selections: { gradeSubject?: string; domain?: string }): string[] => {
  const data = getMergedData();
  let filtered = data;
  if (selections.gradeSubject) {
    filtered = data.filter(row => row['학년과목'] === selections.gradeSubject);
  } else if (selections.domain) {
    filtered = data.filter(row => row['영역'] === selections.domain);
  }
  const unique = new Set(filtered.map(item => item['단원']));
  return Array.from(unique);
};

export const getGoals = (selections: { gradeSubject?: string; domain?: string; unit?: string }): CsvRow[] => {
  const data = getMergedData();
  return data.filter(row => 
    (!selections.gradeSubject || row['학년과목'] === selections.gradeSubject) &&
    (!selections.domain || row['영역'] === selections.domain) &&
    (!selections.unit || row['단원'] === selections.unit)
  );
};

/**
 * Retrieves a pre-generated summary for a specific goal ID.
 * If not found in the DB, it can return null to trigger dynamic generation.
 */
export const getSummaryById = (id: string): string | null => {
  return GOAL_SUMMARIES_DB[id] || null;
};
