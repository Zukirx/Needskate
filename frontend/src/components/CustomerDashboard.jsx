import React, { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';

const CustomerDashboard = ({ user, onLogout }) => {
  const [activeTab, setActiveTab] = useState('active'); // 'active', 'history'
  const [jobs, setJobs] = useState([]);
  const [historyJobs, setHistoryJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  
  const [newJob, setNewJob] = useState({ description: '', image: null, mode: 'auction' });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState('');
  
  const [complaintJob, setComplaintJob] = useState(null);
  const [complaintText, setComplaintText] = useState('');
  
  const [counterBids, setCounterBids] = useState({});
  const [selectedFiles, setSelectedFiles] = useState([]);

  const fileInputRef = useRef(null);
  const socketRef = useRef(null);

  const getTradeImage = (description) => {
    if (!description) return 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=300&auto=format&fit=crop'; // default cleaning
    const desc = description.toLowerCase();
    if (desc.includes('pipe') || desc.includes('water') || desc.includes('leak')) return 'https://images.unsplash.com/photo-1505798577917-a65157d3320a?q=80&w=300&auto=format&fit=crop'; // plumbing
    if (desc.includes('wire') || desc.includes('light') || desc.includes('motor') || desc.includes('electric')) return 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=300&auto=format&fit=crop'; // electrical
    if (desc.includes('wood') || desc.includes('door') || desc.includes('chair') || desc.includes('cabinet')) return 'https://images.unsplash.com/photo-1616499370260-485b3e5ed653?q=80&w=300&auto=format&fit=crop'; // carpentry
    return 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=300&auto=format&fit=crop'; // default generic service
  };

  const fetchJobs = async () => {
    try {
      const resActive = await fetch(`http://localhost:8081/api/jobs?email=${encodeURIComponent(user.email)}`);
      if (resActive.ok) {
        const data = await resActive.json();
        setJobs(data.jobs || []);
      }
      
      const resHistory = await fetch(`http://localhost:8081/api/history?email=${encodeURIComponent(user.email)}`);
      if (resHistory.ok) {
        const data = await resHistory.json();
        setHistoryJobs(data.jobs || []);
      }
    } catch (err) {
      console.error('Failed to fetch jobs', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();

    socketRef.current = io('http://localhost:8081');
    socketRef.current.on(`new_bid_${user.email}`, () => {
      fetchJobs();
    });

    return () => {
      if (socketRef.current) socketRef.current.disconnect();
    };
  }, [user.email]);

  const handleAiDiagnose = async () => {
    if (!newJob.description) return alert("Please describe the issue first!");
    setAiLoading(true);
    try {
      const response = await fetch('http://localhost:8081/api/ai-diagnosis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: newJob.description })
      });
      const data = await response.json();
      if (response.ok) setAiSuggestion(data.suggestedTrade);
    } catch (err) {
      console.error(err);
    } finally {
      setAiLoading(false);
    }
  };

  const handlePostJob = async (e, customDesc = null) => {
    if(e) e.preventDefault();
    
    const formData = new FormData();
    formData.append('email', user.email);
    formData.append('description', customDesc || newJob.description);
    formData.append('mode', newJob.mode);
    
    if (!customDesc && selectedFiles.length > 0) {
      for (let i = 0; i < selectedFiles.length; i++) {
        formData.append('images', selectedFiles[i]);
      }
    }

    try {
      const response = await fetch('http://localhost:8081/api/jobs', {
        method: 'POST',
        body: formData
      });
      if (response.ok) {
        setNewJob({ description: '', image: null, mode: 'auction' });
        setAiSuggestion('');
        setSelectedFiles([]);
        if (fileInputRef.current) fileInputRef.current.value = '';
        setActiveTab('active');
        fetchJobs();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAcceptBid = async (jobId, providerName) => {
    try {
      await fetch('http://localhost:8081/api/accept-bid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, email: user.email, provider_name: providerName })
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeclineBid = async (jobId, providerName) => {
    try {
      await fetch('http://localhost:8081/api/decline-bid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, email: user.email, provider_name: providerName })
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };
  
  const handleCounterBid = async (jobId, providerName) => {
    if (!counterBids[providerName]) return;
    try {
      await fetch('http://localhost:8081/api/counter-bid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, email: user.email, provider_name: providerName, counter_amount: counterBids[providerName] })
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleCancelJob = async (jobId) => {
    try {
      await fetch('http://localhost:8081/api/cancel-job', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: jobId, email: user.email })
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };
  
  const handleRestartJob = async (job) => {
    try {
      await fetch(`http://localhost:8081/api/jobs/${job.id}/reraise`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      fetchJobs();
      setActiveTab('active');
    } catch (err) {
      console.error(err);
    }
  };
  
  const handleAddPhotos = async (e, jobId) => {
    const files = Array.from(e.target.files);
    if(files.length === 0) return;
    const formData = new FormData();
    files.forEach(f => formData.append('images', f));
    try {
      await fetch(`http://localhost:8081/api/jobs/${jobId}/add-photos`, {
        method: 'POST',
        body: formData
      });
      fetchJobs();
    } catch (err) {
      console.error(err);
    }
  };
  
  const submitComplaint = async () => {
    if(!complaintText) return;
    try {
      await fetch('http://localhost:8081/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ job_id: complaintJob.id, email: user.email, description: complaintText })
      });
      alert('Complaint submitted successfully. Our team will review this shortly.');
      setComplaintJob(null);
      setComplaintText('');
    } catch (err) {
      console.error(err);
    }
  };

  const startAgoraCall = (providerPhone) => {
    alert(`Initiating secure online call via Agora API to provider.\n(Provider Phone: ${providerPhone})\n\nConnecting... 🎧`);
  };

  return (
    <div className="container animate-slide-up">
      <div className="dashboard-header">
        <div>
          <h1 style={{color: 'var(--primary)', marginBottom: '0.25rem'}}>Welcome back, {user.name}!</h1>
          <p className="form-label" style={{marginBottom: 0}}>Find the best local professionals instantly.</p>
        </div>
        <div style={{display: 'flex', gap: '1rem'}}>
          <button onClick={fetchJobs} className="btn" style={{padding: '0.5rem 1rem', background: '#e5e7eb', color: 'black', width: 'auto'}}>
            🔄 Refresh
          </button>
          <button onClick={onLogout} className="btn btn-outline" style={{padding: '0.5rem 1rem', width: 'auto'}}>
            Logout
          </button>
        </div>
      </div>

      <div style={{width: '100%', height: '180px', borderRadius: '16px', overflow: 'hidden', marginBottom: '2rem', position: 'relative', boxShadow: '0 10px 25px rgba(0,0,0,0.1)'}}>
        <img src="https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=1200&auto=format&fit=crop" style={{width: '100%', height: '100%', objectFit: 'cover'}} alt="Banner" />
        <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(to right, rgba(252, 128, 25, 0.8), transparent)', display: 'flex', alignItems: 'center', padding: '2rem'}}>
          <div style={{color: 'white'}}>
            <h2 style={{margin: 0, fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
              Need a Hand? Let's Fix It.
            </h2>
            <p style={{opacity: 0.9, marginTop: '0.5rem'}}>Post a job and get live quotes from professionals nearby.</p>
          </div>
        </div>
      </div>
      
      <div className="tabs mb-4">
        <div className={`tab ${activeTab === 'active' ? 'active' : ''}`} onClick={() => setActiveTab('active')}>Active Requests</div>
        <div className={`tab ${activeTab === 'history' ? 'active' : ''}`} onClick={() => setActiveTab('history')}>History & Support</div>
      </div>

      {activeTab === 'active' && (
        <>
          <div className="card mb-4" style={{background: 'var(--bg-light)', border: 'none'}}>
            <h2 style={{marginBottom: '1rem'}}>Quick Services</h2>
            <div style={{display: 'flex', gap: '1rem', overflowX: 'auto', paddingBottom: '0.5rem'}}>
              {[
                { label: 'Plumbing', img: 'https://images.unsplash.com/photo-1505798577917-a65157d3320a?q=80&w=150&auto=format&fit=crop', desc: 'I have a plumbing issue (e.g. leaking pipe, broken tap)' },
                { label: 'Electrical', img: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?q=80&w=150&auto=format&fit=crop', desc: 'I have an electrical issue (e.g. wiring, lighting, motor)' },
                { label: 'Carpentry', img: 'https://images.unsplash.com/photo-1616499370260-485b3e5ed653?q=80&w=150&auto=format&fit=crop', desc: 'I need a carpenter for some woodwork (e.g. doors, furniture)' },
                { label: 'Cleaning', img: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=150&auto=format&fit=crop', desc: 'I need professional cleaning services.' }
              ].map(service => (
                <div key={service.label} 
                     style={{minWidth: '100px', cursor: 'pointer', textAlign: 'center'}}
                     onClick={() => setNewJob({...newJob, description: service.desc})}>
                  <img src={service.img} alt={service.label} style={{width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover', marginBottom: '0.5rem', border: '3px solid white', boxShadow: '0 4px 6px rgba(0,0,0,0.05)'}} />
                  <div style={{fontSize: '0.875rem', fontWeight: 600}}>{service.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h2>Post a Custom Request</h2>
            <form onSubmit={handlePostJob}>
              <div className="form-group">
                <textarea 
                  className="form-textarea" 
                  placeholder="Describe the issue... (e.g. 'My motor makes a humming noise but no water comes out')"
                  value={newJob.description}
                  onChange={(e) => setNewJob({...newJob, description: e.target.value})}
                  required
                ></textarea>
              </div>
              
              <div className="flex-between mb-4">
                 <button type="button" className="btn btn-outline" style={{width: 'auto', padding: '0.5rem 1rem'}} onClick={handleAiDiagnose} disabled={aiLoading}>
                    {aiLoading ? 'Analyzing...' : '✨ AI: Who should I call?'}
                 </button>
                 {aiSuggestion && (
                   <span className="badge badge-green" style={{fontSize: '0.9rem', padding: '0.5rem 1rem'}}>
                     Suggested: {aiSuggestion.toUpperCase()}
                   </span>
                 )}
              </div>

              <div className="form-group">
                <label className="form-label">Upload Pictures (Optional)</label>
                
                {selectedFiles.length > 0 && (
                  <div style={{display: 'flex', gap: '0.5rem', marginBottom: '1rem', overflowX: 'auto', paddingBottom: '0.5rem'}}>
                    {selectedFiles.map((file, idx) => (
                      <div key={idx} style={{position: 'relative'}}>
                        <img src={URL.createObjectURL(file)} alt="Preview" style={{width: '80px', height: '80px', objectFit: 'cover', borderRadius: '12px', border: '2px solid var(--primary)'}} />
                        <button type="button" onClick={() => setSelectedFiles(selectedFiles.filter((_, i) => i !== idx))} style={{position: 'absolute', top: -5, right: -5, background: 'red', color: 'white', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', fontSize: '10px'}}>✖</button>
                      </div>
                    ))}
                  </div>
                )}
                
                <div style={{display: 'flex', gap: '1rem'}}>
                  <button type="button" className="btn btn-outline" style={{width: 'auto', padding: '0.5rem 1rem'}} onClick={() => fileInputRef.current.click()}>
                    📸 {selectedFiles.length > 0 ? 'Add More Photos' : 'Choose Photos'}
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    style={{display: 'none'}} 
                    accept="image/*" 
                    multiple 
                    onChange={(e) => {
                      const newFiles = Array.from(e.target.files);
                      setSelectedFiles(prev => [...prev, ...newFiles]);
                    }} 
                  />
                </div>
              </div>

              <div className="form-group mb-4">
                 <label className="form-label">Booking Mode</label>
                 <div style={{display: 'flex', gap: '1rem'}}>
                   <label style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer'}}>
                     <input type="radio" name="mode" checked={newJob.mode === 'auction'} onChange={() => setNewJob({...newJob, mode: 'auction'})} />
                     Broadcast to All
                   </label>
                   <label style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer'}}>
                     <input type="radio" name="mode" checked={newJob.mode === 'direct'} onChange={() => setNewJob({...newJob, mode: 'direct'})} />
                     Pick from Map
                   </label>
                 </div>
              </div>

              {newJob.mode === 'direct' && (
                 <div style={{background: '#e5e7eb', height: '150px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.5rem', color: 'var(--text-muted)'}}>
                    [ Google Maps API Integration Here - Select a Provider Pin ]
                 </div>
              )}

              <button type="submit" className="btn btn-primary">Submit Request</button>
            </form>
          </div>

          <h2 style={{marginTop: '2rem', color: 'white', textShadow: '0 2px 4px rgba(0,0,0,0.5)'}}>Your Active Requests</h2>
          {loading ? (
            <p>Loading...</p>
          ) : jobs.length > 0 ? (
            <div>
              {jobs.map((job) => (
                <div key={job.id} className="card">
                  <div className="flex-between mb-4">
                    <span className={`badge ${job.status === 'open' ? 'badge-orange' : 'badge-green'}`}>
                      {job.status === 'open' ? 'Waiting for Bids' : 'Provider Assigned'}
                    </span>
                    <button className="btn" style={{padding: '0', width: 'auto', color: 'red', background: 'transparent'}} onClick={() => handleCancelJob(job.id)}>✖ Cancel</button>
                  </div>
                  
                  <div style={{display: 'flex', gap: '1.5rem', marginBottom: '1.5rem'}}>
                    <div style={{display: 'flex', gap: '0.5rem', overflowX: 'auto', maxWidth: '300px', paddingBottom: '0.5rem'}}>
                      {job.images && job.images.length > 0 ? (
                        job.images.map((img, idx) => (
                          <img key={idx} src={img} alt="Thumbnail" style={{height: '80px', width: '80px', borderRadius: '12px', objectFit: 'cover', border: '2px solid var(--primary-color)', flexShrink: 0}} />
                        ))
                      ) : (
                        <img src={getTradeImage(job.description)} alt="Issue" style={{height: '80px', width: '80px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0}} />
                      )}
                      {job.extra_images && job.extra_images.map((img, idx) => (
                        <img key={'extra'+idx} src={img} alt="Extra Thumbnail" style={{height: '80px', width: '80px', borderRadius: '12px', objectFit: 'cover', border: '2px solid #10b981', flexShrink: 0}} />
                      ))}
                    </div>
                    <div style={{flex: 1}}>
                      <h3 style={{fontSize: '1.25rem', marginBottom: '0.25rem'}}>You requested help</h3>
                      <p style={{color: 'var(--text-muted)', marginBottom: '1rem'}}>{job.description}</p>
                      <div>
                        {job.providers_requested_photos && job.providers_requested_photos.length > 0 && (
                          <div style={{color: '#d97706', fontSize: '0.85rem', fontWeight: 600, marginBottom: '0.5rem', animation: 'pulse 2s infinite'}}>
                            ⚠️ A provider requested more photos!
                          </div>
                        )}
                        <input type="file" multiple id={`add-photo-${job.id}`} style={{display: 'none'}} onChange={(e) => handleAddPhotos(e, job.id)} accept="image/*" />
                        <label htmlFor={`add-photo-${job.id}`} className="btn btn-outline" style={{padding: '0.3rem 0.75rem', fontSize: '0.85rem', width: 'auto', cursor: 'pointer', display: 'inline-block'}}>
                          📸 Add More Photos
                        </label>
                      </div>
                    </div>
                  </div>

                  {job.bids.length > 0 ? (
                    <div style={{background: '#f9f9f9', padding: '1rem', borderRadius: '12px'}}>
                      <h3 style={{fontSize: '1rem', marginBottom: '1rem'}}>Live Quotes Received</h3>
                      {job.bids.map((bid, i) => (
                        <div key={i} className="flex-between" style={{borderBottom: '1px solid var(--border-light)', paddingBottom: '0.75rem', marginBottom: '0.75rem'}}>
                          <div>
                            <div style={{fontWeight: 700}}>₹{bid.amount}</div>
                            <div style={{fontSize: '0.875rem', color: 'var(--text-muted)'}}>{bid.provider_name}</div>
                          </div>
                          
                          {job.status === 'open' && bid.status === 'pending' ? (
                            <div style={{display: 'flex', flexDirection: 'column', gap: '0.5rem'}}>
                              <div style={{display: 'flex', gap: '0.5rem'}}>
                                <button onClick={() => startAgoraCall(bid.provider_phone)} className="btn btn-outline" style={{padding: '0.4rem 1rem', width: 'auto'}}>🎧 Call</button>
                                <button className="btn btn-primary" style={{padding: '0.4rem 1rem', width: 'auto'}} onClick={() => handleAcceptBid(job.id, bid.provider_name)}>Accept Quote</button>
                                <button className="btn btn-outline" style={{padding: '0.4rem 1rem', width: 'auto', color: '#ef4444', borderColor: '#ef4444'}} onClick={() => handleDeclineBid(job.id, bid.provider_name)}>Decline</button>
                              </div>
                              <div style={{display: 'flex', gap: '0.5rem'}}>
                                <div style={{position: 'relative', flex: 1}}>
                                  <span style={{position: 'absolute', left: '0.5rem', top: '50%', transform: 'translateY(-50%)', fontWeight: 'bold'}}>₹</span>
                                  <input 
                                    type="number" 
                                    className="form-input" 
                                    style={{paddingLeft: '1.5rem', padding: '0.4rem 1.5rem'}}
                                    placeholder="Counter Offer" 
                                    value={counterBids[bid.provider_name] || ''}
                                    onChange={(e) => setCounterBids({...counterBids, [bid.provider_name]: e.target.value})}
                                  />
                                </div>
                                <button className="btn" style={{padding: '0.4rem 1rem', width: 'auto', background: '#f59e0b', color: 'white'}} onClick={() => handleCounterBid(job.id, bid.provider_name)}>Counter Bid</button>
                              </div>
                            </div>
                          ) : (
                            bid.status === 'accepted' ? (
                              <button onClick={() => startAgoraCall(bid.provider_phone)} className="btn btn-success" style={{padding: '0.4rem 1rem', width: 'auto', border: 'none'}}>
                                🎧 Call Online
                              </button>
                            ) : bid.status === 'countered_by_customer' ? (
                              <span style={{color: '#f59e0b', fontSize: '0.875rem', fontWeight: 600}}>Waiting for provider to accept counter of ₹{bid.counter_amount}...</span>
                            ) : bid.status === 'declined_by_provider' ? (
                              <span style={{color: '#ef4444', fontSize: '0.875rem', fontWeight: 600}}>Provider declined your counter.</span>
                            ) : (
                              <span style={{color: 'var(--text-muted)', fontSize: '0.875rem'}}>Declined by You</span>
                            )
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{fontSize: '0.875rem', color: 'var(--text-muted)', textAlign: 'center'}}>No quotes yet. Providers nearby are being notified...</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p style={{color: 'var(--text-muted)'}}>You have no active requests.</p>
          )}
        </>
      )}

      {activeTab === 'history' && (
        <>
          <h2 style={{marginTop: '1rem', color: 'white', textShadow: '0 2px 4px rgba(0,0,0,0.5)'}}>Past Requests</h2>
          {historyJobs.length > 0 ? (
            <div>
              {historyJobs.map((job) => (
                <div key={job.id} className="card" style={{opacity: 0.8}}>
                  <div className="flex-between mb-2">
                    <span className="badge" style={{background: '#e5e7eb', color: 'var(--text-muted)'}}>
                      {job.status.toUpperCase()}
                    </span>
                    <span style={{fontSize: '0.75rem'}}>{new Date(job.createdAt).toLocaleDateString()}</span>
                  </div>
                  
                  <div style={{display: 'flex', gap: '1rem', marginBottom: '1rem'}}>
                    <img src={job.image_url || getTradeImage(job.description)} alt="Issue" style={{width: '60px', height: '60px', borderRadius: '8px', objectFit: 'cover', opacity: 0.8}} />
                    <p style={{fontWeight: 500}}>{job.description}</p>
                  </div>
                  
                  <div className="flex-between">
                    <button className="btn btn-outline" style={{width: '48%', padding: '0.5rem'}} onClick={() => handleRestartJob(job)}>
                      🔄 Restart Request
                    </button>
                    <button className="btn" style={{width: '48%', padding: '0.5rem', background: '#fee2e2', color: '#dc2626'}} onClick={() => setComplaintJob(job)}>
                      ⚠️ Get Assistance
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{color: 'var(--text-muted)'}}>Your history is empty.</p>
          )}

          {/* Complaint Modal Placeholder */}
          {complaintJob && (
            <div style={{position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100}}>
               <div className="card animate-slide-up" style={{width: '90%', maxWidth: '400px', margin: 0}}>
                 <h3>Customer Assistance</h3>
                 <p style={{fontSize: '0.875rem', color: 'var(--text-muted)', marginBottom: '1rem'}}>
                   Please describe your issue with the request regarding "{complaintJob.description.substring(0,30)}..."
                 </p>
                 <textarea className="form-textarea mb-4" placeholder="e.g., The provider was late, or the issue is not fixed." value={complaintText} onChange={(e)=>setComplaintText(e.target.value)}></textarea>
                 <div className="flex-between">
                    <button className="btn btn-outline" style={{width: '48%'}} onClick={() => setComplaintJob(null)}>Cancel</button>
                    <button className="btn btn-primary" style={{width: '48%'}} onClick={submitComplaint}>Submit</button>
                 </div>
               </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default CustomerDashboard;
