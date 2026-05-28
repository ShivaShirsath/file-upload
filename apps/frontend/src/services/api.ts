const API_BASE_URL = 'http://localhost:8000';

function getHeaders() {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export const api = {
  baseUrl: API_BASE_URL,

  async request(endpoint: string, options: RequestInit = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const headers = { ...getHeaders(), ...options.headers };
    
    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 204) {
      return null;
    }

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || 'Request failed');
    }
    return data;
  },

  auth: {
    async register(email: string, password: string) {
      return api.request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
    },

    async login(email: string, password: string) {
      return api.request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
    }
  },

  folders: {
    async getTree() {
      return api.request('/folders/tree');
    },

    async getRootFiles() {
      return api.request('/folders/root-files');
    },

    async create(name: string, parentId: number | null) {
      return api.request('/folders', {
        method: 'POST',
        body: JSON.stringify({ name, parent_id: parentId }),
      });
    },

    async rename(id: number, name: string) {
      return api.request(`/folders/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ name }),
      });
    },

    async delete(id: number) {
      return api.request(`/folders/${id}`, {
        method: 'DELETE',
      });
    }
  },

  files: {
    async delete(id: number) {
      return api.request(`/files/${id}`, {
        method: 'DELETE',
      });
    },

    async getVersions(id: number) {
      return api.request(`/files/${id}/versions`);
    },

    async restoreVersion(fileId: number, versionId: number) {
      return api.request(`/files/${fileId}/restore/${versionId}`, {
        method: 'POST',
      });
    },

    getDownloadUrl(fileId: number, versionId?: number): string {
      const token = localStorage.getItem('token') || '';
      let url = `${API_BASE_URL}/files/${fileId}/download?token=${encodeURIComponent(token)}`;
      if (versionId) {
        url += `&version_id=${version_id}`;
      }
      return url;
    }
  },

  sync: {
    async registerDevice(name: string, deviceToken: string) {
      return api.request('/sync/devices', {
        method: 'POST',
        body: JSON.stringify({ name, device_token: deviceToken }),
      });
    },

    async catchup(deviceToken: string, lastSeq: number) {
      return api.request('/sync/events', {
        method: 'POST',
        body: JSON.stringify({
          device_token: deviceToken,
          last_sequence_number: lastSeq
        }),
      });
    }
  }
};
