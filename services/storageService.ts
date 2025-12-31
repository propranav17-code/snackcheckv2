
import { AnalysisResult, UserProfile } from '../types';

const SCANS_KEY = 'snackcheck_history_v1';
const USER_KEY = 'snackcheck_user_v1';

export const saveScan = (result: AnalysisResult) => {
  try {
    const existing = getScans();
    const updated = [result, ...existing].slice(0, 100); // Keep last 100 scans
    localStorage.setItem(SCANS_KEY, JSON.stringify(updated));
  } catch (e) {
    console.error("Storage write error", e);
  }
};

export const getScans = (): AnalysisResult[] => {
  try {
    const data = localStorage.getItem(SCANS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (e) {
    return [];
  }
};

export const clearHistory = () => {
  localStorage.removeItem(SCANS_KEY);
};

export const saveUser = (user: UserProfile) => {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch (e) {
    console.error("User storage error", e);
  }
};

export const getUser = (): UserProfile | null => {
  try {
    const data = localStorage.getItem(USER_KEY);
    return data ? JSON.parse(data) : null;
  } catch (e) {
    return null;
  }
};

export const logoutUser = () => {
  localStorage.removeItem(USER_KEY);
};
