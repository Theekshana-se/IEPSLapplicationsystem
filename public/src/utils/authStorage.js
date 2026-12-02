export const TOKEN_KEY = 'token';
export const USER_KEY = 'user';
export const AUTH_CHANGE_EVENT = 'iepsl-auth-change';

function notifyAuthChange() {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(AUTH_CHANGE_EVENT));
    }
}

export function decodeJwtPayload(token) {
    if (typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    try {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
        const json = atob(padded);
        const payload = JSON.parse(json);
        return payload && typeof payload === 'object' ? payload : null;
    } catch {
        return null;
    }
}

export function getTokenExpiryMs(token) {
    const payload = decodeJwtPayload(token);
    if (!payload || typeof payload.exp !== 'number') {
        return null;
    }
    return payload.exp * 1000;
}

export function isTokenExpired(token) {
    const payload = decodeJwtPayload(token);
    if (!payload) return true;
    if (typeof payload.exp !== 'number') return false;
    return Date.now() >= payload.exp * 1000;
}

export function normalizeSessionUser(rawUser, explicitUserType = null) {
    if (!rawUser || typeof rawUser !== 'object') {
        return null;
    }

    const userType = explicitUserType || rawUser.userType || (rawUser.role ? 'admin' : 'member');
    const clean = { ...rawUser };
    delete clean.password;
    delete clean.passwordResetToken;
    delete clean.passwordResetExpires;
    delete clean.tokenVersion;

    const base = {
        ...clean,
        id: clean.id || clean._id || null,
        userType
    };

    if (userType === 'member') {
        base.email = clean.email || clean.personalDetails?.personalEmail || '';
        base.nameWithInitials = clean.nameWithInitials || clean.personalDetails?.nameWithInitials || '';
    } else if (userType === 'admin') {
        base.email = clean.email || '';
    }

    return base;
}

export function getStoredToken() {
    if (typeof localStorage === 'undefined') return null;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;

    if (isTokenExpired(token)) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        return null;
    }

    return token;
}

export function getStoredUser() {
    if (typeof localStorage === 'undefined') return null;
    const userStr = localStorage.getItem(USER_KEY);
    if (!userStr) return null;

    try {
        const parsed = JSON.parse(userStr);
        const normalized = normalizeSessionUser(parsed);
        if (!normalized) {
            localStorage.removeItem(USER_KEY);
            return null;
        }
        return normalized;
    } catch {
        localStorage.removeItem(USER_KEY);
        return null;
    }
}

export function clearSession() {
    if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
    }
    notifyAuthChange();
}

export function setSession({ token, user, userType = null }) {
    if (!token || isTokenExpired(token)) {
        clearSession();
        return null;
    }

    const normalizedUser = normalizeSessionUser(user, userType);
    if (!normalizedUser || !normalizedUser.userType) {
        clearSession();
        return null;
    }

    if (typeof localStorage !== 'undefined') {
        localStorage.setItem(TOKEN_KEY, token);
        localStorage.setItem(USER_KEY, JSON.stringify(normalizedUser));
    }

    notifyAuthChange();
    return { token, user: normalizedUser };
}

export function setStoredUser(user, explicitUserType = null) {
    const token = getStoredToken();
    if (!token) {
        clearSession();
        return null;
    }

    const normalizedUser = normalizeSessionUser(user, explicitUserType);
    if (!normalizedUser) return null;

    if (typeof localStorage !== 'undefined') {
        localStorage.setItem(USER_KEY, JSON.stringify(normalizedUser));
    }

    notifyAuthChange();
    return normalizedUser;
}

export function patchStoredUser(patch) {
    if (!patch || typeof patch !== 'object') return getStoredUser();
    const token = getStoredToken();
    const current = getStoredUser();
    if (!token || !current) return null;

    const merged = normalizeSessionUser({ ...current, ...patch }, current.userType);
    if (typeof localStorage !== 'undefined') {
        localStorage.setItem(USER_KEY, JSON.stringify(merged));
    }

    notifyAuthChange();
    return merged;
}
