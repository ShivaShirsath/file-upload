import { create } from 'zustand'

export interface User {
  id: number;
  email: string;
  created_at: string;
}

export interface FileItem {
  id: number;
  name: string;
  folder_id: number | null;
  size: number;
  mime_type: string;
  checksum: string;
  current_version_id: number | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface FolderNode {
  id: number;
  name: string;
  parent_id: number | null;
  subfolders: FolderNode[];
  files: FileItem[];
}

export interface UploadProgress {
  sessionId: string;
  fileName: string;
  progress: number; // 0 to 100
  status: 'uploading' | 'assembling' | 'completed' | 'failed';
  totalChunks: number;
  uploadedChunksCount: number;
}

export interface SyncNotification {
  id: number;
  event_type: string;
  file_id?: number;
  folder_id?: number;
  version_id?: number;
  sequence_number: number;
  created_at: string;
  message: string;
}

export interface DeviceInfo {
  id: number;
  name: string;
  device_token: string;
  last_synced_at: string;
}

interface AppState {
  token: string | null;
  user: User | null;
  currentFolderId: number | null;
  folderTree: FolderNode[];
  rootFiles: FileItem[];
  activeUploads: UploadProgress[];
  wsStatus: 'disconnected' | 'connecting' | 'connected';
  syncNotifications: SyncNotification[];
  devices: DeviceInfo[];
  deviceToken: string | null;
  
  // Actions
  setAuth: (token: string, user: User) => void;
  logout: () => void;
  setCurrentFolderId: (id: number | null) => void;
  setFolderTree: (tree: FolderNode[]) => void;
  setRootFiles: (files: FileItem[]) => void;
  
  addUpload: (upload: UploadProgress) => void;
  updateUploadProgress: (sessionId: string, progress: number, status: UploadProgress['status'], uploadedChunksCount?: number) => void;
  removeUpload: (sessionId: string) => void;
  
  setWsStatus: (status: AppState['wsStatus']) => void;
  addSyncNotification: (notif: SyncNotification) => void;
  clearNotifications: () => void;
  
  setDevices: (devices: DeviceInfo[]) => void;
  setDeviceToken: (token: string) => void;
}

export const useStore = create<AppState>((set) => ({
  token: localStorage.getItem('token'),
  user: localStorage.getItem('user') ? JSON.parse(localStorage.getItem('user')!) : null,
  currentFolderId: null,
  folderTree: [],
  rootFiles: [],
  activeUploads: [],
  wsStatus: 'disconnected',
  syncNotifications: [],
  devices: [],
  deviceToken: localStorage.getItem('device_token') || null,

  setAuth: (token, user) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ token, user });
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ token: null, user: null, currentFolderId: null, folderTree: [], rootFiles: [], activeUploads: [] });
  },

  setCurrentFolderId: (id) => set({ currentFolderId: id }),
  setFolderTree: (tree) => set({ folderTree: tree }),
  setRootFiles: (files) => set({ rootFiles: files }),

  addUpload: (upload) => set((state) => ({
    activeUploads: [...state.activeUploads.filter(u => u.sessionId !== upload.sessionId), upload]
  })),

  updateUploadProgress: (sessionId, progress, status, uploadedChunksCount) => set((state) => ({
    activeUploads: state.activeUploads.map((u) => {
      if (u.sessionId === sessionId) {
        return {
          ...u,
          progress,
          status,
          uploadedChunksCount: uploadedChunksCount !== undefined ? uploadedChunksCount : u.uploadedChunksCount
        };
      }
      return u;
    })
  })),

  removeUpload: (sessionId) => set((state) => ({
    activeUploads: state.activeUploads.filter((u) => u.sessionId !== sessionId)
  })),

  setWsStatus: (wsStatus) => set({ wsStatus }),

  addSyncNotification: (notif) => set((state) => ({
    syncNotifications: [notif, ...state.syncNotifications].slice(0, 50) // limit to 50
  })),

  clearNotifications: () => set({ syncNotifications: [] }),

  setDevices: (devices) => set({ devices }),
  setDeviceToken: (deviceToken) => {
    localStorage.setItem('device_token', deviceToken);
    set({ deviceToken });
  }
}));
