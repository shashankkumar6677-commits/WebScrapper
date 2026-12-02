import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('ws_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('ws_token')));

  useEffect(() => {
    const token = localStorage.getItem('ws_token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        localStorage.setItem('ws_user', JSON.stringify(res.data.user));
      })
      .catch(() => {
        localStorage.removeItem('ws_token');
        localStorage.removeItem('ws_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('ws_token', data.token);
    localStorage.setItem('ws_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (name, email, password, confirmPassword) => {
    const { data } = await api.post('/auth/register', {
      name,
      email,
      password,
      confirmPassword,
    });
    return data;
  };

  const verifyEmail = async (email, code) => {
    const { data } = await api.post('/auth/verify-email', { email, code });
    localStorage.setItem('ws_token', data.token);
    localStorage.setItem('ws_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const resendVerification = async (email) => {
    const { data } = await api.post('/auth/resend-verification', { email });
    return data.message;
  };

  const logout = () => {
    localStorage.removeItem('ws_token');
    localStorage.removeItem('ws_user');
    setUser(null);
  };

  const deleteAccount = async () => {
    await api.delete('/auth/me');
    logout();
  };

  const updateProfile = async (name) => {
    const { data } = await api.patch('/auth/profile', { name });
    localStorage.setItem('ws_user', JSON.stringify(data.user));
    setUser(data.user);
    return data;
  };

  const changePassword = async (currentPassword, newPassword, confirmNewPassword) => {
    const { data } = await api.patch('/auth/password', {
      currentPassword,
      newPassword,
      confirmNewPassword,
    });
    return data.message;
  };

  const requestEmailChange = async (newEmail, currentPassword) => {
    const { data } = await api.post('/auth/change-email/request', {
      newEmail,
      currentPassword,
    });
    return data;
  };

  const verifyEmailChange = async (code) => {
    const { data } = await api.post('/auth/change-email/verify', { code });
    localStorage.setItem('ws_user', JSON.stringify(data.user));
    setUser(data.user);
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        verifyEmail,
        resendVerification,
        logout,
        deleteAccount,
        updateProfile,
        changePassword,
        requestEmailChange,
        verifyEmailChange,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

