export type Status = 'saved' | 'applied' | 'hr_interview' | 'technical' | 'offer' | 'rejected'

export const STATUSES: Status[] = ['saved', 'applied', 'hr_interview', 'technical', 'offer', 'rejected']

export type Priority = 'high' | 'medium' | 'low'
export type ScoreLevel = 'excellent' | 'good' | 'fair' | 'low'

export interface MatchedSkill {
  skill: string
  category: string
  required: boolean
  cv_term: string
  job_term: string
}

export interface MissingSkill {
  skill: string
  category: string
  required: boolean
  alternatives: string[]
}

export interface DetectedSkill {
  skill: string
  category: string
}

export interface CategoryScore {
  category: string
  matched: number
  total: number
}

export interface Suggestion {
  code: string
  priority: Priority
  params: Record<string, unknown>
}

export interface AnalysisResult {
  score: number | null
  level: ScoreLevel | null
  skills_score: number | null
  experience_score: number | null
  matched: MatchedSkill[]
  missing: MissingSkill[]
  extra: DetectedSkill[]
  categories: CategoryScore[]
  experience: {
    required_years: number | null
    cv_years: number | null
    job_level: string | null
    cv_level: string | null
  }
  suggestions: Suggestion[]
  stats: { cv_words: number; job_skills: number; cv_skills: number; required_skills: number }
}

export interface Application {
  id: string
  company: string
  role: string
  job_url: string | null
  location: string | null
  job_description: string
  salary_min: number | null
  salary_max: number | null
  currency: string | null
  status: Status
  position_index: number
  notes: string | null
  job_skills: string[]
  match_score: number | null
  applied_at: string | null
  created_at: string
  updated_at: string
}

export interface ApplicationInput {
  company: string
  role: string
  job_url: string | null
  location: string | null
  job_description: string
  salary_min: number | null
  salary_max: number | null
  currency: string | null
  notes: string | null
  applied_at: string | null
  status?: Status
}

export interface Resume {
  id: string
  title: string
  file_name: string | null
  skills: string[]
  years_experience: number | null
  created_at: string
}

export interface Stats {
  total: number
  active: number
  by_status: Record<Status, number>
  funnel: { stage: Status; count: number }[]
  response_rate: number | null
  avg_match_score: number | null
  weekly: { week_start: string; count: number }[]
  top_skills: { skill: string; category: string; count: number }[]
}
