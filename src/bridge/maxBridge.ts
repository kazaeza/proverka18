export type HapticImpactStyle = 'light' | 'medium' | 'heavy' | 'rigid' | 'soft';
export type HapticNotificationType = 'error' | 'success' | 'warning';
export type ShareResultStatus = 'shared' | 'cancelled';

export interface MaxUserUnsafe {
  id?: number;
  first_name?: string;
  username?: string;
}

export interface MaxDeviceStorage {
  getItem?: (
    key: string,
    callback?: (error: unknown, value?: string | null) => void,
  ) => Promise<string | null> | void;
  setItem?: (
    key: string,
    value: string,
    callback?: (error: unknown, success?: boolean) => void,
  ) => Promise<void> | void;
}

export interface MaxWebApp {
  initData?: string;
  initDataUnsafe?: {
    start_param?: string;
    user?: MaxUserUnsafe;
  };
  platform?: string;
  ready?: () => void;
  expand?: () => void;
  close?: () => void;
  HapticFeedback?: {
    impactOccurred?: (style: HapticImpactStyle) => void;
    notificationOccurred?: (type: HapticNotificationType) => void;
    selectionChanged?: () => void;
  };
  BackButton?: {
    isVisible?: boolean;
    show?: () => void;
    hide?: () => void;
    onClick?: (cb: () => void) => void;
    offClick?: (cb: () => void) => void;
  };
  DeviceStorage?: MaxDeviceStorage;
  shareMaxContent?: (payload: {
    text: string;
    link: string;
  }) => Promise<{ status?: string } | boolean | void> | void;
  downloadFile?: (url: string, fileName: string) => Promise<void> | void;
}

declare global {
  interface Window {
    WebApp?: MaxWebApp;
  }
}

type ToastHandler = (message: string) => void;

let toastHandler: ToastHandler | null = null;
const backButtonListeners = new Set<() => void>();

export function registerToastHandler(handler: ToastHandler | null): void {
  toastHandler = handler;
}

export function emitToast(message: string): void {
  if (toastHandler) {
    toastHandler(message);
  }
}

function getWebApp(): MaxWebApp | undefined {
  return typeof window !== 'undefined' ? window.WebApp : undefined;
}

export function isInsideMax(): boolean {
  const webApp = getWebApp();
  if (!webApp) return false;
  return (
    (typeof webApp.initData === 'string' && webApp.initData.length > 0) ||
    typeof webApp.initDataUnsafe?.user?.id === 'number'
  );
}

export function ready(): void {
  const webApp = getWebApp();
  if (!webApp) return;
  try {
    webApp.ready?.();
    webApp.expand?.();
  } catch {
    // Ignore outside MAX WebView
  }
}

export function closeApp(): void {
  try {
    getWebApp()?.close?.();
  } catch {
    // Ignore outside MAX WebView
  }
}

export function getInitData(): string {
  try {
    return getWebApp()?.initData ?? '';
  } catch {
    return '';
  }
}

export function getUserFirstName(): string | null {
  try {
    const firstName = getWebApp()?.initDataUnsafe?.user?.first_name;
    if (typeof firstName === 'string' && firstName.trim().length > 0) {
      return firstName.trim();
    }
  } catch {
    // Ignore
  }
  return null;
}

export function getUnsafeUserId(): number | null {
  try {
    const id = getWebApp()?.initDataUnsafe?.user?.id;
    return typeof id === 'number' && Number.isFinite(id) ? id : null;
  } catch {
    return null;
  }
}

export function getStartParam(): string | null {
  try {
    const bridgeParam = getWebApp()?.initDataUnsafe?.start_param;
    if (typeof bridgeParam === 'string' && bridgeParam.trim().length > 0) {
      return bridgeParam.trim();
    }
  } catch {
    // Fall back to query string
  }

  if (typeof window !== 'undefined') {
    try {
      const urlParam = new URLSearchParams(window.location.search).get('startapp');
      if (urlParam && urlParam.trim().length > 0) {
        return urlParam.trim();
      }
    } catch {
      // Ignore malformed query
    }
  }

  return null;
}

export function getPlatform(): string {
  try {
    const platform = getWebApp()?.platform;
    if (typeof platform === 'string' && platform.trim().length > 0) {
      return platform.trim();
    }
  } catch {
    // Ignore
  }
  return 'web';
}

export function hapticImpact(style: HapticImpactStyle = 'light'): void {
  if (!isInsideMax()) return;
  try {
    getWebApp()?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    // No-op outside mobile MAX
  }
}

export function hapticNotification(type: HapticNotificationType): void {
  if (!isInsideMax()) return;
  try {
    getWebApp()?.HapticFeedback?.notificationOccurred?.(type);
  } catch {
    // No-op outside mobile MAX
  }
}

export function hapticSelection(): void {
  if (!isInsideMax()) return;
  try {
    getWebApp()?.HapticFeedback?.selectionChanged?.();
  } catch {
    // No-op outside mobile MAX
  }
}

async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textarea);
      return copied;
    } catch {
      return false;
    }
  }

  return false;
}

export async function shareMaxContent(payload: {
  text: string;
  link: string;
}): Promise<ShareResultStatus> {
  const webApp = getWebApp();
  if (isInsideMax() && typeof webApp?.shareMaxContent === 'function') {
    try {
      const result = await webApp.shareMaxContent(payload);
      if (
        result &&
        typeof result === 'object' &&
        'status' in result &&
        result.status === 'cancelled'
      ) {
        return 'cancelled';
      }
      if (result === false) {
        return 'cancelled';
      }
      return 'shared';
    } catch {
      // Fallback below
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: 'Проверка на 18+',
        text: payload.text,
        url: payload.link,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  const copied = await copyToClipboard(`${payload.text}\n${payload.link}`);
  emitToast(copied ? 'Ссылка для друга скопирована!' : 'Скопируйте ссылку из адресной строки');
  return copied ? 'shared' : 'cancelled';
}

export async function downloadFile(
  dataUrl: string,
  blob: Blob,
  fileName: string,
): Promise<boolean> {
  const webApp = getWebApp();
  if (isInsideMax() && typeof webApp?.downloadFile === 'function') {
    try {
      await webApp.downloadFile(dataUrl, fileName);
      return true;
    } catch {
      // Fall back to standard download on web/desktop
    }
  }

  if (typeof document !== 'undefined') {
    const objectUrl = URL.createObjectURL(blob);
    try {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      return true;
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    }
  }

  return false;
}

export async function storageGet(key: string): Promise<string | null> {
  const ds = getWebApp()?.DeviceStorage;
  if (ds && typeof ds.getItem === 'function') {
    try {
      const val = await new Promise<string | null>((resolve) => {
        let settled = false;
        const finish = (v: string | null) => {
          if (!settled) {
            settled = true;
            resolve(v);
          }
        };
        const ret = ds.getItem?.(key, (_err, value) => finish(value ?? null));
        if (ret && typeof (ret as Promise<string | null>).then === 'function') {
          (ret as Promise<string | null>)
            .then((v) => finish(v ?? null))
            .catch(() => finish(null));
        }
        window.setTimeout(() => finish(null), 250);
      });
      if (val !== null) return val;
    } catch {
      // Fall back to localStorage
    }
  }

  if (typeof window !== 'undefined') {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return null;
}

export async function storageSet(key: string, value: string): Promise<void> {
  const ds = getWebApp()?.DeviceStorage;
  if (ds && typeof ds.setItem === 'function') {
    try {
      await ds.setItem(key, value);
    } catch {
      // Ignore and also write to localStorage
    }
  }

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore quota/sandbox errors
    }
  }
}

export function setBackButton(visible: boolean, onClick?: () => void): () => void {
  const bb = getWebApp()?.BackButton;
  if (!bb) return () => {};

  const wrapped = onClick ? () => onClick() : null;

  try {
    for (const prev of backButtonListeners) {
      bb.offClick?.(prev);
    }
    backButtonListeners.clear();

    if (visible) {
      if (wrapped) {
        backButtonListeners.add(wrapped);
        bb.onClick?.(wrapped);
      }
      bb.show?.();
    } else {
      bb.hide?.();
    }
  } catch {
    // Ignore outside MAX
  }

  return () => {
    if (wrapped && backButtonListeners.has(wrapped)) {
      try {
        bb.offClick?.(wrapped);
      } catch {
        // Ignore
      }
      backButtonListeners.delete(wrapped);
    }
  };
}
