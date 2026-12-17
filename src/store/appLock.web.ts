/**
 * The web app has no lock: anyone at the keyboard can read a page's storage with the browser's own
 * tools, so a PIN there would only look safe. The computer's screen lock does that job.
 */
export const lockState = (): { locked: boolean } => ({ locked: false });
export const useLocked = (): boolean => false;
