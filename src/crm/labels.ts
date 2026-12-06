import type { AppointmentStatus, ContactRole } from "./types";
import type { JobStatus, Priority } from "../model/types";

export function jobStatusLabel(status: JobStatus | "active"): string {
  switch (status) {
    case "active":
    case "in_progress":
      return "In progress";
    case "new":
      return "New";
    case "scheduled":
      return "Scheduled";
    case "on_hold":
      return "On hold";
    case "completed":
      return "Completed";
    case "canceled":
      return "Canceled";
  }
}

export function appointmentStatusLabel(status: AppointmentStatus): string {
  switch (status) {
    case "scheduled":
      return "Scheduled";
    case "en_route":
      return "En route";
    case "on_site":
      return "On site";
    case "done":
      return "Done";
    case "canceled":
      return "Canceled";
  }
}

export function contactRoleLabel(role: ContactRole): string {
  switch (role) {
    case "owner":
      return "Owner";
    case "tenant":
      return "Tenant";
    case "property_manager":
      return "Property manager";
    case "ap":
      return "Accounts payable";
    case "spouse":
      return "Spouse";
    case "other":
      return "Other";
  }
}

export function priorityLabel(priority: Priority): string {
  switch (priority) {
    case "low":
      return "Low";
    case "normal":
      return "Normal";
    case "high":
      return "High";
    case "emergency":
      return "Emergency";
  }
}

export function tagLabel(tag: string): string {
  const known: Record<string, string> = {
    "maintenance-plan": "Maintenance plan",
    residential: "Residential",
    commercial: "Commercial",
    landlord: "Landlord",
    install: "Install",
  };
  return known[tag] ?? tag.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function eventTypeLabel(type: string): string {
  const known: Record<string, string> = {
    "account.created": "Customer added",
    "appointment.scheduled": "Visit scheduled",
    "appointment.completed": "Visit finished",
    "appointment.onsite": "Arrived",
    "equipment.recorded": "Equipment on file",
    "equipment.saved": "Nameplate saved",
    "job.started": "Visit started",
    "job.completed": "Job completed",
    "job.visit_ended": "Visit ended",
    "note.added": "Note",
    "transcript.segment": "What was said",
    "agent.spoke": "Copilot reply",
  };
  return known[type] ?? type.replace(/[._]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function addressParts(address: { line1: string; line2: string; city: string; region: string; postalCode: string }): { street: string; locality: string } {
  const street = [address.line1, address.line2].filter(Boolean).join(", ");
  const cityLine = [address.city, address.region].filter(Boolean).join(", ");
  const locality = [cityLine, address.postalCode].filter(Boolean).join(" ");
  return { street, locality };
}

export function formatAddress(address: { line1: string; line2: string; city: string; region: string; postalCode: string }): string {
  const { street, locality } = addressParts(address);
  return [street, locality].filter(Boolean).join(", ");
}

export function telHref(number: string): string {
  return `tel:${number.replace(/[^\d+]/g, "")}`;
}

export function smsHref(number: string): string {
  return `sms:${number.replace(/[^\d+]/g, "")}`;
}
