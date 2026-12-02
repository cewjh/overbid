import type { PlatformAdapter } from "./types.js";

const memoryFallback = new Map<string, string>();

export const webPlatformAdapter: PlatformAdapter = {
  storage: {
    getItem(key: string): string | null {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return memoryFallback.get(key) ?? null;
      }
    },
    setItem(key: string, value: string): void {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        memoryFallback.set(key, value);
      }
    },
    removeItem(key: string): void {
      try {
        window.localStorage.removeItem(key);
      } catch {
        memoryFallback.delete(key);
      }
    },
  },

  async copyText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  },

  async share(data: {
    title: string;
    text: string;
    url: string;
    file?: File;
  }): Promise<boolean> {
    if (typeof navigator === "undefined" || !("share" in navigator)) {
      return false;
    }
    try {
      const payload: ShareData = {
        title: data.title,
        text: data.text,
        url: data.url,
      };
      if (
        data.file &&
        "canShare" in navigator &&
        navigator.canShare({ files: [data.file] })
      ) {
        payload.files = [data.file];
      }
      await navigator.share(payload);
      return true;
    } catch {
      return false;
    }
  },

  getOrigin(): string {
    return typeof window !== "undefined" ? window.location.origin : "";
  },

  downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
