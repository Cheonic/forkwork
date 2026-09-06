import type { StaffUser } from "./types";

// Demo accounts only — swap this for a real user store / API once you
// have a backend. Passwords are plain text here purely for the demo.
export const INITIAL_STAFF: StaffUser[] = [
  {
    id: 1,
    name: "Vaughn Tacuboy",
    username: "superadmin",
    password: "super123",
    role: "superadmin",
  },
  {
    id: 2,
    name: "Kitchen Admin",
    username: "admin",
    password: "admin123",
    role: "admin",
  },
];
