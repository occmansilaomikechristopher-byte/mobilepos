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

// ========================================
// STATUS
// ========================================

export const STATUS = [
  {key: 'unassigned', value: 'Unassigned', color: '#d3d3d3'},
  {key: 'pending', value: 'Pending', color: '#ffa500'},
  {key: 'declined', value: 'Declined', color: '#ff4500'},
  {key: 'accepted', value: 'Accepted', color: '#32cd32'},
  {key: 'waiting-pickup', value: 'Waiting For Pickup', color: '#2196F3'},
  {key: 'picked-up', value: 'Picked Up', color: '#1e90ff'},
  {key: 'laundering', value: 'Laundering', color: '#4682b4'},
  {key: 'waiting-delivery', value: 'Waiting For Delivery', color: '#ff69b4'},
  {key: 'delivered', value: 'Delivered', color: '#7cfc00'},
  {key: 'for-pickup', value: 'For Pick Up', color: '#ff9800'},
  {key: 'completed', value: 'Completed', color: '#8BC34A'},
  {key: 'cancelled', value: 'Cancelled', color: '#ff0000'},
  {key: 'for-delivery', value: 'For Delivery', color: '#ff9800'},
];

// ========================================
// FAILED DELIVERY OPTIONS
// ========================================

export const FAILED_OPTIONS = [
  {id: 1, title: 'Customer Cannot Be Reached'},
  {id: 2, title: 'Incorrect Address'},
  {id: 3, title: 'Customer Refused Delivery'},
  {id: 4, title: 'Order Cancelled by Customer'},
  {id: 5, title: 'Package Damaged'},
  {id: 6, title: 'Delivery Rescheduled by Customer'},
  {id: 7, title: 'Unable to Access Delivery Location'},
  {id: 8, title: 'Weather Delay'},
  {id: 9, title: 'Payment Issues'},
];

// ========================================
// VERSION
// ========================================

export const VERSIONS = 'Version 1.0.3';