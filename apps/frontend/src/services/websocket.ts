import { useStore } from '../store/useStore';
import { api } from './api';

let socket: WebSocket | null = null;
let reconnectTimeout: number | null = null;
let reconnectAttempts = 0;

export const wsService = {
  connect() {
    const store = useStore.getState();
    const token = store.token;

    if (!token) {
      this.disconnect();
      return;
    }

    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    store.setWsStatus('connecting');

    const wsUrl = `${api.baseUrl.replace(/^http/, 'ws')}/sync/ws?token=${encodeURIComponent(token)}`;
    socket = new WebSocket(wsUrl);

    socket.onopen = () => {
      store.setWsStatus('connected');
      reconnectAttempts = 0;
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
      }
      // Send initial ping to keep-alive
      socket?.send(JSON.stringify({ type: 'ping' }));
    };

    socket.onmessage = async (event) => {
      try {
        const data = JSON.parse(event.data);
        
        if (data.type === 'pong') {
          return;
        }

        if (data.type === 'sync_event') {
          const syncEvent = data.event;
          
          // Formulate message based on event type
          let msg = `Sync change: ${syncEvent.event_type}`;
          if (syncEvent.event_type.startsWith('FILE')) {
            msg = `File change detected. Syncing...`;
          } else if (syncEvent.event_type.startsWith('FOLDER')) {
            msg = `Folder structure updated. Syncing...`;
          }

          // Add to notifications
          store.addSyncNotification({
            id: syncEvent.id,
            event_type: syncEvent.event_type,
            file_id: syncEvent.file_id,
            folder_id: syncEvent.folder_id,
            version_id: syncEvent.version_id,
            sequence_number: syncEvent.sequence_number,
            created_at: syncEvent.created_at || new Date().toISOString(),
            message: msg
          });

          // Trigger tree update in store
          try {
            const tree = await api.folders.getTree();
            store.setFolderTree(tree);
            
            const rootFiles = await api.folders.getRootFiles();
            store.setRootFiles(rootFiles);
          } catch (e) {
            console.error('Failed to sync folder tree after event', e);
          }
        }
      } catch (err) {
        console.error('Error parsing WebSocket message', err);
      }
    };

    socket.onclose = () => {
      store.setWsStatus('disconnected');
      this.attemptReconnect();
    };

    socket.onerror = () => {
      store.setWsStatus('disconnected');
    };
  },

  disconnect() {
    if (reconnectTimeout) {
      clearTimeout(reconnectTimeout);
      reconnectTimeout = null;
    }
    if (socket) {
      socket.onclose = null; // prevent reconnect loop
      socket.close();
      socket = null;
    }
    useStore.getState().setWsStatus('disconnected');
  },

  attemptReconnect() {
    const store = useStore.getState();
    if (!store.token) return; // don't reconnect if logged out

    reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000); // capped at 30s
    
    if (reconnectTimeout) clearTimeout(reconnectTimeout);
    
    reconnectTimeout = window.setTimeout(() => {
      this.connect();
    }, delay);
  }
};

// Ping interval to keep connection alive (every 30 seconds)
setInterval(() => {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ type: 'ping' }));
  }
}, 30000);
