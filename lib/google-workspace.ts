export type GoogleWorkspaceService = "drive" | "calendar"

export function isGoogleWorkspaceService(value: unknown): value is GoogleWorkspaceService {
  return value === "drive" || value === "calendar"
}
