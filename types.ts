
export interface NutritionData {
  energy_100g?: number; // kJ
  calories_100g?: number; // kcal
  sugars_100g?: number;
  added_sugars_100g?: number;
  fat_100g?: number;
  saturated_fat_100g?: number;
  sodium_100g?: number;
  fiber_100g?: number;
  proteins_100g?: number;
  carbohydrates_100g?: number;
  salt_100g?: number;
  fullNutriments?: Record<string, any>;
}

export enum HealthGrade {
  HEALTHY = 'Healthy',
  OKAY = 'Okay once in a while',
  CAUTION = 'Eat with caution'
}

export type ScanMode = 'PRODUCT' | 'BARCODE';
export type AnalysisSource = 'Database' | 'Label Scan' | 'Barcode Match';

export interface AnalysisResult {
  id: string;
  timestamp: number;
  productName: string;
  brand: string;
  nutrition: NutritionData;
  grade: HealthGrade;
  highlights: string[];
  researchInsight?: string; // New field for AI web research
  nutriscore?: string;
  imageUrl?: string;
  capturedImage?: string;
  source: AnalysisSource;
}

export type GoalPreference =
  | 'maintain'
  | 'energy'
  | 'mindful';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  photo: string;
  sugarGoal: number; // Added sugar budget in grams
  sodiumGoal: number;
  calorieGoal: number; // Daily calorie goal
  proteinGoal: number; // Daily protein goal in grams
  goalPreference?: GoalPreference;
}

export interface ProductIdentity {
  brand: string;
  productName: string;
}
