import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useStore } from '../store/useStore';
import Sidebar from '../components/Sidebar';
import Topbar from '../components/Topbar';
import UploadProgress from '../components/UploadProgress';

const styles = {
  layoutContainer: {
    display: 'flex',
    height: '100vh',
    width: '100vw',
    backgroundColor: '#090d16',
    color: '#f8fafc',
    overflow: 'hidden',
  },
  contentWrapper: {
    display: 'flex',
    flexDirection: 'column' as const,
    flex: 1,
    height: '100%',
    overflow: 'hidden',
  },
  mainContent: {
    flex: 1,
    padding: '24px',
    overflowY: 'auto' as const,
  }
};

export default function MainLayout() {
  const token = useStore((state) => state.token);

  // Protected route check
  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div style={styles.layoutContainer}>
      <Sidebar />
      <div style={styles.contentWrapper}>
        <Topbar />
        <main style={styles.mainContent}>
          <Outlet />
        </main>
      </div>
      <UploadProgress />
    </div>
  );
}
