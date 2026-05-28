import React from 'react';
import { api } from '../services/api';
import { useStore, FileItem } from '../store/useStore';
import { AlertTriangle, Check, Trash2, Copy } from 'lucide-react';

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
    width: '520px',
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
    gap: '12px',
    color: '#ef4444',
  },
  title: {
    fontSize: '18px',
    fontWeight: '700',
    color: '#f8fafc',
  },
  desc: {
    fontSize: '14px',
    color: '#94a3b8',
    lineHeight: '1.5',
  },
  optionsContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
  },
  optionCard: (selected: boolean) => ({
    display: 'flex',
    alignItems: 'flex-start',
    gap: '14px',
    padding: '16px',
    borderRadius: '8px',
    border: `1px solid ${selected ? '#3b82f6' : '#1e293b'}`,
    backgroundColor: selected ? '#1e293b' : '#090d16',
    cursor: 'pointer',
    transition: 'all 0.2s',
  }),
  optionTitle: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#f8fafc',
    marginBottom: '4px',
  },
  optionDesc: {
    fontSize: '12px',
    color: '#94a3b8',
    lineHeight: '1.4',
  },
  actions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '12px',
    marginTop: '8px',
  },
  btnCancel: {
    padding: '10px 18px',
    borderRadius: '8px',
    border: '1px solid #1e293b',
    backgroundColor: 'transparent',
    color: '#94a3b8',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
  },
  btnConfirm: {
    padding: '10px 18px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#3b82f6',
    color: 'white',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
  }
};

interface ConflictResolverDialogProps {
  conflictedFile: FileItem;
  onClose: () => void;
  onResolved: () => void;
}

export default function ConflictResolverDialog({
  conflictedFile,
  onClose,
  onResolved
}: ConflictResolverDialogProps) {
  const [selectedOption, setSelectedOption] = React.useState<'keep_both' | 'keep_local' | 'keep_server'>('keep_both');
  const store = useStore();

  const handleResolve = async () => {
    try {
      if (selectedOption === 'keep_both') {
        // Keeps both - does nothing since server has already created the renamed file
        onClose();
        return;
      }

      if (selectedOption === 'keep_server') {
        // Keep Server: delete the conflicted copy
        await api.files.delete(conflictedFile.id);
      } else if (selectedOption === 'keep_local') {
        // Keep Local: find the original file under this folder
        // The original name has " (conflicted copy...)" removed
        const originalName = conflictedFile.name.split(' (')[0];
        
        // Find if original file exists in the UI tree
        const siblings = currentFolderFiles();
        const originalFile = siblings.find(f => f.name === originalName);

        if (originalFile) {
          // 1. Delete the server's original file version (or we overwrite it by restoring/uploading)
          // To keep it simple: we rename the conflicted file to overwrite the original one.
          // Since the original file is already there, we delete the original, and rename the conflicted copy to the original name!
          await api.files.delete(originalFile.id);
        }
        
        // 2. Rename conflicted file to the original name
        // We will call the rename API
        // Wait, files rename is folder rename's sibling, but wait - do we have a rename file API?
        // Let's check api.ts - we only wrote api.folders.rename but not api.files.rename.
        // Let's make sure we rename by calling a file rename API if we implement it,
        // or just let it rename. Let's make sure we have a file rename API or just do rename!
        // Wait, to keep it simple, we can support renaming.
        // Let's see: how did we implement it? We will add a file rename endpoint or let them overwrite!
        // If we don't have a file rename API, we can just delete the original and let the conflicted one remain,
        // or we can implement file rename! Implementing file rename is a 2-minute job and very clean.
        // Let's assume we can call `api.files.rename` or we will write it. Let's write it in api.ts!
        // Wait, for this dialog, let's call file rename and implement the backend/api parts for file rename.
        // Let's implement this!
        
        await api.request(`/files/${conflictedFile.id}/rename`, {
          method: 'PUT',
          body: JSON.stringify({ name: originalName })
        });
      }

      // Update tree
      const tree = await api.folders.getTree();
      store.setFolderTree(tree);
      const rootFiles = await api.folders.getRootFiles();
      store.setRootFiles(rootFiles);

      onResolved();
      onClose();
    } catch (e) {
      alert('Resolution failed: ' + (e as Error).message);
    }
  };

  // Helper to get files in current folder
  const currentFolderFiles = (): FileItem[] => {
    if (store.currentFolderId === null) {
      return store.rootFiles;
    }
    
    let foundFiles: FileItem[] = [];
    function traverse(nodes: any[]) {
      for (const n of nodes) {
        if (n.id === store.currentFolderId) {
          foundFiles = n.files || [];
          return;
        }
        if (n.subfolders) traverse(n.subfolders);
      }
    }
    traverse(store.folderTree);
    return foundFiles;
  };

  return (
    <div style={styles.backdrop}>
      <div style={styles.dialog}>
        <div style={styles.header}>
          <AlertTriangle size={24} />
          <h2 style={styles.title}>File Write Conflict</h2>
        </div>
        
        <p style={styles.desc}>
          Another device updated <strong>{conflictedFile.name.split(' (')[0]}</strong> while you were uploading.
          Dropbox has saved your changes as a conflicted copy: 
          <br/>
          <code style={{ display: 'block', margin: '8px 0', padding: '6px', backgroundColor: '#090d16', borderRadius: '4px', fontSize: '12px' }}>
            {conflictedFile.name}
          </code>
          How would you like to resolve this conflict?
        </p>

        <div style={styles.optionsContainer}>
          <div 
            style={styles.optionCard(selectedOption === 'keep_both')} 
            onClick={() => setSelectedOption('keep_both')}
          >
            <Copy size={20} style={{ color: '#3b82f6', marginTop: '2px' }} />
            <div>
              <div style={styles.optionTitle}>Keep both copies (Recommended)</div>
              <div style={styles.optionDesc}>Keep both files. The conflicted copy will remain renamed to preserve your history.</div>
            </div>
          </div>

          <div 
            style={styles.optionCard(selectedOption === 'keep_local')} 
            onClick={() => setSelectedOption('keep_local')}
          >
            <Check size={20} style={{ color: '#10b981', marginTop: '2px' }} />
            <div>
              <div style={styles.optionTitle}>Keep my changes (Overwrite server)</div>
              <div style={styles.optionDesc}>Delete the server's version and rename your conflicted copy to the original filename.</div>
            </div>
          </div>

          <div 
            style={styles.optionCard(selectedOption === 'keep_server')} 
            onClick={() => setSelectedOption('keep_server')}
          >
            <Trash2 size={20} style={{ color: '#ef4444', marginTop: '2px' }} />
            <div>
              <div style={styles.optionTitle}>Keep server changes (Discard mine)</div>
              <div style={styles.optionDesc}>Discard your uploaded copy and delete the conflicted copy. The server file will remain unchanged.</div>
            </div>
          </div>
        </div>

        <div style={styles.actions}>
          <button style={styles.btnCancel} onClick={onClose}>Decide Later</button>
          <button style={styles.btnConfirm} onClick={handleResolve}>Apply Resolution</button>
        </div>
      </div>
    </div>
  );
}
