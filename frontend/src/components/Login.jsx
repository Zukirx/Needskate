import React, { useState } from 'react';

const AVAILABLE_TRADES = [
  { id: 'plumber', label: 'Plumber' },
  { id: 'electrician', label: 'Electrician' },
  { id: 'carpenter', label: 'Carpenter (Woodwork)' },
  { id: 'cleaner', label: 'Cleaning Service' }
];

const Login = ({ onLogin }) => {
  const [isSignup, setIsSignup] = useState(false);
  const [isProvider, setIsProvider] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    aadhar: '',
    trades: []
  });
  const [error, setError] = useState('');

  const handleChange = (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFormData({
      ...formData,
      [e.target.name]: value
    });
  };

  const handleTradeToggle = (tradeId) => {
    setFormData(prev => {
      const trades = prev.trades.includes(tradeId)
        ? prev.trades.filter(t => t !== tradeId)
        : [...prev.trades, tradeId];
      return { ...prev, trades };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    if (isSignup && isProvider && formData.trades.length === 0) {
      setError('Please select at least one trade.');
      return;
    }

    const endpoint = isSignup ? '/api/signup' : '/api/login';
    const payload = {
      ...formData,
      role: isProvider ? 'provider' : 'customer'
    };

    try {
      const response = await fetch(`http://localhost:8081${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await response.json();
      
      if (response.ok) {
        onLogin(data.user);
      } else {
        setError(data.error || 'Authentication failed');
      }
    } catch (err) {
      setError('Could not connect to the server');
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="card auth-box animate-slide-up" style={{paddingTop: '1rem'}}>
        <img 
          src="/login_banner.png" 
          alt="Needskate Services" 
          style={{width: '100%', height: '180px', objectFit: 'cover', borderRadius: '12px', marginBottom: '1.5rem'}}
        />
        <h2 className="text-center" style={{color: 'var(--primary)', marginBottom: '0.5rem'}}>Needskate</h2>
        <p className="text-center form-label mb-4">
          {isSignup ? 'Create a new account' : 'Welcome back!'}
        </p>

        <div className="tabs">
          <div className={`tab ${!isSignup ? 'active' : ''}`} onClick={() => setIsSignup(false)}>Sign In</div>
          <div className={`tab ${isSignup ? 'active' : ''}`} onClick={() => setIsSignup(true)}>Sign Up</div>
        </div>

        {error && <div className="badge badge-orange text-center mb-4" style={{width: '100%', padding: '0.75rem', background: '#fee2e2', color: '#dc2626'}}>{error}</div>}
        
        <form onSubmit={handleSubmit}>
          {isSignup && (
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input type="text" name="name" className="form-input" placeholder="John Doe" value={formData.name} onChange={handleChange} required={isSignup} />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input type="email" name="email" className="form-input" placeholder="john@example.com" value={formData.email} onChange={handleChange} required />
          </div>

          <div className="form-group" style={{ position: 'relative' }}>
            <label className="form-label">Password</label>
            <input 
              type={showPassword ? 'text' : 'password'} 
              name="password" 
              className="form-input" 
              placeholder="••••••••" 
              value={formData.password} 
              onChange={handleChange} 
              required 
            />
            <button 
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={{
                position: 'absolute',
                right: '1rem',
                top: '38px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-muted)'
              }}
            >
              {showPassword ? '👁️' : '🙈'}
            </button>
            {isSignup && (
              <div style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ color: formData.password.length >= 8 ? '#10b981' : 'var(--text-muted)' }}>
                  {formData.password.length >= 8 ? '✅' : '❌'} At least 8 characters
                </div>
                <div style={{ color: /[A-Z]/.test(formData.password) ? '#10b981' : 'var(--text-muted)' }}>
                  {/[A-Z]/.test(formData.password) ? '✅' : '❌'} At least 1 uppercase letter
                </div>
                <div style={{ color: /[0-9]/.test(formData.password) ? '#10b981' : 'var(--text-muted)' }}>
                  {/[0-9]/.test(formData.password) ? '✅' : '❌'} At least 1 number
                </div>
                <div style={{ color: /[!@#$%^&*]/.test(formData.password) ? '#10b981' : 'var(--text-muted)' }}>
                  {/[!@#$%^&*]/.test(formData.password) ? '✅' : '❌'} At least 1 special character
                </div>
              </div>
            )}
          </div>

          {isSignup && (
            <div className="form-group">
              <label className="form-label">Phone Number (Indian)</label>
              <input 
                type="tel" 
                name="phone" 
                className="form-input" 
                placeholder="9876543210" 
                value={formData.phone} 
                onChange={handleChange} 
                required={isSignup} 
                pattern="^[6-9]\d{9}$"
                maxLength="10"
                title="Must be exactly 10 digits starting with 6, 7, 8, or 9"
              />
            </div>
          )}

          {isSignup && (
            <div className="form-group" style={{display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1rem'}}>
              <input 
                type="checkbox" 
                id="isProvider"
                checked={isProvider} 
                onChange={(e) => setIsProvider(e.target.checked)} 
                style={{width: '1.2rem', height: '1.2rem', accentColor: 'var(--primary)'}}
              />
              <label htmlFor="isProvider" style={{fontWeight: 600, color: 'var(--text-main)'}}>I am a Service Provider</label>
            </div>
          )}

          {isSignup && isProvider && (
            <div className="animate-slide-up" style={{background: '#f9f9f9', padding: '1rem', borderRadius: '12px', border: '1px solid var(--border-light)', marginTop: '1rem', marginBottom: '1rem'}}>
              <div className="form-group">
                <label className="form-label">Aadhar Number (12 digits)</label>
                <input type="text" name="aadhar" className="form-input" placeholder="1234 5678 9012" value={formData.aadhar} onChange={handleChange} required={isProvider} minLength="12" maxLength="12"/>
              </div>
              <div className="form-group mb-4">
                <label className="form-label">Select Your Trades (Select multiple)</label>
                <div style={{display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem'}}>
                  {AVAILABLE_TRADES.map(trade => (
                    <label key={trade.id} style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer'}}>
                      <input 
                        type="checkbox"
                        checked={formData.trades.includes(trade.id)}
                        onChange={() => handleTradeToggle(trade.id)}
                        style={{width: '1rem', height: '1rem', accentColor: 'var(--primary)'}}
                      />
                      <span>{trade.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          <button type="submit" className="btn btn-primary mt-4">
            {isSignup ? 'Create Account' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
