import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DataProvider, useData } from './context/DataContext';
import Landing from './pages/Landing';
import AdminDashboard from './pages/AdminDashboard';
import JudgeDashboard from './pages/JudgeDashboard';
import TestLogic from './pages/TestLogic';

// Protected Route Components
const AdminRoute = ({ children }) => {
  const { currentUser } = useData();
  if (!currentUser || currentUser.type !== 'admin') {
    return <Navigate to="/" replace />;
  }
  return children;
};

const JudgeRoute = ({ children }) => {
  const { currentUser } = useData();
  if (!currentUser || currentUser.type !== 'judge') {
    return <Navigate to="/" replace />;
  }
  return children;
};

function App() {
  return (
    <DataProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/test" element={<TestLogic />} />
          <Route 
            path="/admin" 
            element={
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            } 
          />
          <Route 
            path="/judge" 
            element={
              <JudgeRoute>
                <JudgeDashboard />
              </JudgeRoute>
            } 
          />
        </Routes>
      </BrowserRouter>
    </DataProvider>
  );
}

export default App;
