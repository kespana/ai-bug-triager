const STORAGE_KEY = 'bug-triage:session-id';
let cachedId = null;

export function getSessionId() {
    if (cachedId) return cachedId;

    try {
        const stored = localStorage.getItem(STORAGE_KEY)
        if (stored) {
            cachedId = stored;
            return cachedId;
        }
    } catch {
        // Storage can throw when the browser blocks site data. Fall through and
        // make an id anyway; the app is unusable without one.
    }

    cachedId = crypto.randomUUID();

    try {
        localStorage.setItem(STORAGE_KEY, cachedId);
    } catch {
        // Non-fatal: the id works for this tab, it just will not be remembered.
    }

    return cachedId;
}