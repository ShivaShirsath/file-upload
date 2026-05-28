import React from 'react';
import { useStore } from '../store/useStore';
import { wsService } from '../services/websocket';
import { HardDrive, LogOut, Radio, RefreshCw, Smartphone } from 'lucide-react';

const styles = {
  sidebar: {
    width: '260px',
    backgroundColor: '#0f172a',
    borderRight: '1px solid #1e293b',
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100%',
    padding: '24px 16px',
  },
  logoContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '32px',
    paddingLeft: '8px',
  },
  logoIcon: {
    color: '#3b82f6',
    width: '28px',
    height: '28px',
  },
  logoText: {
    fontSize: '20px',
    fontWeight: '700',
    letterSpacing: '-0.5px',
    background: 'linear-gradient(90deg, #3b82f6, #60a5fa)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  navSection: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
    flex: 1,
  },
  navItem: (active: boolean) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px',
    borderRadius: '8px',
    cursor: 'pointer',
    backgroundColor: active ? '#1e293b' : 'transparent',
    color: active ? '#f8fafc' : '#94a3b8',
    fontSize: '14px',
    fontWeight: '500',
    transition: 'all 0.2s ease',
    border: 'none',
    width: '100%',
    textAlign: 'left' as const,
    outline: 'none',
  }),
  bottomSection: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '16px',
    paddingTop: '16px',
    borderTop: '1px solid #1e293b',
  },
  connectionStatus: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '8px 12px',
    borderRadius: '6px',
    backgroundColor: '#090d16',
    fontSize: '12px',
  },
  statusIndicator: (status: string) => ({
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: status === 'connected' ? '#10b981' : status === 'connecting' ? '#f59e0b' : '#ef4444',
  }),
  userEmail: {
    fontSize: '12px',
    color: '#94a3b8',
    textOverflow: 'ellipsis',
    overflow: 'hidden',
    whiteSpace: 'nowrap' as const,
    padding: '0 4px',
  },
  logoutBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '10px 12px',
    borderRadius: '8px',
    cursor: 'pointer',
    backgroundColor: 'transparent',
    color: '#f87171',
    fontSize: '14px',
    fontWeight: '500',
    border: 'none',
    width: '100%',
    textAlign: 'left' as const,
    transition: 'all 0.2s',
  }
};

export default function Sidebar() {
  const store = useStore();
  const currentFolderId = useStore((state) => state.currentFolderId);
  const user = useStore((state) => state.user);
  const wsStatus = useStore((state) => state.wsStatus);

  const handleLogout = () => {
    wsService.disconnect();
    store.logout();
  };

  return (
    <aside style={styles.sidebar}>
      <div style={styles.logoContainer}>
        <HardDrive style={styles.logoIcon} />
        <span style={styles.logoText}>Dropbox LLD</span>
      </div>

      <nav style={styles.navSection}>
        <button
          style={styles.navItem(currentFolderId === null)}
          onClick={() => store.setCurrentFolderId(null)}
        >
          <HardDrive size={18} />
          All Files
        </button>
        
        {/* Placeholder navigation showing local devices simulation */}
        <button
          style={styles.navItem(false)}
          onClick={() => alert("Simulation device manager: Active devices are logged in SQLite/Postgres. Modify .env to simulate multiple devices.")}
        >
          <Smartphone size={18} />
          Linked Devices
        </button>
      </nav>

      <div style={styles.bottomSection}>
        <div style={styles.connectionStatus}>
          <div style={styles.statusIndicator(wsStatus)} />
          <span style={{ textTransform: 'capitalize', color: '#94a3b8' }}>
            Sync Engine: {wsStatus}
          </span>
        </div>
        
        <div style={styles.userEmail}>
          Logged in: {user?.email}
        </div>

        <button style={styles.logoutBtn} onClick={handleLogout}>
          <LogOut size={16} />
          Logout
        </button>
      </div>
    </aside>
  );
}
