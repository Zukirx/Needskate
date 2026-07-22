require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Set up Multer for image uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

// --- MongoDB Setup ---
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/needskate';
console.log('Attempting to connect to MongoDB with URI:', mongoUri.substring(0, 20) + '...');

mongoose.connect(mongoUri).then(() => console.log('✅ Connected to MongoDB successfully!'))
  .catch(err => console.error('❌ MongoDB Connection Error:', err));

const UserSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: { type: String, required: true }, // Added secure password
  role: String,
  phone: String,
  aadhar: String,
  trades: [String]
});
const User = mongoose.model('User', UserSchema);

const JobSchema = new mongoose.Schema({
  id: { type: String, default: uuidv4, unique: true },
  customer_email: String,
  customer_name: String,
  description: String,
  images: [String],
  mode: String,
  status: { type: String, default: 'open' },
  bids: [{
    provider_name: String,
    provider_phone: String,
    amount: Number,
    counter_amount: Number,
    status: { type: String, default: 'pending' }
  }],
  blacklisted_providers: { type: [String], default: [] },
  providers_requested_photos: { type: [String], default: [] },
  extra_images: [String],
  createdAt: { type: Date, default: Date.now }
});
const Job = mongoose.model('Job', JobSchema);

const ComplaintSchema = new mongoose.Schema({
  job_id: String,
  customer_email: String,
  description: String,
  status: { type: String, default: 'pending_review' },
  createdAt: { type: Date, default: Date.now }
});
const Complaint = mongoose.model('Complaint', ComplaintSchema);


// --- AI Diagnosis Mock ---
app.post('/api/ai-diagnosis', (req, res) => {
  const { description } = req.body;
  const descLower = description.toLowerCase();
  
  let suggestedTrade = 'cleaner';
  if (descLower.includes('pipe') || descLower.includes('water') || descLower.includes('leak')) suggestedTrade = 'plumber';
  if (descLower.includes('wire') || descLower.includes('light') || descLower.includes('motor')) suggestedTrade = 'electrician';
  if (descLower.includes('wood') || descLower.includes('door') || descLower.includes('chair')) suggestedTrade = 'carpenter';

  res.json({ status: 'success', suggestedTrade });
});

// --- REST APIs ---
app.post('/api/signup', async (req, res) => {
  try {
    const { name, email, password, role, phone, aadhar, trades } = req.body;
    if (!name || !email || !password || !role) return res.status(400).json({ error: 'Missing core fields' });
    
    // Password validation: at least 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])[a-zA-Z0-9!@#$%^&*]{8,}$/;
    if (!passwordRegex.test(password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long, contain an uppercase letter, a lowercase letter, a number, and a special character.' });
    }
    
    // Indian Phone Number Validation (10 digits, starts with 6-9)
    const phoneRegex = /^[6-9]\d{9}$/;
    if (!phoneRegex.test(phone)) {
      return res.status(400).json({ error: 'Invalid Indian phone number. Must be exactly 10 digits and start with 6-9.' });
    }
    
    let user = await User.findOne({ email });
    if (user) return res.status(400).json({ error: 'Email already registered' });

    // Hash password before saving
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    user = new User({ name, email, password: hashedPassword, role, phone, aadhar, trades });
    await user.save();
    
    // Don't send password back
    user.password = undefined;
    res.json({ status: 'success', user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ error: 'User not found' });
    
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(401).json({ error: 'Invalid credentials' });
    
    user.password = undefined;
    res.json({ status: 'success', user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/jobs', upload.array('images', 5), async (req, res) => {
  try {
    const { email, description, mode } = req.body;
    const user = await User.findOne({ email });
    if (!user || user.role !== 'customer') return res.status(401).json({ error: 'Unauthorized' });

    let images = [];
    if (req.files && req.files.length > 0) {
      images = req.files.map(f => `http://localhost:8081/uploads/${f.filename}`);
    }

    const newJob = new Job({
      id: uuidv4(),
      customer_email: email,
      customer_name: user.name,
      description,
      images,
      mode: mode || 'auction'
    });
    
    await newJob.save();
    io.emit('new_job', newJob);
    res.json({ status: 'success', job: newJob });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/jobs', async (req, res) => {
  try {
    const email = req.query.email;
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    if (user.role === 'provider') {
      // Find open jobs AND any jobs where this provider submitted a bid (to show history/win/loss)
      // Exclude jobs where this provider is blacklisted (cancelled)
      const providerJobs = await Job.find({
        $or: [
          { status: 'open' },
          { 'bids.provider_name': user.name }
        ],
        blacklisted_providers: { $ne: user.name }
      }).sort({ createdAt: -1 });
      return res.json({ status: 'success', jobs: providerJobs });
    } else {
      const activeJobs = await Job.find({ customer_email: email, status: { $in: ['open', 'accepted'] } }).sort({ createdAt: -1 });
      return res.json({ status: 'success', jobs: activeJobs });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- History & Complaints APIs ---
app.get('/api/history', async (req, res) => {
  try {
    const email = req.query.email;
    const historyJobs = await Job.find({ customer_email: email, status: { $in: ['completed', 'cancelled'] } }).sort({ createdAt: -1 });
    res.json({ status: 'success', jobs: historyJobs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/cancel-job', async (req, res) => {
  try {
    const { job_id, email } = req.body;
    const job = await Job.findOne({ id: job_id, customer_email: email });
    if (job) {
      job.status = 'cancelled';
      await job.save();
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/jobs/:id/provider-cancel', async (req, res) => {
  try {
    const { id } = req.params;
    const { provider_name } = req.body;
    const job = await Job.findOne({ id });
    if (job) {
      job.status = 'cancelled';
      if (provider_name && !job.blacklisted_providers.includes(provider_name)) {
        job.blacklisted_providers.push(provider_name);
      }
      await job.save();
      io.emit('job_accepted', { jobId: job.id });
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/jobs/:id/reraise', async (req, res) => {
  try {
    const { id } = req.params;
    const job = await Job.findOne({ id });
    if (job) {
      job.status = 'open';
      job.bids = []; // Clear existing bids so new providers can bid
      await job.save();
      io.emit('new_job', job); // Alert providers about the re-raised job
      return res.json({ status: 'success', job });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/jobs/:id/add-photos', upload.array('images', 5), async (req, res) => {
  try {
    const { id } = req.params;
    const job = await Job.findOne({ id });
    if (job) {
      if (req.files && req.files.length > 0) {
        const newImages = req.files.map(f => `http://localhost:8081/uploads/${f.filename}`);
        job.extra_images = [...(job.extra_images || []), ...newImages];
        job.providers_requested_photos = []; // Reset the array once photos are uploaded
        await job.save();
        io.emit('job_accepted', { jobId: job.id }); // Refresh clients
        return res.json({ status: 'success', images: job.images });
      }
      return res.json({ status: 'success', message: 'No new photos uploaded' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/complaints', async (req, res) => {
  try {
    const { job_id, email, description } = req.body;
    const complaint = new Complaint({ job_id, customer_email: email, description });
    await complaint.save();
    res.json({ status: 'success' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bids', async (req, res) => {
  try {
    const { job_id, email, amount } = req.body;
    const user = await User.findOne({ email });
    const job = await Job.findOne({ id: job_id });
    if (!job || !user) return res.status(404).json({ error: 'Not found' });
    
    if (job.status !== 'open') return res.status(400).json({ error: 'Job is not open' });

    const existingBidIndex = job.bids.findIndex(b => b.provider_name === user.name);
    let bid;
    
    if (existingBidIndex > -1) {
      job.bids[existingBidIndex].amount = amount;
      job.bids[existingBidIndex].status = 'pending'; // Reset status if declined
      bid = job.bids[existingBidIndex];
    } else {
      bid = { provider_name: user.name, provider_phone: user.phone, amount, status: 'pending' };
      job.bids.push(bid);
    }
    
    await job.save();
    
    io.emit(`new_bid_${job.customer_email}`, { jobId: job.id, bid });
    res.json({ status: 'success', bid });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/decline-bid', async (req, res) => {
  try {
    const { job_id, email, provider_name } = req.body;
    const job = await Job.findOne({ id: job_id, customer_email: email });
    
    if (job) {
      const bid = job.bids.find(b => b.provider_name === provider_name);
      if (bid) bid.status = 'declined';
      await job.save();
      
      io.emit('job_accepted', { jobId: job.id }); // Re-use event to tell provider to refresh
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/counter-bid', async (req, res) => {
  try {
    const { job_id, email, provider_name, counter_amount } = req.body;
    const job = await Job.findOne({ id: job_id, customer_email: email });
    
    if (job) {
      const bid = job.bids.find(b => b.provider_name === provider_name);
      if (bid) {
        bid.counter_amount = counter_amount;
        bid.status = 'countered_by_customer';
      }
      await job.save();
      
      io.emit('job_accepted', { jobId: job.id }); // Re-use event for refresh
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/provider-decline-counter', async (req, res) => {
  try {
    const { job_id, provider_name } = req.body;
    const job = await Job.findOne({ id: job_id });
    
    if (job) {
      const bid = job.bids.find(b => b.provider_name === provider_name);
      if (bid && bid.status === 'countered_by_customer') {
        bid.status = 'declined_by_provider';
      }
      await job.save();
      
      io.emit('job_accepted', { jobId: job.id }); // Refresh
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/provider-accept-counter', async (req, res) => {
  try {
    const { job_id, provider_name } = req.body;
    const job = await Job.findOne({ id: job_id });
    
    if (job) {
      job.status = 'accepted';
      job.bids.forEach(b => {
        if (b.provider_name === provider_name) b.status = 'accepted';
      });
      await job.save();
      
      io.emit('job_accepted', { jobId: job.id }); // Refresh
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/provider-cancel', async (req, res) => {
  try {
    const { job_id } = req.body;
    const job = await Job.findOne({ id: job_id });
    
    if (job) {
      job.status = 'cancelled';
      await job.save();
      io.emit('job_accepted', { jobId: job.id }); // Re-use event to tell clients to refresh
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/jobs/:id/request-photos', async (req, res) => {
  try {
    const { id } = req.params;
    const { provider_name } = req.body;
    const job = await Job.findOne({ id });
    if (job) {
      if (provider_name && !job.providers_requested_photos.includes(provider_name)) {
        job.providers_requested_photos.push(provider_name);
      }
      await job.save();
      io.emit('job_accepted', { jobId: job.id }); // Use this generic event to trigger a refresh
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/accept-bid', async (req, res) => {
  try {
    const { job_id, email, provider_name } = req.body;
    const job = await Job.findOne({ id: job_id, customer_email: email });
    
    if (job) {
      job.status = 'accepted';
      job.bids.forEach(b => {
        if (b.provider_name === provider_name) b.status = 'accepted';
      });
      await job.save();
      
      io.emit('job_accepted', { jobId: job.id });
      return res.json({ status: 'success' });
    }
    res.status(404).json({ error: 'Job not found' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Socket.IO Real-time Connection ---
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);
  socket.on('register_provider', (data) => console.log('Provider online:', data.name));
  socket.on('disconnect', () => console.log('User disconnected:', socket.id));
});

const PORT = process.env.PORT || 8081;
server.listen(PORT, () => {
  console.log(`Node.js Server running on port ${PORT}`);
});
