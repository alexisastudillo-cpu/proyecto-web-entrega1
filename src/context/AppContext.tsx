import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, Project, Task, TaskStatus } from '../types';
import { MOCK_USERS } from '../data/mockData';

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextType {
  currentUser: User;
  users: User[];
  projects: Project[];
  tasks: Task[];
  isLoading: boolean;
  simulateNetworkError: boolean;
  toasts: ToastMessage[];
  setSimulateNetworkError: (val: boolean) => void;
  switchUser: (userId: string) => void;
  addProject: (project: Omit<Project, 'id'>) => Promise<boolean>;
  updateProject: (project: Project) => Promise<boolean>;
  assignMemberToProject: (projectId: string, userId: string) => Promise<boolean>;
  removeMemberFromProject: (projectId: string, userId: string) => Promise<boolean>;
  addTask: (task: Omit<Task, 'id' | 'createdAt'>) => Promise<boolean>;
  updateTask: (task: Task) => Promise<boolean>;
  changeTaskStatus: (taskId: string, status: TaskStatus) => Promise<boolean>;
  deleteTask: (taskId: string) => Promise<boolean>;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User>(MOCK_USERS[0]);
  const [token, setToken] = useState<string>('');
  const [users, setUsers] = useState<User[]>(MOCK_USERS.slice(0, 4));
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [simulateNetworkError, setSimulateNetworkError] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (type: 'success' | 'error' | 'info', text: string) => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => dismissToast(id), 4500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const apiFetch = async (endpoint: string, options: RequestInit = {}, authToken = token) => {
    if (simulateNetworkError) {
      throw new Error('Error simulado (500): Fallo de conexión con la API.');
    }
    const res = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...options.headers,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `Error HTTP ${res.status}`);
    }
    return data;
  };

  const loadAllData = async (activeToken: string) => {
    setIsLoading(true);
    try {
      const [usersData, projectsData, tasksData] = await Promise.all([
        apiFetch('/users', {}, activeToken),
        apiFetch('/projects', {}, activeToken),
        apiFetch('/tasks', {}, activeToken),
      ]);
      setUsers(usersData);
      setProjects(projectsData);
      setTasks(tasksData);
    } catch (err: any) {
      showToast('error', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const loginAsEmail = async (email: string) => {
    setIsLoading(true);
    try {
      const data = await apiFetch(
        '/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password: 'password123' }),
        },
        ''
      );
      setToken(data.token);
      setCurrentUser(data.user);
      await loadAllData(data.token);
    } catch (err: any) {
      showToast('error', `Error de autenticación: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loginAsEmail('admin@empresa.com');
  }, []);

  const switchUser = async (userId: string) => {
    const target = users.find((u) => u.id === userId);
    if (target) {
      await loginAsEmail(target.email);
      showToast('info', `Autenticado en API como ${target.name} (${target.role})`);
    }
  };

  const addProject = async (data: Omit<Project, 'id'>) => {
    setIsLoading(true);
    try {
      await apiFetch('/projects', { method: 'POST', body: JSON.stringify(data) });
      await loadAllData(token);
      showToast('success', 'Proyecto guardado en PostgreSQL.');
      return true;
    } catch (err: any) {
      showToast('error', err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const updateProject = async (updated: Project) => {
    setIsLoading(true);
    try {
      await apiFetch(`/projects/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
      await loadAllData(token);
      showToast('success', 'Proyecto actualizado en PostgreSQL.');
      return true;
    } catch (err: any) {
      showToast('error', err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const assignMemberToProject = async (projectId: string, userId: string) => {
    setIsLoading(true);
    try {
      await apiFetch(`/projects/${projectId}/members`, {
        method: 'POST',
        body: JSON.stringify({ userId }),
      });
      await loadAllData(token);
      showToast('success', 'Integrante asignado en base de datos.');
      return true;
    } catch (err: any) {
      showToast('error', err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const removeMemberFromProject = async (projectId: string, userId: string) => {
    setIsLoading(true);
    try {
      await apiFetch(`/projects/${projectId}/members/${userId}`, { method: 'DELETE' });
      await loadAllData(token);
      showToast('info', 'Integrante removido del proyecto.');
      return true;
    } catch (err: any) {
      showToast('error', err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const addTask = async (data: Omit<Task, 'id' | 'createdAt'>) => {
    setIsLoading(true);
    try {
      await apiFetch('/tasks', { method: 'POST', body: JSON.stringify(data) });
      await loadAllData(token);
      showToast('success', 'Tarea creada en PostgreSQL.');
      return true;
    } catch (err: any) {
      showToast('error', err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const updateTask = async (updated: Task) => {
    setIsLoading(true);
    try {
      await apiFetch(`/tasks/${updated.id}`, { method: 'PUT', body: JSON.stringify(updated) });
      await loadAllData(token);
      showToast('success', 'Tarea actualizada en PostgreSQL.');
      return true;
    } catch (err: any) {
      showToast('error', err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const changeTaskStatus = async (taskId: string, status: TaskStatus) => {
    setIsLoading(true);
    try {
      await apiFetch(`/tasks/${taskId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAllData(token);
      showToast('success', 'Estado actualizado e historial registrado.');
      return true;
    } catch (err: any) {
      showToast('error', err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const deleteTask = async (taskId: string) => {
    setIsLoading(true);
    try {
      await apiFetch(`/tasks/${taskId}`, { method: 'DELETE' });
      await loadAllData(token);
      showToast('info', 'Tarea eliminada de PostgreSQL.');
      return true;
    } catch (err: any) {
      showToast('error', err.message);
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        users,
        projects,
        tasks,
        isLoading,
        simulateNetworkError,
        toasts,
        setSimulateNetworkError,
        switchUser,
        addProject,
        updateProject,
        assignMemberToProject,
        removeMemberFromProject,
        addTask,
        updateTask,
        changeTaskStatus,
        deleteTask,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp debe usarse dentro de AppProvider');
  return ctx;
};