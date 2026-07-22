import React, { useState } from 'react';
import Login from './components/Login';
import CustomerDashboard from './components/CustomerDashboard';
import ProviderPortal from './components/ProviderPortal';

function App() {
  const [user, setUser] = useState(null);

  const handleLogout = () => {
    setUser(null);
  };

  return (
    <>
      {!user && <Login onLogin={setUser} />}
      {user && user.role === 'customer' && <CustomerDashboard user={user} onLogout={handleLogout} />}
      {user && user.role === 'provider' && <ProviderPortal user={user} onLogout={handleLogout} />}
    </>
  );
}

export default App;
