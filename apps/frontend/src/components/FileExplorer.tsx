import React, { useState } from 'react';
import { useStore, FolderNode, FileItem } from '../store/useStore';
import { api } from '../services/api';
import { uploadFile } from '../services/upload';
import ConflictResolverDialog from './ConflictResolverDialog';
import VersionHistoryDialog from './VersionHistoryDialog';
import { 
  Folder, File, Upload, FolderPlus, Download, 
  Trash2, Edit, AlertTriangle, Clock, ArrowLeft, ChevronRight
} from 'lucide-react';

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px',
    height: '100%',
  },
  toolbar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: '24px',
    fontWeight: '700',
    color: '#f8fafc',
  },
  btnGroup: {
    display: 'flex',
    gap: '12px',
  },
  btnPrimary: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 18px',
    backgroundColor: '#3b82f6',
    border: 'none',
    borderRadius: '8px',
    color: 'white',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  btnSecondary: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 18px',
    backgroundColor: '#1e293b',
    border: '1px solid #334155',
    borderRadius: '8px',
    color: '#f8fafc',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  dropzone: (isOver: boolean) => ({
    border: `2px dashed ${isOver ? '#3b82f6' : '#334155'}`,
    borderRadius: '12px',
    padding: '40px',
    textAlign: 'center' as const,
    backgroundColor: isOver ? 'rgba(59, 130, 246, 0.1)' : 'rgba(15, 23, 42, 0.5)',
    color: '#94a3b8',
    cursor: 'pointer',
    transition: 'all 0.2s',
  }),
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: '16px',
    overflowY: 'auto' as const,
    maxHeight: 'calc(100vh - 280px)',
    paddingBottom: '20px',
  },
  card: {
    backgroundColor: '#0f172a',
    border: '1px solid #1e293b',
    borderRadius: '10px',
    padding: '16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    transition: 'transform 0.2s, border-color 0.2s',
    cursor: 'pointer',
    ':hover': {
      transform: 'translateY(-2px)',
      borderColor: '#3b82f6',
    }
  },
  cardContent: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    flex: 1,
    overflow: 'hidden',
  },
  cardName: {
    fontSize: '14px',
    fontWeight: '500',
    color: '#f8fafc',
    whiteSpace: 'nowrap' as const,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  cardMeta: {
    fontSize: '11px',
    color: '#64748b',
    marginTop: '2px',
  },
  cardActions: {
    display: 'flex',
    gap: '4px',
    alignItems: 'center',
  },
  iconBtn: (color = '#94a3b8') => ({
    background: 'none',
    border: 'none',
    color,
    padding: '6px',
    borderRadius: '6px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.2s',
  }),
  badgeConflict: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    color: '#ef4444',
    fontSize: '10px',
    fontWeight: '600',
    padding: '2px 6px',
    borderRadius: '4px',
    marginTop: '4px',
    border: '1px solid rgba(239, 68, 68, 0.2)',
  }
};

export default function FileExplorer() {
  const store = useStore();
  const currentFolderId = useStore((state) => state.currentFolderId);
  const folderTree = useStore((state) => state.folderTree);
  const rootFiles = useStore((state) => state.rootFiles);

  const [dragOver, setDragOver] = useState(false);
  const [selectedFileForConflict, setSelectedFileForConflict] = useState<FileItem | null>(null);
  const [selectedFileForHistory, setSelectedFileForHistory] = useState<FileItem | null>(null);

  // Traverse tree to get current node
  const getCurrentFolder = (): FolderNode | null => {
    if (currentFolderId === null) return null;

    let found: FolderNode | null = null;
    function traverse(nodes: FolderNode[]) {
      for (const node of nodes) {
        if (node.id === currentFolderId) {
          found = node;
          return;
        }
        if (node.subfolders) traverse(node.subfolders);
      }
    }
    traverse(folderTree);
    return found;
  };

  const currentFolder = getCurrentFolder();
  const displayedFolders = currentFolder ? currentFolder.subfolders : folderTree;
  const displayedFiles = currentFolder ? currentFolder.files : rootFiles;

  const refreshTree = async () => {
    try {
      const tree = await api.folders.getTree();
      store.setFolderTree(tree);
      const rootFiles = await api.folders.getRootFiles();
      store.setRootFiles(rootFiles);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreateFolder = async () => {
    const name = prompt('Enter folder name:');
    if (!name) return;
    try {
      await api.folders.create(name, currentFolderId);
      await refreshTree();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const handleDeleteFolder = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this folder recursively?')) return;
    try {
      await api.folders.delete(id);
      await refreshTree();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const handleRenameFolder = async (id: number, currentName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const name = prompt('Rename folder to:', currentName);
    if (!name || name === currentName) return;
    try {
      await api.folders.rename(id, name);
      await refreshTree();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const handleDeleteFile = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this file?')) return;
    try {
      await api.files.delete(id);
      await refreshTree();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const handleRenameFile = async (id: number, currentName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const name = prompt('Rename file to:', currentName);
    if (!name || name === currentName) return;
    try {
      await api.request(`/files/${id}/rename`, {
        method: 'PUT',
        body: JSON.stringify({ name })
      });
      await refreshTree();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    // Simulate multiple device names using standard browser tags
    const deviceName = store.devices[0]?.name || 'Web Browser Interface';
    
    for (let i = 0; i < files.length; i++) {
      try {
        await uploadFile(files[i], currentFolderId, deviceName);
      } catch (err) {
        alert(`Upload failed for ${files[i].name}: ${(err as Error).message}`);
      }
    }
    await refreshTree();
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFileUpload(e.dataTransfer.files);
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const isConflicted = (file: FileItem) => {
    return file.name.includes('conflicted copy');
  };

  return (
    <div style={styles.container}>
      <div style={styles.toolbar}>
        <div>
          <h1 style={styles.title}>{currentFolder ? currentFolder.name : 'Root Directory'}</h1>
          <div style={{ fontSize: '13px', color: '#64748b', marginTop: '4px' }}>
            {displayedFolders.length} folders, {displayedFiles.length} files
          </div>
        </div>

        <div style={styles.btnGroup}>
          <button style={styles.btnSecondary} onClick={handleCreateFolder}>
            <FolderPlus size={16} />
            New Folder
          </button>
          
          <label style={styles.btnPrimary}>
            <Upload size={16} />
            Upload File
            <input 
              type="file" 
              multiple 
              style={{ display: 'none' }} 
              onChange={(e) => handleFileUpload(e.target.files)} 
            />
          </label>
        </div>
      </div>

      {currentFolderId !== null && (
        <div>
          <button 
            style={{ ...styles.btnSecondary, padding: '6px 12px', fontSize: '12px' }}
            onClick={() => {
              if (currentFolder) {
                store.setCurrentFolderId(currentFolder.parent_id);
              }
            }}
          >
            <ArrowLeft size={14} />
            Back to Parent
          </button>
        </div>
      )}

      {/* Drag & Drop File Zone */}
      <div 
        style={styles.dropzone(dragOver)}
        onDragOver={handleDragOver}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => {
          const el = document.createElement('input');
          el.type = 'file';
          el.multiple = true;
          el.onchange = (e) => handleFileUpload((e.target as HTMLInputElement).files);
          el.click();
        }}
      >
        <Upload size={32} style={{ color: '#475569', marginBottom: '12px' }} />
        <p style={{ fontWeight: '500', color: '#f1f5f9' }}>Drag & Drop files here, or click to upload</p>
        <p style={{ fontSize: '12px', marginTop: '6px' }}>Files are split into 5MB chunks and verified automatically</p>
      </div>

      {/* Folders and Files Grid */}
      {displayedFolders.length === 0 && displayedFiles.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#475569' }}>
          This folder is empty. Drop files above to upload!
        </div>
      ) : (
        <div style={styles.grid}>
          {/* Render Folders */}
          {displayedFolders.map((folder) => (
            <div 
              key={folder.id} 
              style={styles.card}
              onClick={() => store.setCurrentFolderId(folder.id)}
            >
              <div style={styles.cardContent}>
                <Folder style={{ color: '#3b82f6', flexShrink: 0 }} size={24} />
                <div style={{ overflow: 'hidden' }}>
                  <div style={styles.cardName}>{folder.name}</div>
                  <div style={styles.cardMeta}>Directory</div>
                </div>
              </div>

              <div style={styles.cardActions}>
                <button 
                  style={styles.iconBtn('#64748b')} 
                  onClick={(e) => handleRenameFolder(folder.id, folder.name, e)}
                  title="Rename"
                >
                  <Edit size={14} />
                </button>
                <button 
                  style={styles.iconBtn('#ef4444')} 
                  onClick={(e) => handleDeleteFolder(folder.id, e)}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}

          {/* Render Files */}
          {displayedFiles.map((file) => (
            <div 
              key={file.id} 
              style={styles.card}
              onClick={() => setSelectedFileForHistory(file)}
            >
              <div style={styles.cardContent}>
                <File style={{ color: '#64748b', flexShrink: 0 }} size={24} />
                <div style={{ overflow: 'hidden' }}>
                  <div style={styles.cardName}>{file.name}</div>
                  <div style={styles.cardMeta}>
                    {formatSize(file.size)} • {new Date(file.updated_at).toLocaleDateString()}
                  </div>
                  {isConflicted(file) && (
                    <div 
                      style={styles.badgeConflict}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFileForConflict(file);
                      }}
                      title="Click to resolve this write collision conflict"
                    >
                      <AlertTriangle size={10} />
                      Conflict Detected
                    </div>
                  )}
                </div>
              </div>

              <div style={styles.cardActions}>
                <a
                  href={api.files.getDownloadUrl(file.id)}
                  download
                  onClick={(e) => e.stopPropagation()}
                  style={{ textDecoration: 'none' }}
                  title="Download File"
                >
                  <div style={styles.iconBtn('#3b82f6')}>
                    <Download size={14} />
                  </div>
                </a>
                
                <button 
                  style={styles.iconBtn('#64748b')} 
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFileForHistory(file);
                  }}
                  title="Version History"
                >
                  <Clock size={14} />
                </button>

                <button 
                  style={styles.iconBtn('#64748b')} 
                  onClick={(e) => handleRenameFile(file.id, file.name, e)}
                  title="Rename"
                >
                  <Edit size={14} />
                </button>

                <button 
                  style={styles.iconBtn('#ef4444')} 
                  onClick={(e) => handleDeleteFile(file.id, e)}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Conflict Resolution Dialog */}
      {selectedFileForConflict && (
        <ConflictResolverDialog 
          conflictedFile={selectedFileForConflict}
          onClose={() => setSelectedFileForConflict(null)}
          onResolved={refreshTree}
        />
      )}

      {/* Version History Dialog */}
      {selectedFileForHistory && (
        <VersionHistoryDialog 
          file={selectedFileForHistory}
          onClose={() => setSelectedFileForHistory(null)}
          onRestored={refreshTree}
        />
      )}
    </div>
  );
}
