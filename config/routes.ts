export const ROUTES = {
  home: "/",
  renderFile: (editId: string) => `/api/renders/${editId}`,
} as const;

export const DASHBOARD_REFRESH_MS = 3000;
