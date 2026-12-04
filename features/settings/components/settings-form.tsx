"use client";

import { useActionState, useTransition } from "react";

import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { FieldDef } from "@/config/settings-fields";
import type { ActionResult } from "@/types/common";

import { removeSecretAction, saveSettingsSectionAction } from "../actions";
import type { FieldValue } from "../values";

interface SettingsFormProps {
  sectionId: string;
  fields: FieldDef[];
  values: Record<string, FieldValue | undefined>;
  savedSecrets: string[];
}

const INITIAL_STATE: ActionResult = { success: false };
const INPUT_CLASSES =
  "h-8 w-full rounded-lg border border-line-strong bg-field px-2.5 text-sm text-fg shadow-xs outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-3 focus:ring-accent/15";

function textValue(value: FieldValue | undefined): string {
  if (Array.isArray(value)) return value.join("\n");
  if (value === null || value === undefined) return "";
  return String(value);
}

export function SettingsForm({ sectionId, fields, values, savedSecrets }: SettingsFormProps) {
  const [state, formAction, isSaving] = useActionState(saveSettingsSectionAction, INITIAL_STATE);
  const [isRemoving, startRemoving] = useTransition();
  const fieldId = (name: string) => `${sectionId}-${name}`;

  function renderInput(field: FieldDef) {
    const id = fieldId(field.name);
    const value = values[field.name];
    switch (field.type) {
      case "textarea":
      case "list":
        return (
          <textarea
            id={id}
            name={field.name}
            rows={field.type === "list" ? 3 : 2}
            defaultValue={textValue(value)}
            placeholder={field.placeholder}
            className="w-full rounded-lg border border-line-strong bg-field px-2.5 py-1.5 text-sm text-fg shadow-xs outline-none transition-[border-color,box-shadow] focus:border-accent focus:ring-3 focus:ring-accent/15"
          />
        );
      case "color":
        return <input id={id} name={field.name} type="color" defaultValue={textValue(value)} className="h-8 w-16 rounded" />;
      case "select":
        return (
          <Select
            id={id}
            name={field.name}
            ariaLabel={field.label}
            defaultValue={textValue(value) || field.options?.[0]?.value}
            options={field.options ?? []}
            className="w-full"
          />
        );
      case "secret": {
        const isSaved = field.secretKey ? savedSecrets.includes(field.secretKey) : false;
        return (
          <div className="flex gap-2">
            <input
              id={id}
              name={field.name}
              type="password"
              autoComplete="off"
              placeholder={isSaved ? "Saved in Keychain. Paste a new value to replace it." : "Not set"}
              className={INPUT_CLASSES}
            />
            {isSaved && field.secretKey && (
              <Button
                type="button"
                variant="secondary"
                disabled={isRemoving}
                onClick={() => startRemoving(async () => void (await removeSecretAction(field.secretKey ?? "")))}
              >
                Remove
              </Button>
            )}
          </div>
        );
      }
      default:
        return (
          <input
            id={id}
            name={field.name}
            type={field.type === "number" ? "number" : "text"}
            step={field.type === "number" ? "any" : undefined}
            defaultValue={textValue(value)}
            placeholder={field.placeholder}
            className={INPUT_CLASSES}
          />
        );
    }
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="__section" value={sectionId} />
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) =>
          field.type === "checkbox" ? (
            <div key={field.name} className="sm:col-span-2">
              <Switch
                id={fieldId(field.name)}
                name={field.name}
                label={field.label}
                hint={field.hint}
                defaultChecked={values[field.name] === true}
              />
            </div>
          ) : (
            <FormField
              key={field.name}
              label={field.label}
              htmlFor={fieldId(field.name)}
              hint={field.hint}
              className={field.type === "textarea" ? "sm:col-span-2" : ""}
            >
              {renderInput(field)}
            </FormField>
          ),
        )}
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save"}
        </Button>
        {state.error && <p className="text-sm text-danger">{state.error}</p>}
        {state.success && <p className="text-sm text-success">Saved.</p>}
      </div>
    </form>
  );
}
