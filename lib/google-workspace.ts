export type GoogleWorkspaceService = "drive" | "calendar"

export type GoogleCalendarEvent = {
  id: string
  summary?: string
  start?: { date?: string; dateTime?: string }
  end?: { date?: string; dateTime?: string }
  htmlLink?: string
}

export function isGoogleWorkspaceService(value: unknown): value is GoogleWorkspaceService {
  return value === "drive" || value === "calendar"
}
