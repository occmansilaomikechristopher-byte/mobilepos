export const isBiometricDatFile = (fileName?: string | null) => {
    if (!fileName || typeof fileName !== 'string') {
        return false;
    }

    const normalized = fileName.trim().toLowerCase();
    return normalized.endsWith('.dat');
};

export const isExcelBiometricFile = (fileName?: string | null) => {
    if (!fileName || typeof fileName !== 'string') {
        return false;
    }

    const normalized = fileName.trim().toLowerCase();
    return normalized.endsWith('.xlsx') || normalized.endsWith('.xls');
};

export const isBiometricUploadFile = (fileName?: string | null) => {
    if (!fileName || typeof fileName !== 'string') {
        return false;
    }

    const normalized = fileName.trim().toLowerCase();
    return (
        normalized.endsWith('.dat') ||
        normalized.endsWith('.xlsx') ||
        normalized.endsWith('.xls') ||
        normalized.endsWith('.csv')
    );
};
