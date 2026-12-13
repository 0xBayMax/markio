import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function parseSafeDate(dateStr: string | null | undefined): Date {
  if (!dateStr) return new Date();
  
  // If it already has timezone offset (+00:00, -0800, Z)
  if (dateStr.endsWith('Z') || dateStr.match(/[+-]\d{2}:?\d{2}$/)) {
    return new Date(dateStr);
  }
  
  // If it's a naive string from DB like "2024-06-18 12:00:00"
  if (dateStr.includes(' ')) {
    return new Date(dateStr.replace(' ', 'T') + 'Z');
  }
  
  // If it's "2024-06-18T12:00:00" (naive ISO without Z)
  if (dateStr.includes('T') && !dateStr.endsWith('Z')) {
    return new Date(dateStr + 'Z');
  }

  return new Date(dateStr);
}
