import type { EquipmentType, Measurement, PartRecord } from "../model/types";

export function formatValue(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? rounded.toFixed(0) : String(rounded);
}

export function formatMeasurementValue(measurement: Measurement): string {
  return `${formatValue(measurement.value)} ${measurement.unit}`;
}

/** Typical-range hint. This is not the unit's own spec. */
export function measurementHint(measurement: Measurement): "Low" | "High" | "OK" | null {
  if (measurement.kind === "flame_current") return measurement.value < 1 ? "Low" : "OK";
  if (measurement.kind === "static_pressure") {
    if (measurement.value >= 0.8) return "High";
    if (measurement.value <= 0.5) return "OK";
  }
  return null;
}

export function measurementSummary(measurement: Measurement): string {
  const base = `${measurement.label}: ${formatMeasurementValue(measurement)}`;
  if (measurement.derived) return `${base} (calculated)`;
  const hint = measurementHint(measurement);
  if (hint === "Low" || hint === "High") return `${base} (${hint.toLowerCase()} vs typical)`;
  return base;
}

export function equipmentLabel(type: EquipmentType): string {
  switch (type) {
    case "furnace":
      return "furnace";
    case "air_conditioner":
      return "air conditioner";
    case "heat_pump":
      return "heat pump";
    case "air_handler":
      return "air handler";
    case "package_unit":
      return "package unit";
    default:
      return "equipment";
  }
}

export function partLine(part: PartRecord): string {
  const name = part.name.toLowerCase();
  switch (part.disposition) {
    case "cleaned":
      return `Cleaned ${name}`;
    case "replaced":
      return `Replaced ${name}`;
    case "installed":
      return `Installed ${name}`;
    case "reinstalled":
      return `Reinstalled ${name}`;
    case "ordered":
      return `Ordered ${name}`;
    case "inspected":
      return `Inspected ${name}`;
    case "needed":
      return `${part.name} needs replacement`;
    case "failed":
      return `${part.name} failed`;
  }
}

export function formatElapsed(startedAt: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function formatWhen(iso: string, now = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function formatClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

export function jobTypeLabel(type: "diagnostic" | "maintenance" | "install" | "other"): string {
  switch (type) {
    case "diagnostic":
      return "Diagnostic";
    case "maintenance":
      return "Maintenance";
    case "install":
      return "Install";
    case "other":
      return "Other";
  }
}
