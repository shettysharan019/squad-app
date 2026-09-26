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
  goal: {
    title: "Your goal",
    emptyTitle: "What are you working toward?",
    emptyBody: "Add a photo of where you're headed. The squad sees it and keeps you to it.",
    add: "Add goal photo",
    homeEmpty: "Add a goal photo",
    homeEmptyBody: "Something to aim for, every Sunday.",
    homeFallback: "Keep it in sight",
    captionPlaceholder: "Summer 2027",
    remove: "Remove goal",
    removeTitle: "Remove your goal?",
    removeBody: "Your goal photo and caption are deleted from this squad. Your check-ins stay.",
    failed: "Couldn't save your goal. Check your connection and try again.",
  },
  editor: {
    title: "Edit photo",
    hint: "Drag and pinch to frame it. Cover anything you'd rather keep to yourself with an emoji.",
    stickerHint: "Drag the emoji to move it, pinch or use the slider to resize.",
    unreadable: "That file isn't a photo we can read. Try another one.",
  },
  account: {
    everywhereHint: "Lost a phone? This signs out every device, this one included.",
    delete: "Delete account",
    deleteTitle: "Delete your account?",
    deleteBody: [
      "Every photo, weight, note and reaction you've posted, in every squad, is deleted for good. So are your profile picture and notifications.",
      "Squads you own pass to whoever joined longest ago. A squad with only you in it is deleted.",
      "You can sign in with Google again later, but you'll start from nothing.",
    ],
  },
  camera: {
    hint: "Line up with the outline. Nothing is saved to your phone.",
    denied: "Camera access is off for Squad. Turn it on in your browser settings, or pick a photo instead.",
    unavailable: "No camera we can use here. Pick a photo instead.",
    failed: "Couldn't take that photo. Try again.",
  },
  requests: {
    ownerHint: "Only people you let in can see the squad's photos.",
    approveBody: "Once in, they see every check-in and photo in the squad, past weeks included. You can remove them later from Profile.",
    sent: "Request sent",
    sentBody: "The squad's owner has to let you in. With notifications on, you'll hear the moment they do.",
    gate: "The owner lets people in, so nobody sees your photos without their say.",
  },
  welcome: {
    title: "Find your squad",
    body: "Start a squad and invite your friends, or ask to join one with an invite code.",
  },
  invite: (squad: string, code: string, url: string) =>
    `Join my squad "${squad}" on squad. — weekly check-ins, every Sunday.\n${url}\nCode: ${code}`,
} as const;
