export const ROUTES = {
  home: "/",
  presets: "/presets",
  publish: "/publish",
  calendar: "/publish/calendar",
  images: "/images",
  imageDetail: (imageId: string) => `/images/${imageId}`,
  ads: "/ads",
  adCampaign: (campaignId: string) => `/ads/${campaignId}`,
  whatsapp: "/whatsapp",
  whatsappCampaign: (campaignId: string) => `/whatsapp/${campaignId}`,
  activity: "/activity",
  settings: "/settings",
  editDetail: (editId: string) => `/edits/${editId}`,
  renderFile: (editId: string, version?: number) => `/api/renders/${editId}${version === undefined ? "" : `?v=${version}`}`,
  musicFile: (trackId: string) => `/api/music/${trackId}`,
  assetFrame: (assetId: string, timeSec: number) => `/api/assets/${assetId}/frame?t=${timeSec.toFixed(1)}`,
  imageFile: (imageId: string, versionId?: string) => `/api/images/${imageId}${versionId ? `?version=${versionId}` : ""}`,
  imageExport: (imageId: string, format: string, fit: "crop" | "blur") => `/api/images/${imageId}/export?format=${format}&fit=${fit}`,
  thumbnailFile: (thumbnailId: string) => `/api/thumbnails/${thumbnailId}`,
  oauthStart: (provider: string) => `/api/oauth/${provider}/start`,
  oauthCallback: (provider: string) => `/api/oauth/${provider}/callback`,
} as const;

export const NAV_GROUPS = [
  {
    label: "Create",
    items: [
      { href: "/", label: "Library" },
      { href: "/images", label: "Images" },
      { href: "/presets", label: "Presets" },
    ],
  },
  {
    label: "Distribute",
    items: [
      { href: "/publish", label: "Publishing" },
      { href: "/publish/calendar", label: "Calendar" },
      { href: "/ads", label: "Ads" },
      { href: "/whatsapp", label: "WhatsApp" },
    ],
  },
  {
    label: "Studio",
    items: [
      { href: "/activity", label: "Activity" },
      { href: "/settings", label: "Settings" },
    ],
  },
] as const;

export const DASHBOARD_REFRESH_MS = 3000;
