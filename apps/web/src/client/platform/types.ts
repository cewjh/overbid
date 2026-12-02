export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface PlatformAdapter {
  storage: StorageAdapter;
  copyText(text: string): Promise<boolean>;
  share(data: {
    title: string;
    text: string;
    url: string;
    file?: File;
  }): Promise<boolean>;
  getOrigin(): string;
  downloadBlob(blob: Blob, filename: string): void;
}
