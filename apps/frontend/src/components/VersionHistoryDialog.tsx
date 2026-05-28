import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useStore, FileItem } from '../store/useStore';
import { Clock, Download, RefreshCw, X } from 'lucide-react';

const styles = {
  backdrop: {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2000,
  },
  dialog: {
    width: '600px',
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '12px',
    padding: '24px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottom: '1px solid #1e293b',
    paddingBottom: '12px',
  },
  title: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#f8fafc',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#94a3b8',
    cursor: 'pointer',
  },
  list: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
    maxHeight: '350px',
    overflowY: 'auto' as const,
    paddingRight: '4px',
  },
  item: (isCurrent: boolean) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    backgroundColor: isCurrent ? '#1e293b' : '#090d16',
    border: `1px solid ${isCurrent ? '#3b82f6' : '#1e293b'}`,
    borderRadius: '8px',
  }),
  versionInfo: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
  },
  versionLabel: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#f8fafc',
  },
  versionMeta: {
    fontSize: '12px',
    color: '#94a3b8',
    display: 'flex',
    gap: '12px',
  },
  badgeCurrent: {
    fontSize: '10px',
    backgroundColor: '#3b82f6',
    color: 'white',
    padding: '2px 6px',
    borderRadius: '4px',
    fontWeight: '600',
  },
  actions: {
    display: 'flex',
    gap: '8px',
  },
  btnAction: {
    padding: '8px',
    borderRadius: '6px',
    border: '1px solid #1e293b',
    backgroundColor: '#1e293b',
    color: '#f8fafc',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.2s',
  }
};

interface VersionHistoryDialogProps {
  file: FileItem;
  onClose: () => void;
  onRestored: () => void;
}

interface Version {
  id: number;
  file_id: number;
  version_number: number;
  checksum: string;
  size: number;
  created_at: string;
}

export default function VersionHistoryDialog({
  file,
  onClose,
  onRestored
}: VersionHistoryDialogProps) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(true);
  const store = useStore();

  useEffect(() => {
    async function loadVersions() {
      try {
        const data = await api.files.getVersions(file.id);
        setVersions(data);
      } catch (err) {
        alert('Failed to load version history');
      } finally {
        setLoading(false);
      }
    }
    loadVersions();
  }, [file.id]);

  const handleRestore = async (versionId: number) => {
    if (!confirm('Are you sure you want to restore this version?')) return;
    try {
      await api.files.restoreVersion(file.id, versionId);
      
      // Update store tree
      const tree = await api.folders.getTree();
      store.setFolderTree(tree);
      const rootFiles = await api.folders.getRootFiles();
      store.setRootFiles(rootFiles);

      onRestored();
      onClose();
    } catch (err) {
      alert('Failed to restore version: ' + (err as Error).message);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div style={styles.backdrop}>
      <div style={styles.dialog}>
        <div style={styles.header}>
          <div style={styles.title}>
            <Clock size={20} style={{ color: '#3b82f6' }} />
            <span>Version History: {file.name}</span>
          </div>
          <button style={styles.closeBtn} onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
            Loading versions...
          </div>
        ) : (
          <div style={styles.list}>
            {versions.map((ver) => {
              const isCurrent = file.current_version_id === ver.id;
              return (
                <div key={ver.id} style={styles.item(isCurrent)}>
                  <div style={styles.versionInfo}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={styles.versionLabel}>Version {ver.version_number}</span>
                      {isCurrent && <span style={styles.badgeCurrent}>Active</span>}
                    </div>
                    <div style={styles.versionMeta}>
                      <span>{formatSize(ver.size)}</span>
                      <span>{new Date(ver.created_at).toLocaleString()}</span>
                    </div>
                    <div style={{ fontSize: '10px', color: '#64748b', fontFamily: 'monospace' }}>
                      Hash: {ver.checksum.substring(0, 16)}...
                    </div>
                  </div>

                  <div style={styles.actions}>
                    <a
                      href={api.files.getDownloadUrl(file.id, ver.id)}
                      download
                      style={{ textDecoration: 'none' }}
                      title="Download this version"
                    >
                      <div style={styles.btnAction}>
                        <Download size={16} />
                      </div>
                    </a>

                    {!isCurrent && (
                      <button
                        style={{ ...styles.btnAction, backgroundColor: '#1d4ed8', borderColor: '#1d4ed8' }}
                        title="Restore this version"
                        onClick={() => handleRestore(ver.id)}
                      >
                        <RefreshCw size={16} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
