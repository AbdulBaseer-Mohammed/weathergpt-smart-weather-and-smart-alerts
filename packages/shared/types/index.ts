export type LanguageCode = 'en' | 'hi' | 'te';
export type RiskLevel = 'LOW' | 'MODERATE' | 'HIGH' | 'SEVERE';
export type AlarmPriority = 'INFORMATIONAL' | 'MODERATE' | 'HIGH' | 'URGENT';

export interface UserProfile {
  id: number;
  email: string;
  full_name: string;
  preferred_language: LanguageCode;
  default_location: string;
  is_active: boolean;
  created_at: string;
}

export interface CurrentWeather {
  location_name: string;
  country: string;
  admin1: string;
  latitude: number;
  longitude: number;
  timezone: string;
  observed_at: string;
  temperature_c: number | null;
  feels_like_c: number | null;
  humidity: number | null;
  wind_speed_kmh: number | null;
  wind_direction_deg: number | null;
  pressure_hpa: number | null;
  visibility_km: number | null;
  uv_index: number | null;
  rain_probability: number | null;
  precipitation_mm: number | null;
  weather_code: number | null;
  condition_text: string;
  is_day: boolean;
  sunrise: string | null;
  sunset: string | null;
  source: string;
}

export interface AssessmentSummary {
  id: number;
  activity_id: number;
  forecast_available: boolean;
  forecast_status: string;
  overall_risk_level: RiskLevel | null;
  risk_score: number;
  rain_probability_pct: number | null;
  precipitation_mm: number | null;
  temp_max_c: number | null;
  temp_min_c: number | null;
  wind_speed_kmh: number | null;
  official_warning_received: boolean;
  official_warnings: Array<Record<string, unknown>>;
  risk_summary: string;
  recommendations: string[];
  alternative_windows: Array<Record<string, unknown>>;
  assessed_at_utc: string;
}

export interface PlannedActivity {
  id: number;
  user_id: number;
  title: string;
  location_name: string;
  latitude: number | null;
  longitude: number | null;
  timezone: string;
  planned_date: string;
  start_time: string;
  end_time: string | null;
  duration_minutes: number;
  start_at_utc: string;
  end_at_utc: string;
  category: string;
  description: string;
  reminder_preferences: {
    intervals?: string[];
    custom_minutes_before?: number | null;
    priority?: AlarmPriority;
    monitored_conditions?: string[];
  };
  monitoring_enabled: boolean;
  monitoring_status: string;
  forecast_status: string;
  status: 'active' | 'cancelled' | 'completed';
  last_forecast_check_at: string | null;
  last_risk_level: RiskLevel | null;
  latest_assessment?: AssessmentSummary | null;
}

export interface WeatherAlarm {
  id: number;
  user_id: number;
  activity_id: number | null;
  title: string;
  location_name: string;
  monitored_conditions: string[];
  priority: AlarmPriority;
  reminder_intervals: string[];
  custom_reminder_minutes: number | null;
  rain_threshold_pct: number;
  temp_threshold_c: number;
  wind_threshold_kmh: number;
  enabled: boolean;
  snoozed_until_utc: string | null;
  monitoring_status: string;
  trigger_reason: string | null;
  last_triggered_at: string | null;
}
