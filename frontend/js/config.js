// Keep browser-wide settings in one place.
export const APP_CONFIG = Object.freeze({
    apiBaseUrl: "http://192.168.1.34:8000/api/v1",
    tokenStorageKey: "lectorkami_access_token",
    refreshTokenStorageKey: "lectorkami_refresh_token",
    userStorageKey: "lectorkami_session_user",
    sidebarStorageKey: "lectorkami_sidebar_collapsed",
});
