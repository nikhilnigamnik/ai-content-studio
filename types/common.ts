export interface ActionResult<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
}
