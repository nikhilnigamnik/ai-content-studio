export interface TemplateComponent {
  type: string;
  format?: string;
  text?: string;
}

export interface WhatsappNumber {
  id: string;
  displayPhoneNumber: string;
  verifiedName: string | null;
  qualityRating: string | null;
  messagingLimit: string | null;
}
