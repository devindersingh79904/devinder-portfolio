// Public site settings returned by the `/settings` endpoint. Feature flags toggle
// whole sections/features on the public site; the remaining fields configure the
// JD-match integration. Every field is optional because the server may omit keys
// and the UI defaults flags to "on" while loading.

export type FeatureFlag =
  | 'jdMatchEnabled'
  | 'projectsEnabled'
  | 'skillsEnabled'
  | 'experienceEnabled'
  | 'educationEnabled'
  | 'certificationsEnabled'
  | 'contactEnabled'
  | 'resumeEnabled'
  | 'analyticsEnabled'

export interface SiteSettings extends Partial<Record<FeatureFlag, boolean>> {
  jdMatchLlmEnabled?: boolean
  jdMatchModel?: string
  anthropicApiKey?: string
  anthropicApiKeySource?: 'custom' | 'env' | null
}
