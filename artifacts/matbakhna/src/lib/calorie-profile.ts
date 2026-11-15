export const CALORIE_PROFILE_STORAGE_KEY = 'as-hal-tabkha-calorie-profile-v1';
export const CALORIE_ONBOARDING_DISMISSED_KEY = 'as-hal-tabkha-calorie-onboarding-dismissed-v1';

export type CalorieProfile = {
  age: number;
  heightCm: number;
  weightKg: number;
  sex: 'male' | 'female' | 'unspecified';
  activity: 'sedentary' | 'light' | 'moderate' | 'high' | 'very-active';
};
