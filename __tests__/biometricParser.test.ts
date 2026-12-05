import {normalizeBiometricCode, parseBiometricData} from '../src/utils/biometricParser';

describe('shared biometric parser', () => {
    it('uses the attendance state column from standard four-column DAT files', () => {
        const rows = parseBiometricData(
            '00123\t2026-08-10 08:00:00\t15\t0\n00123\t2026-08-10 17:00:00\t15\t1',
        );

        expect(rows).toHaveLength(2);
        expect(rows[0].id).toBe('00123');
        expect(rows[0].attendanceType).toBe('0');
        expect(rows[1].attendanceType).toBe('1');
    });

    it('normalizes matching without losing the original code', () => {
        expect(normalizeBiometricCode('  EMP-001 ')).toBe('emp-001');
        expect(parseBiometricData('EMP-001,2026-08-10 08:00:00,19')[0].id).toBe(
            'EMP-001',
        );
    });

    it('parses ZKTeco Attendance Logs Excel/CSV export format', () => {
        const zktSample = [
            'Attendance Logs,,,,',
            'Date,,2026-12-01 ~ 2026-12-01,,',
            'ID,,1.0,Name,kenneth de jesus',
            '1.0,,,,',
            'Tue,,,,',
            '"17:37\n17:41\n17:50",,,,',
            'ID,,2.0,Name,ariel caharian',
            '1.0,,,,',
            'Tue,,,,',
            ',,,,',
        ].join('\n');

        const rows = parseBiometricData(zktSample);
        expect(rows).toHaveLength(3);
        expect(rows[0]).toEqual({
            id: '1',
            dateTime: '2026-12-01 17:37:00',
            attendanceType: '0',
        });
        expect(rows[1]).toEqual({
            id: '1',
            dateTime: '2026-12-01 17:41:00',
            attendanceType: '1',
        });
        expect(rows[2]).toEqual({
            id: '1',
            dateTime: '2026-12-01 17:50:00',
            attendanceType: '1',
        });
    });
});
