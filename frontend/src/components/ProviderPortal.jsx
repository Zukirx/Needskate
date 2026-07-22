import React, { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';

const ProviderPortal = ({ user, onLogout }) => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [bids, setBids] = useState({});
  const [activeTab, setActiveTab] = useState('live');
  const [selectedJob, setSelectedJob] = useState(null);
  const socketRef = useRef(null);
  const jobsRef = useRef([]);

  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);

  const getTradeImage = (description) => {
    if (!description) return 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=300&auto=format&fit=crop';
    const desc = description.toLowerCase();
    if (desc.includes('pipe') || desc.includes('water') || desc.includes('leak')) return 'https://images.unsplash.com/photo-1505798577917-a65157d3320a?q=80&w=300&auto=format&fit=crop';
    if (desc.includes('wire') || desc.includes('light') || desc.includes('motor') || desc.includes('electric')) return 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=300&auto=format&fit=crop';
    if (desc.includes('wood') || desc.includes('door') || desc.includes('chair') || desc.includes('cabinet')) return 'https://images.unsplash.com/photo-1616499370260-485b3e5ed653?q=80&w=300&auto=format&fit=crop';
    return 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=300&auto=format&fit=crop';
  };

  const fetchJobs = async () => {
    try {
      const response = await fetch(`http://localhost:8081/api/jobs?email=${encodeURIComponent(user.email)}`);
      const result = await response.json();
      if (response.ok) {
        if (jobsRef.current.length > 0) {
          result.jobs.forEach(newJob => {
            const oldJob = jobsRef.current.find(j => j.id === newJob.id);
            if (oldJob && oldJob.status === 'open' && newJob.status === 'accepted') {
              const myBid = newJob.bids.find(b => b.provider_name === user.name);
              if (myBid && myBid.status !== 'accepted') {
                alert(`Notice: You lost the bid for "${newJob.description}". Another provider was selected.`);
              }
            }
          });
        }
        setJobs(result.jobs || []);
      }
    } catch (err) {
      console.error('Failed to fetch jobs', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();

    // Initialize Socket.io connection to Node.js backend
    socketRef.current = io('http://localhost:8081');
    
    // Register provider to receive live "Uber-style" pings
    socketRef.current.emit('register_provider', { name: user.name, trades: user.trades });

    // Listen for new jobs instantly
    socketRef.current.on('new_job', (newJob) => {
      // In a real app, you'd check if the job matches their trade/location first
      setJobs(prev => [newJob, ...prev]);
      
      // Play a notification sound for Uber-like experience
      // new Audio('/notification.mp3').play().catch(e=>console.log(e));
    });

    socketRef.current.on('job_accepted', () => {
      fetchJobs(); // Refresh to see if they won
    });

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, [user.email, user.name, user.trades]);

  const handleBidSubmit = async (jobId) => {
    if (!bids[jobId]) return;
    try {
      await fetch('http://localhost:8081/api/bids', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, email: user.email, amount: bids[jobId] })
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAcceptCounter = async (jobId) => {
    try {
      await fetch('http://localhost:8081/api/provider-accept-counter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, provider_name: user.name })
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeclineCounter = async (jobId) => {
    try {
      await fetch('http://localhost:8081/api/provider-decline-counter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, provider_name: user.name })
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const startAgoraCall = () => {
    alert(`Initiating secure online call via Agora API to customer...\nConnecting... 🎧`);
  };

  const handleCancelJob = async (jobId) => {
    try {
      await fetch('http://localhost:8081/api/jobs/' + jobId + '/provider-cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider_name: user.name })
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRequestPhotos = async (jobId) => {
    try {
      await fetch(`http://localhost:8081/api/jobs/${jobId}/request-photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider_name: user.name })
      });
      alert('Requested more photos from the customer!');
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleGPS = () => {
    alert('📍 Opening GPS Navigation to customer location...');
  };

  return (
    <div className="container animate-slide-up">
      <div className="dashboard-header">
        <div>
          <h1 style={{color: 'var(--primary)', marginBottom: '0.25rem'}}>{user.name}</h1>
          <p className="form-label" style={{marginBottom: 0}}>
            Trades: <span style={{textTransform: 'capitalize'}}>{user.trades?.join(', ')}</span>
          </p>
        </div>
        <div style={{display: 'flex', gap: '1rem'}}>
          <button onClick={fetchJobs} className="btn btn-refresh" style={{padding: '0.5rem 1rem', background: '#e5e7eb', color: 'black', width: 'auto'}}>
            🔄 Refresh
          </button>
          <button onClick={onLogout} className="btn btn-outline" style={{padding: '0.5rem 1rem', width: 'auto'}}>
            Logout
          </button>
        </div>
      </div>

      <div style={{width: '100%', height: '180px', borderRadius: '16px', overflow: 'hidden', marginBottom: '1.5rem', position: 'relative', boxShadow: '0 10px 25px rgba(0,0,0,0.1)'}}>
        <img src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=1200&auto=format&fit=crop" style={{width: '100%', height: '100%', objectFit: 'cover'}} alt="Banner" />
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(0,0,0,0.8), transparent)', display: 'flex', alignItems: 'center', padding: '2rem'}}>
          <div style={{color: 'white'}}>
            <h2 style={{margin: 0, fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
              Online & Waiting <span style={{display: 'inline-block', width: '12px', height: '12px', background: '#10b981', borderRadius: '50%', boxShadow: '0 0 10px #10b981'}}></span>
            </h2>
            <p style={{opacity: 0.9, marginTop: '0.5rem'}}>GPS Active. Live jobs will instantly appear below.</p>
          </div>
        </div>
      </div>

      <div className="tabs mb-5">
        <button className={`tab ${activeTab === 'live' ? 'active' : ''}`} onClick={() => setActiveTab('live')}>Live Jobs</button>
        <button className={`tab ${activeTab === 'lost' ? 'active' : ''}`} onClick={() => setActiveTab('lost')}>Lost Bids</button>
        <button className={`tab ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>History</button>
      </div>

      {activeTab === 'live' && (
        <>
          {jobs.filter(j => j.status === 'accepted' && j.bids?.find(b => b.provider_name === user.name)?.status === 'accepted').length > 0 && (
        <div className="mb-4">
          <h2 style={{color: '#10b981', textShadow: '0 2px 4px rgba(0,0,0,0.5)'}}>✅ Assigned to You</h2>
          {jobs.filter(j => j.status === 'accepted' && j.bids?.find(b => b.provider_name === user.name)?.status === 'accepted').map((job) => (
            <div key={job.id} className="card" style={{borderLeft: '4px solid #10b981', cursor: 'pointer', transition: 'transform 0.2s'}} onClick={() => setSelectedJob(job)}>
              <div className="flex-between mb-2">
                <div style={{display: 'flex', gap: '0.5rem'}}>
                  <span className="badge badge-green">✅ JOB ASSIGNED</span>
                </div>
                <span style={{color: '#10b981', fontWeight: 'bold'}}>View Details ➡️</span>
              </div>
              <div style={{display: 'flex', gap: '1rem'}}>
                {job.images && job.images.length > 0 ? (
                  <img src={job.images[0]} alt="Thumbnail" style={{width: '50px', height: '50px', borderRadius: '8px', objectFit: 'cover'}} />
                ) : (
                  <img src={getTradeImage(job.description)} alt="Issue" style={{width: '50px', height: '50px', borderRadius: '8px', objectFit: 'cover'}} />
                )}
                <div>
                  <h3 style={{fontSize: '1.1rem', margin: 0}}>{job.customer_name} Needs Help</h3>
                  <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px'}}>{job.description}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 style={{color: 'white', textShadow: '0 2px 4px rgba(0,0,0,0.5)'}}>Live Auction Feed</h2>
      {loading ? (
        <p>Loading jobs...</p>
      ) : jobs.filter(j => j.status === 'open').length > 0 ? (
        <div className="mt-4">
          {jobs.filter(j => j.status === 'open').map((job) => {
            const hasBid = job.bids?.some(b => b.provider_name === user.name);
            const myBid = job.bids?.find(b => b.provider_name === user.name);
            
            return (
              <div key={job.id} className="card">
                <div className="flex-between mb-4">
                  <span className="badge badge-orange">
                    {job.mode === 'direct' ? 'DIRECT REQUEST' : 'NEW AUCTION'}
                  </span>
                  <span style={{fontSize: '0.875rem', color: 'var(--text-muted)'}}>Live</span>
                </div>
                
                <div style={{display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem', marginBottom: '1rem'}}>
                  {job.images && job.images.length > 0 ? (
                    job.images.map((img, idx) => (
                      <img key={idx} src={img} alt="Issue" style={{height: '150px', width: 'auto', borderRadius: '12px', objectFit: 'cover', flexShrink: 0}} />
                    ))
                  ) : (
                    <img src={getTradeImage(job.description)} alt="Issue" style={{height: '150px', width: '100%', borderRadius: '12px', objectFit: 'cover'}} />
                  )}
                  {job.providers_requested_photos?.includes(user.name) && job.extra_images?.map((img, idx) => (
                    <img key={'extra'+idx} src={img} alt="Extra Issue" style={{height: '150px', width: 'auto', borderRadius: '12px', objectFit: 'cover', flexShrink: 0, border: '2px solid #10b981'}} />
                  ))}
                </div>
                
                <h3 style={{fontSize: '1.25rem', marginBottom: '0.5rem'}}>{job.customer_name} needs help</h3>
                <p style={{color: 'var(--text-muted)', marginBottom: '1rem'}}>{job.description}</p>
                {!job.providers_requested_photos?.includes(user.name) && (
                  <div style={{marginBottom: '1.5rem'}}>
                    <button onClick={() => handleRequestPhotos(job.id)} className="btn btn-outline" style={{padding: '0.3rem 0.75rem', fontSize: '0.85rem', width: 'auto'}}>
                      📸 Ask for More Photos
                    </button>
                  </div>
                )}
                
                {!hasBid ? (
                  <div style={{display: 'flex', gap: '0.5rem'}}>
                    <div style={{position: 'relative', flex: 1}}>
                      <span style={{position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', fontWeight: 'bold'}}>₹</span>
                      <input 
                        type="number" 
                        className="form-input" 
                        style={{paddingLeft: '2rem'}}
                        placeholder="Your Quote" 
                        value={bids[job.id] || ''}
                        onChange={(e) => setBids({...bids, [job.id]: e.target.value})}
                      />
                    </div>
                    <button 
                      className="btn btn-primary" 
                      style={{width: 'auto', padding: '0 1.5rem'}}
                      onClick={() => handleBidSubmit(job.id)}
                    >
                      Send Quote
                    </button>
                  </div>
                ) : (
                  <div style={{background: '#f9f9f9', padding: '1rem', borderRadius: '12px', textAlign: 'center'}}>
                    {myBid?.status === 'declined' ? (
                      <>
                        <p style={{fontWeight: 600, color: '#ef4444', marginBottom: '1rem'}}>❌ Customer declined your quote of ₹{myBid.amount}.</p>
                        <div style={{display: 'flex', gap: '0.5rem'}}>
                          <div style={{position: 'relative', flex: 1}}>
                            <span style={{position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', fontWeight: 'bold'}}>₹</span>
                            <input 
                              type="number" 
                              className="form-input" 
                              style={{paddingLeft: '2rem'}}
                              placeholder="New Lower Quote" 
                              value={bids[job.id] || ''}
                              onChange={(e) => setBids({...bids, [job.id]: e.target.value})}
                            />
                          </div>
                          <button onClick={() => handleBidSubmit(job.id)} className="btn btn-primary" style={{width: 'auto', padding: '0 1.5rem'}}>
                            Resubmit
                          </button>
                        </div>
                      </>
                    ) : myBid?.status === 'countered_by_customer' ? (
                      <>
                        <p style={{fontWeight: 700, color: '#f59e0b', marginBottom: '1rem'}}>
                          🔥 Customer countered your offer!<br/>
                          They want to pay ₹{myBid.counter_amount}
                        </p>
                        <div style={{display: 'flex', gap: '0.5rem', justifyContent: 'center'}}>
                          <button onClick={() => handleAcceptCounter(job.id)} className="btn btn-success" style={{width: 'auto', padding: '0.5rem 1.5rem', border: 'none'}}>
                            Accept ₹{myBid.counter_amount}
                          </button>
                          <button onClick={() => handleDeclineCounter(job.id)} className="btn btn-outline" style={{width: 'auto', padding: '0.5rem 1.5rem', color: '#ef4444', borderColor: '#ef4444'}}>
                            Decline
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <p style={{fontWeight: 600, color: 'var(--text-muted)', marginBottom: '1rem'}}>You quoted ₹{myBid?.amount}. Waiting for customer...</p>
                        <div style={{display: 'flex', gap: '0.5rem', justifyContent: 'center'}}>
                          <input 
                            type="number" 
                            className="form-input" 
                            style={{width: '120px'}}
                            placeholder="Edit Amount" 
                            value={bids[job.id] || ''}
                            onChange={(e) => setBids({...bids, [job.id]: e.target.value})}
                          />
                          <button onClick={() => handleBidSubmit(job.id)} className="btn btn-outline" style={{width: 'auto', padding: '0 1rem'}}>
                            Update Quote
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          </div>
        ) : (
          <p style={{color: 'var(--text-muted)'}}>No new jobs in your area.</p>
        )}
        </>
      )}

      {activeTab === 'history' && (
        <div className="mt-4 mb-5">
          {jobs.filter(j => j.status === 'completed').length > 0 && (
            <div className="mb-5">
              <h2 style={{color: '#10b981'}}>✅ Completed Jobs</h2>
              {jobs.filter(j => j.status === 'completed').map((job) => (
                <div key={job.id} className="card" style={{opacity: 0.8, borderLeft: '4px solid #10b981'}}>
                  <h3 style={{fontSize: '1.25rem', marginBottom: '0.25rem'}}>{job.customer_name}</h3>
                  <p style={{color: 'var(--text-muted)'}}>{job.description}</p>
                </div>
              ))}
            </div>
          )}

          {jobs.filter(j => j.status === 'cancelled').length > 0 && (
            <div className="mb-5">
              <h2 style={{color: '#6b7280'}}>🚫 Cancelled Jobs</h2>
              {jobs.filter(j => j.status === 'cancelled').map((job) => (
                <div key={job.id} className="card" style={{opacity: 0.6, borderLeft: '4px solid #6b7280'}}>
                  <h3 style={{fontSize: '1.25rem', marginBottom: '0.25rem'}}>{job.customer_name}</h3>
                  <p style={{color: 'var(--text-muted)'}}>{job.description}</p>
                </div>
              ))}
            </div>
          )}

          {jobs.filter(j => j.status !== 'open' && j.status !== 'completed' && j.status !== 'cancelled').length === 0 && (
            <p style={{color: 'white'}}>No history found.</p>
          )}
        </div>
      )}

      {activeTab === 'lost' && (
        <div className="animate-slide-up">
          <h2 style={{color: 'white', textShadow: '0 2px 4px rgba(0,0,0,0.5)', marginBottom: '1rem'}}>❌ Past Jobs (Lost)</h2>
          {jobs.filter(j => j.status === 'accepted' && j.bids?.find(b => b.provider_name === user.name)?.status !== 'accepted').length > 0 ? (
            <div>
              {jobs.filter(j => j.status === 'accepted' && j.bids?.find(b => b.provider_name === user.name)?.status !== 'accepted').map((job) => (
                <div key={job.id} className="card mb-4" style={{opacity: 0.8, borderLeft: '4px solid #ef4444'}}>
                  <div className="flex-between mb-2">
                    <span className="badge" style={{background: '#fee2e2', color: '#ef4444'}}>Customer Accepted Another Provider</span>
                  </div>
                  <h3 style={{fontSize: '1.25rem', marginBottom: '0.25rem'}}>{job.customer_name}</h3>
                  <p style={{color: 'var(--text-muted)'}}>{job.description}</p>
                </div>
              ))}
            </div>
          ) : (
            <p style={{color: 'white'}}>You have no lost bids.</p>
          )}
        </div>
      )}
      {selectedJob && (
        <div className="modal-overlay" onClick={() => setSelectedJob(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="flex-between mb-4">
              <h2 style={{margin: 0}}>Job Details</h2>
              <button onClick={() => setSelectedJob(null)} className="btn btn-outline" style={{padding: '0.25rem 0.5rem', width: 'auto', border: 'none', fontSize: '1.5rem'}}>×</button>
            </div>
            
            <div style={{display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem', marginBottom: '1rem'}}>
              {selectedJob.images && selectedJob.images.length > 0 ? (
                selectedJob.images.map((img, idx) => (
                  <img key={idx} src={img} alt="Issue" style={{height: '200px', width: 'auto', borderRadius: '12px', objectFit: 'cover', flexShrink: 0}} />
                ))
              ) : (
                <img src={getTradeImage(selectedJob.description)} alt="Issue" style={{height: '200px', width: '100%', borderRadius: '12px', objectFit: 'cover'}} />
              )}
              {selectedJob.extra_images && selectedJob.extra_images.map((img, idx) => (
                <img key={'extra'+idx} src={img} alt="Extra Issue" style={{height: '200px', width: 'auto', borderRadius: '12px', objectFit: 'cover', flexShrink: 0, border: '2px solid #10b981'}} />
              ))}
            </div>

            <h3 style={{fontSize: '1.25rem', marginBottom: '0.5rem'}}>{selectedJob.customer_name}</h3>
            <p style={{color: 'var(--text-muted)', marginBottom: '1.5rem'}}>{selectedJob.description}</p>
            
            <div style={{display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem'}}>
              <button onClick={handleGPS} className="btn" style={{background: '#3b82f6', color: 'white', flex: 1, padding: '0.75rem'}}>
                📍 Start GPS
              </button>
              <button onClick={startAgoraCall} className="btn btn-success" style={{border: 'none', flex: 1, padding: '0.75rem'}}>
                🎧 Call Customer
              </button>
            </div>
            
            <div style={{display: 'flex', gap: '0.5rem'}}>
              <button onClick={() => { handleRequestPhotos(selectedJob.id); setSelectedJob(null); }} className="btn btn-outline" style={{flex: 1}}>
                📸 Request Photos
              </button>
              <button onClick={() => { handleCancelJob(selectedJob.id); setSelectedJob(null); }} className="btn btn-outline" style={{flex: 1, color: '#ef4444', borderColor: '#ef4444'}}>
                ✖ Cancel Job
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProviderPortal;
