/** Product copy in one place. Voice: short, warm, gym-buddy direct — see docs/design-system.md. */
export const copy = {
  onboarding: {
    tagline: "Better together.",
    body: "Track your progress. Keep each other accountable. Become the best version of you, together.",
    cta: "Get Started",
    footer: "A stronger you. A stronger squad.",
  },
  home: {
    subtitle: "Discipline hits different with the squad.",
    keepGoing: "Keep showing up",
    checkedIn: "You're checked in. Go see the squad.",
    today: "It's check-in day",
  },
  checkin: {
    title: "Weekly Check-in",
    subtitle: "Same spot. Same light. A better you.",
    notesPlaceholder: "How did the week go?",
    needPhoto: "Add at least one photo to check in.",
    saved: "Checked in. The squad can see it now.",
    delete: "Delete this check-in",
    deleteBody: "Your photos, weight, note and any reactions for this week are deleted. Wrong week? Pick the right one above and check in again.",
  },
  welcome: {
    title: "Find your squad",
    body: "Start a squad and invite your friends, or join one with an invite code.",
  },
  invite: (squad: string, code: string, url: string) =>
    `Join my squad "${squad}" on squad. — weekly check-ins, every Sunday.\n${url}\nCode: ${code}`,
} as const;
