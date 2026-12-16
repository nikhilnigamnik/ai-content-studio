export const ROUTES = {
  home: "/",
  login: "/login",
  remoteLogin: "/api/remote/login",
  presets: "/presets",
  publish: "/publish",
  calendar: "/publish/calendar",
  events: "/events",
  eventDetail: (eventId: string) => `/events/${eventId}`,
  images: "/images",
  imageDetail: (imageId: string) => `/images/${imageId}`,
  ads: "/ads",
  adCampaign: (campaignId: string) => `/ads/${campaignId}`,
  whatsapp: "/whatsapp",
  whatsappCampaign: (campaignId: string) => `/whatsapp/${campaignId}`,
  activity: "/activity",
  usage: "/usage",
  settings: "/settings",
  editDetail: (editId: string) => `/edits/${editId}`,
  renderFile: (editId: string, version?: number) => `/api/renders/${editId}${version === undefined ? "" : `?v=${version}`}`,
  musicFile: (trackId: string) => `/api/music/${trackId}`,
  uploads: "/api/uploads",
  upload: (uploadId: string, offset?: number) => `/api/uploads/${uploadId}${offset === undefined ? "" : `?offset=${offset}`}`,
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
      { href: "/", label: "Library", icon: "library" },
      { href: "/events", label: "Events", icon: "events" },
      { href: "/images", label: "Images", icon: "images" },
      { href: "/presets", label: "Presets", icon: "presets" },
    ],
  },
  {
    label: "Distribute",
    items: [
      { href: "/publish", label: "Publishing", icon: "publishing" },
      { href: "/publish/calendar", label: "Calendar", icon: "calendar" },
      { href: "/ads", label: "Ads", icon: "ads" },
      { href: "/whatsapp", label: "WhatsApp", icon: "whatsapp" },
    ],
  },
  {
    label: "Studio",
    items: [
      { href: "/activity", label: "Activity", icon: "activity" },
      { href: "/usage", label: "Usage", icon: "usage" },
      { href: "/settings", label: "Settings", icon: "settings" },
    ],
  },
] as const;

export const DASHBOARD_REFRESH_MS = 3000;
