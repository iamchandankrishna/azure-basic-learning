import { Navigate, Route, Routes } from 'react-router-dom';
import Profile from '../features/auth/Profile';
import Users from '../features/users/Users';

function App() {
  return (
    <Routes>
      <Route path="/profile" element={<Profile />} />

      <Route path="/users" element={<Users />} />
      <Route path="*" element={<Navigate to="/profile" replace />} />
    </Routes>
  );
}

export default App;
