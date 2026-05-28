import React from 'react';
import { useStore } from '../store/useStore';
import { CloudLightning, CloudOff, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';

const styles = {
  container: {
    position: 'fixed' as const,
    bottom: '24px',
    right: '24px',
    width: '360px',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
    zIndex: 3000,
  },
  card: (status: string) => ({
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '12px',
    padding: '16px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '10px',
    transition: 'all 0.3s ease',
    borderLeft: `4px solid ${
      status === 'completed' ? '#10b981' : status === 'failed' ? '#ef4444' : '#3b82f6'
    }`
  }),
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fileName: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#f8fafc',
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: '240px',
  },
  statusText: {
    fontSize: '12px',
    color: '#94a3b8',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    textTransform: 'capitalize' as const,
  },
  progressContainer: {
    width: '100%',
    height: '6px',
    backgroundColor: '#090d16',
    borderRadius: '3px',
    overflow: 'hidden',
  },
  progressBar: (pct: number, status: string) => ({
    height: '100%',
    width: `${pct}%`,
    backgroundColor: status === 'completed' ? '#10b981' : status === 'failed' ? '#ef4444' : '#3b82f6',
    transition: 'width 0.2s ease',
  }),
  details: {
    fontSize: '11px',
    color: '#64748b',
    display: 'flex',
    justifyContent: 'space-between',
  }
};

export default function UploadProgress() {
  const activeUploads = useStore((state) => state.activeUploads);

  if (activeUploads.length === 0) return null;

  return (
    <div style={styles.container}>
      {activeUploads.map((upload) => (
        <div key={upload.sessionId} style={styles.card(upload.status)}>
          <div style={styles.cardHeader}>
            <span style={styles.fileName}>{upload.fileName}</span>
            <span style={styles.statusText}>
              {upload.status === 'uploading' && <Loader2 size={14} className="animate-spin" style={{ color: '#3b82f6' }} />}
              {upload.status === 'assembling' && <Loader2 size={14} className="animate-spin" style={{ color: '#f59e0b' }} />}
              {upload.status === 'completed' && <CheckCircle2 size={14} style={{ color: '#10b981' }} />}
              {upload.status === 'failed' && <AlertCircle size={14} style={{ color: '#ef4444' }} />}
              {upload.status}
            </span>
          </div>

          <div style={styles.progressContainer}>
            <div style={styles.progressBar(upload.progress, upload.status)} />
          </div>

          <div style={styles.details}>
            <span>
              {upload.status === 'uploading' && `Uploaded ${upload.uploadedChunksCount} of ${upload.totalChunks} chunks`}
              {upload.status === 'assembling' && 'Reassembling file on server...'}
              {upload.status === 'completed' && 'Upload completed!'}
              {upload.status === 'failed' && 'Upload failed!'}
            </span>
            <span>{Math.round(upload.progress)}%</span>
          </div>
        </div>
      ))}
    </div>
  );
}
