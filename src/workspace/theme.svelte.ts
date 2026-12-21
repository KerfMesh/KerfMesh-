/** Shared by the panels of a single shell, even when local storage is unavailable. */
export class Theme {
  dark = $state(false)

  constructor() {
    try {
      this.dark = localStorage.getItem('km') === 'dark'
    } catch { /* Storage is optional for standalone files. */ }
  }

  /** Change both workspaces and remember the preference when possible. */
  toggle(): void {
    this.dark = !this.dark
    try {
      localStorage.setItem('km', this.dark ? 'dark' : 'light')
    } catch { /* Keep the current session preference. */ }
  }
}
