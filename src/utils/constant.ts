import {Platform, StyleSheet} from 'react-native';

const PROD_BACKEND_URL =
  'https://gvaluminumandglassworks.com/api/payroll/';

export const BASE_URL = PROD_BACKEND_URL;
export const API_URL = PROD_BACKEND_URL;
export const API_URLS = [PROD_BACKEND_URL];

// Ibilin ang imong existing API_TOKEN
export const API_TOKEN = 'YXBpX3Rva2VuOTM0Mzg3NjUzNjc1Mw==';

export const PRODUCT_IMG_URL = `${BASE_URL}uploads/products/`;

export const LOADING_TIME = 1000;
export const TIME_MODAL = 200;
export const MAP_API_URL =
  'https://api.mapbox.com/geocoding/v5/mapbox.places/';
export const MAP_API_URL_GEOCODING =
  'https://api.mapbox.com/directions/v5/mapbox';

// Ibilin ang imong existing valid Mapbox key dinhi.
export const MAP_KEY = 'YOUR_EXISTING_MAPBOX_KEY';

export const ERROR_COLOR = '#DC2626';
export const RIPPLE_COLOR = '#D32F2F1A';
export const PRIMARY_COLOR = '#219688';
export const SECONDARY_COLOR = '#48dccb';
export const FAILED_COLOR = '#EF4444';
export const SUCCESS_COLOR = '#16A34A';
export const BORDER_COLOR = '#64748B';

export const BORDER_STYLE = StyleSheet.create({
  borderStyle: {
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    paddingHorizontal: 16,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.04,
    shadowRadius: 3,
  },
});

// Ibilin din ang imong existing STATUS, FAILED_OPTIONS,
// ug VERSIONS exports sa ubos.