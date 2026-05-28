import React, { useEffect } from 'react';
import { useStore } from '../store/useStore';
import { api } from '../services/api';
import { wsService } from '../services/websocket';
import FileExplorer from '../components/FileExplorer';

export default function Dashboard() {
  const store = useStore();

  useEffect(() => {
    // 1. Establish real-time WebSocket connection
    wsService.connect();

    // 2. Fetch directory tree, root files, and register device
    async function initDashboard() {
      try {
        // Fetch folder structure
        const tree = await api.folders.getTree();
        store.setFolderTree(tree);

        // Fetch root level files
        const rootFiles = await api.folders.getRootFiles();
        store.setRootFiles(rootFiles);

        // Generate and register device token if not exists
        let devToken = store.deviceToken;
        if (!devToken) {
          devToken = 'dev_' + Math.random().toString(36).substring(2, 15);
          store.setDeviceToken(devToken);
        }

        // Register device on the sync engine
        await api.sync.registerDevice('Local Device Client', devToken);
      } catch (err) {
        console.error('Failed to initialize sync environment:', err);
      }
    }

    initDashboard();

    return () => {
      // Keep WebSocket connected while logged in
    };
  }, []);

  return (
    <div style={{ height: '100%', width: '100%', overflow: 'hidden' }}>
      <FileExplorer />
    </div>
  );
}
