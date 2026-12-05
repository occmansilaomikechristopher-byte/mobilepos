import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(customParseFormat);

type BiometricEntry = {
    id: string;
    dateTime: string;
    attendanceType: string;
};

const BIOMETRIC_DATE_FORMATS = [
    'YYYY-MM-DD HH:mm:ss',
    'YYYY-MM-DD HH:mm',
    'YYYY-MM-DD H:mm:ss',
    'YYYY-MM-DD H:mm',
    'MM/DD/YYYY HH:mm:ss',
    'MM/DD/YYYY HH:mm',
    'M/D/YYYY H:mm:ss',
    'M/D/YYYY H:mm',
    'MM/DD/YY HH:mm:ss',
    'MM/DD/YY HH:mm',
    'M/D/YY H:mm',
];

export const normalizeBiometricCode = (value: unknown): string =>
    String(value ?? '').replace(/\s/g, '').trim().toLowerCase();

const stripTrailingDotZero = (val: string): string => {
    const trimmed = val.trim();
    if (/^\d+\.0+$/.test(trimmed)) {
        return trimmed.replace(/\.0+$/, '');
    }
    return trimmed;
};

const parseCsvRowsWithMultiline = (text: string): string[][] => {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const next = text[i + 1];

        if (ch === '"') {
            if (inQuotes && next === '"') {
                currentCell += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            currentRow.push(currentCell.trim());
            currentCell = '';
        } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
            if (ch === '\r' && next === '\n') i++;
            currentRow.push(currentCell.trim());
            if (currentRow.some(c => c !== '')) {
                rows.push(currentRow);
            }
            currentRow = [];
            currentCell = '';
        } else {
            currentCell += ch;
        }
    }
    if (currentCell !== '' || currentRow.length > 0) {
        currentRow.push(currentCell.trim());
        if (currentRow.some(c => c !== '')) {
            rows.push(currentRow);
        }
    }
    return rows;
};

export const parseZKTecoRows = (rows: string[][]): BiometricEntry[] => {
    const entries: BiometricEntry[] = [];
    let inLogsSection = false;
    let hasLogsMarker = rows.some(r =>
        r.some(c => c.toLowerCase().includes('attendance logs')),
    );
    let rangeStart: dayjs.Dayjs | null = null;
    let currentId = '';
    let dayColumns: Record<number, number> = {};

    for (const row of rows) {
        const joined = row.join(' ').toLowerCase();

        if (hasLogsMarker && !inLogsSection) {
            if (joined.includes('attendance logs')) {
                inLogsSection = true;
            }
            continue;
        }

        if (
            inLogsSection &&
            (joined.includes('attendance summary') ||
                joined.includes('schedule information'))
        ) {
            break;
        }

        // Extract date range e.g. "2026-12-01 ~ 2026-12-01"
        for (const cell of row) {
            const match = cell.match(/(\d{4}-\d{2}-\d{2})\s*[~-]\s*(\d{4}-\d{2}-\d{2})/);
            if (match) {
                const parsedStart = dayjs(match[1], 'YYYY-MM-DD', true);
                if (parsedStart.isValid()) {
                    rangeStart = parsedStart;
                }
            }
        }

        // Detect employee ID row: e.g. ["ID", "", "1.0", ..., "Name", "", "kenneth de jesus"]
        const idIdx = row.findIndex(c => c.trim().toUpperCase() === 'ID');
        if (idIdx !== -1) {
            let foundId = '';
            for (let k = idIdx + 1; k < row.length; k++) {
                const candidate = row[k].trim();
                if (candidate !== '' && candidate.toUpperCase() !== 'NAME') {
                    foundId = stripTrailingDotZero(candidate);
                    break;
                }
            }
            if (foundId) {
                currentId = foundId;
                dayColumns = {};
                continue;
            }
        }

        if (!currentId || !rangeStart) continue;

        // Detect day-of-month header row: cells like "1.0", "2.0", ..., "31"
        const nonEmptyCells = row
            .map((c, idx) => ({val: stripTrailingDotZero(c), idx}))
            .filter(item => item.val !== '');
        const allAreDays =
            nonEmptyCells.length > 0 &&
            nonEmptyCells.every(item => {
                if (!/^\d{1,2}$/.test(item.val)) return false;
                const num = Number(item.val);
                return num >= 1 && num <= 31;
            });

        if (allAreDays) {
            dayColumns = {};
            for (const item of nonEmptyCells) {
                dayColumns[item.idx] = Number(item.val);
            }
            continue;
        }

        // Extract time punches (e.g. "17:37\n17:41\n17:50") under mapped day columns
        if (Object.keys(dayColumns).length > 0) {
            for (const [colStr, dayNum] of Object.entries(dayColumns)) {
                const colIdx = Number(colStr);
                const cellVal = row[colIdx] || '';
                const timeMatches = cellVal.match(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g);
                if (!timeMatches || timeMatches.length === 0) continue;

                let logDate = rangeStart.date(dayNum);
                if (dayNum < rangeStart.date()) {
                    logDate = rangeStart.add(1, 'month').date(dayNum);
                }
                const datePrefix = logDate.format('YYYY-MM-DD');

                timeMatches.forEach((t, tIdx) => {
                    const normalizedTime =
                        t.length === 4
                            ? `0${t}:00`
                            : t.length === 5
                            ? `${t}:00`
                            : t;
                    const dt = dayjs(
                        `${datePrefix} ${normalizedTime}`,
                        'YYYY-MM-DD HH:mm:ss',
                        true,
                    );
                    if (dt.isValid()) {
                        entries.push({
                            id: currentId,
                            dateTime: dt.format('YYYY-MM-DD HH:mm:ss'),
                            attendanceType: tIdx === 0 ? '0' : '1',
                        });
                    }
                });
            }
        }
    }

    return entries;
};

export const parseBiometricData = (fileContent: string): BiometricEntry[] => {
    const standardEntries = fileContent
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => {
            const delimiter = line.includes('\t') ? '\t' : ',';
            const parts = line
                .split(delimiter)
                .map(part => part.trim().replace(/^"(.*)"$/, '$1').trim());
            if (parts.length < 3) return null;

            const id = stripTrailingDotZero(parts[0]);
            const dateTime = parts[1];
            // Standard biometric exports use column 4 for attendance state;
            // legacy exports use column 3.
            const isStandardDat =
                parts.length >= 4 && ['0', '1'].includes(parts[3]);
            const attendanceType = isStandardDat ? parts[3] : parts[2];
            const parsedDateTime = dayjs(dateTime, BIOMETRIC_DATE_FORMATS, true);

            if (!id || !dateTime || !attendanceType || !parsedDateTime.isValid()) {
                return null;
            }

            return {
                id,
                dateTime: parsedDateTime.format('YYYY-MM-DD HH:mm:ss'),
                attendanceType,
            };
        })
        .filter((entry): entry is BiometricEntry => entry !== null);

    if (standardEntries.length > 0) {
        return standardEntries;
    }

    // Fallback: ZKTeco Attendance Report / Attendance Logs format
    const rows = fileContent.includes('\t')
        ? fileContent
              .split(/\r?\n/)
              .map(l => l.split('\t').map(c => c.trim()))
              .filter(r => r.some(c => c !== ''))
        : parseCsvRowsWithMultiline(fileContent);

    return parseZKTecoRows(rows);
};
