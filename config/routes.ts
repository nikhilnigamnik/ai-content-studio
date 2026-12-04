export const ROUTES = {
  home: "/",
  presets: "/presets",
  editDetail: (editId: string) => `/edits/${editId}`,
  renderFile: (editId: string, version?: number) =>
    `/api/renders/${editId}${version === undefined ? "" : `?v=${version}`}`,
  musicFile: (trackId: string) => `/api/music/${trackId}`,
  assetFrame: (assetId: string, timeSec: number) => `/api/assets/${assetId}/frame?t=${timeSec.toFixed(1)}`,
} as const;

export const DASHBOARD_REFRESH_MS = 3000;
