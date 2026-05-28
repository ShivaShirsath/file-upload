import React, { useState } from 'react';
import { useStore, FolderNode } from '../store/useStore';
import { Bell, ChevronRight, Folder, RefreshCw } from 'lucide-react';

const styles = {
  topbar: {
    height: '70px',
    backgroundColor: '#0f172a',
    borderBottom: '1px solid #1e293b',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 24px',
  },
  breadcrumbs: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '14px',
    fontWeight: '500',
    color: '#94a3b8',
  },
  breadcrumbLink: {
    color: '#3b82f6',
    cursor: 'pointer',
    textDecoration: 'none',
  },
  activeBreadcrumb: {
    color: '#f8fafc',
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    position: 'relative' as const,
  },
  notificationBtn: {
    position: 'relative' as const,
    backgroundColor: '#1e293b',
    border: 'none',
    color: '#f8fafc',
    padding: '8px',
    borderRadius: '8px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute' as const,
    top: '-4px',
    right: '-4px',
    backgroundColor: '#3b82f6',
    color: 'white',
    fontSize: '10px',
    fontWeight: '700',
    width: '18px',
    height: '18px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdown: {
    position: 'absolute' as const,
    top: '48px',
    right: 0,
    width: '320px',
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '12px',
    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
    zIndex: 1000,
    padding: '16px',
    maxHeight: '360px',
    overflowY: 'auto' as const,
  },
  dropdownHeader: {
    fontSize: '14px',
    fontWeight: '600',
    marginBottom: '12px',
    color: '#f8fafc',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownClear: {
    fontSize: '11px',
    color: '#3b82f6',
    border: 'none',
    backgroundColor: 'transparent',
    cursor: 'pointer',
  },
  dropdownItem: {
    padding: '8px 0',
    borderBottom: '1px solid #1e293b',
    fontSize: '12px',
    color: '#94a3b8',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '2px',
  },
  dropdownItemTime: {
    fontSize: '10px',
    color: '#64748b',
  }
};

export default function Topbar() {
  const store = useStore();
  const currentFolderId = useStore((state) => state.currentFolderId);
  const folderTree = useStore((state) => state.folderTree);
  const notifications = useStore((state) => state.syncNotifications);
  
  const [showNotif, setShowNotif] = useState(false);

  // Build breadcrumb list by recursively finding folder parent path
  const getBreadcrumbs = () => {
    if (!currentFolderId) return [];

    const path: { id: number; name: string }[] = [];
    
    function findPath(nodes: FolderNode[]): boolean {
      for (const node of nodes) {
        if (node.id === currentFolderId) {
          path.push({ id: node.id, name: node.name });
          return true;
        }
        if (node.subfolders && node.subfolders.length > 0) {
          if (findPath(node.subfolders)) {
            path.unshift({ id: node.id, name: node.name });
            return true;
          }
        }
      }
      return false;
    }

    findPath(folderTree);
    return path;
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <header style={styles.topbar}>
      <div style={styles.breadcrumbs}>
        <span 
          style={currentFolderId === null ? styles.activeBreadcrumb : styles.breadcrumbLink}
          onClick={() => store.setCurrentFolderId(null)}
        >
          Root
        </span>
        
        {breadcrumbs.map((folder, index) => {
          const isLast = index === breadcrumbs.length - 1;
          return (
            <React.Fragment key={folder.id}>
              <ChevronRight size={14} />
              <span
                style={isLast ? styles.activeBreadcrumb : styles.breadcrumbLink}
                onClick={() => !isLast && store.setCurrentFolderId(folder.id)}
              >
                {folder.name}
              </span>
            </React.Fragment>
          );
        })}
      </div>

      <div style={styles.actions}>
        <button 
          style={styles.notificationBtn} 
          onClick={() => setShowNotif(!showNotif)}
        >
          <Bell size={18} />
          {notifications.length > 0 && (
            <div style={styles.badge}>{notifications.length}</div>
          )}
        </button>

        {showNotif && (
          <div style={styles.dropdown}>
            <div style={styles.dropdownHeader}>
              <span>Sync Log Activities</span>
              {notifications.length > 0 && (
                <button style={styles.dropdownClear} onClick={() => store.clearNotifications()}>
                  Clear
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#64748b', textAlign: 'center', padding: '16px 0' }}>
                No recent changes synchronized.
              </div>
            ) : (
              notifications.map((notif) => (
                <div key={notif.id} style={styles.dropdownItem}>
                  <div>{notif.message}</div>
                  <div style={styles.dropdownItemTime}>
                    {new Date(notif.created_at).toLocaleTimeString()} (Seq #{notif.sequence_number})
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </header>
  );
}
