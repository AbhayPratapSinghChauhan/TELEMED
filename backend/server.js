const http = require('http');
const { Server } = require('socket.io');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();
const httpServer = http.createServer(app);
const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map(origin => origin.trim())
  : ['http://localhost:5173'];

const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    credentials: true
  }
});

const activeRooms = new Map();

// Middleware
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/patient', require('./routes/patient'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/prescriptions', require('./routes/prescriptions'));
app.use('/api/consultations', require('./routes/consultations'));
app.use('/api/medical-history', require('./routes/medicalHistory'));
app.use('/api/translation', require('./routes/translation'));
app.use('/api/assistant', require('./routes/assistant'));
app.use('/api/orders', require('./routes/orders'));

// Uploaded files (reports)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Server is running' });
});

io.on('connection', (socket) => {
  console.log(`🔌 Socket connected: ${socket.id}`);

  const leaveRoom = () => {
    const { appointmentId } = socket.data || {};
    if (!appointmentId) {
      return;
    }

    socket.leave(appointmentId);

    const roomPeers = activeRooms.get(appointmentId);
    if (roomPeers) {
      roomPeers.delete(socket.id);
      if (roomPeers.size === 0) {
        activeRooms.delete(appointmentId);
      }
    }

    socket.to(appointmentId).emit('peer-left', { socketId: socket.id });
    socket.data = null;
  };

  socket.on('join-room', ({ appointmentId, user }) => {
    if (!appointmentId || !user) {
      return;
    }

    socket.join(appointmentId);
    socket.data = { appointmentId, user };

    if (!activeRooms.has(appointmentId)) {
      activeRooms.set(appointmentId, new Map());
    }
    const roomPeers = activeRooms.get(appointmentId);
    roomPeers.set(socket.id, user);

    const existingPeers = Array.from(roomPeers.entries())
      .filter(([peerId]) => peerId !== socket.id)
      .map(([peerId, peerUser]) => ({
        socketId: peerId,
        user: peerUser
      }));

    if (existingPeers.length > 0) {
      socket.emit('existing-peers', existingPeers);
    }

    socket.to(appointmentId).emit('peer-joined', {
      socketId: socket.id,
      user
    });
  });

  socket.on('signal', ({ target, data }) => {
    if (!target || !data) {
      return;
    }
    io.to(target).emit('signal', {
      from: socket.id,
      data
    });
  });

  socket.on('chat-message', ({ appointmentId, message }) => {
    if (!appointmentId || !message || !message.trim()) {
      return;
    }

    io.to(appointmentId).emit('chat-message', {
      sender: socket.data?.user || { name: 'Unknown' },
      message: message.trim(),
      timestamp: new Date().toISOString()
    });
  });

  socket.on('translation-audio', ({ appointmentId, audioBase64 }) => {
    if (!appointmentId || !audioBase64) {
      return;
    }
    socket.to(appointmentId).emit('translation-audio', { audioBase64 });
  });

  socket.on('translation-event', ({ appointmentId, audioBase64, sourceText, translatedText, senderName }) => {
    if (!appointmentId) {
      return;
    }
    socket.to(appointmentId).emit('translation-event', { audioBase64, sourceText, translatedText, senderName });
  });

  socket.on('leave-room', leaveRoom);
  socket.on('disconnect', () => {
    leaveRoom();
    console.log(`🔌 Socket disconnected: ${socket.id}`);
  });
});

// Connect to MongoDB
const connectDB = async () => {
  let mongoServer = null;
  let connectionString = process.env.MONGODB_URI;

  try {
    if (!connectionString) {
      console.log('ℹ️ MONGODB_URI is not defined in .env. Starting in-memory MongoDB...');
      const { MongoMemoryServer } = require('mongodb-memory-server');
      mongoServer = await MongoMemoryServer.create();
      connectionString = mongoServer.getUri();
    }

    try {
      console.log('🔌 Connecting to MongoDB...');
      await mongoose.connect(connectionString, {
        serverSelectionTimeoutMS: 5000
      });
      console.log('✅ Connected to MongoDB');
    } catch (err) {
      console.error('❌ MongoDB connection error:', err.message);
      if (!mongoServer) {
        console.log('ℹ️ Attempting to fallback to in-memory MongoDB database...');
        const { MongoMemoryServer } = require('mongodb-memory-server');
        mongoServer = await MongoMemoryServer.create();
        connectionString = mongoServer.getUri();
        await mongoose.connect(connectionString);
        console.log('✅ Connected to In-memory MongoDB at:', connectionString);
      } else {
        throw err;
      }
    }

    // Auto-create default users if not exists
    try {
      const User = require('./models/User');
      
      // Seed Admin
      const existingAdmin = await User.findOne({ role: 'admin', email: 'admin@telemed.com' });
      if (!existingAdmin) {
        const admin = new User({
          name: 'Administrator',
          email: 'admin@telemed.com',
          password: 'Admin@123', // Will be hashed by User pre-save hook
          role: 'admin',
          isApproved: true,
          approvalStatus: 'approved'
        });
        await admin.save();
        console.log('✅ Default Admin user auto-created (admin@telemed.com / Admin@123)');
      } else {
        console.log('ℹ️ Admin user already exists');
      }

      // Seed Doctors
      const doctor1 = await User.findOne({ email: 'doctor1@telemed.com' });
      if (!doctor1) {
        await new User({
          name: 'Dr. Sarah Connor',
          email: 'doctor1@telemed.com',
          password: 'Doctor@123',
          role: 'doctor',
          isApproved: true,
          approvalStatus: 'approved',
          specialization: 'Cardiology',
          licenseNumber: 'LIC88910',
          yearsOfExperience: 12,
          hospital: 'Metro Heart Institute',
          qualifications: 'MBBS, MD (Cardiology)',
          consultationFee: 800
        }).save();
        console.log('✅ Doctor 1 auto-created (doctor1@telemed.com / Doctor@123)');
      }

      const doctor2 = await User.findOne({ email: 'doctor2@telemed.com' });
      if (!doctor2) {
        await new User({
          name: 'Dr. John Watson',
          email: 'doctor2@telemed.com',
          password: 'Doctor@123',
          role: 'doctor',
          isApproved: true,
          approvalStatus: 'approved',
          specialization: 'Pediatrics',
          licenseNumber: 'LIC10229',
          yearsOfExperience: 8,
          hospital: 'City Pediatrics Care',
          qualifications: 'MBBS, DCH (Pediatrics)',
          consultationFee: 500
        }).save();
        console.log('✅ Doctor 2 auto-created (doctor2@telemed.com / Doctor@123)');
      }

      const doctor3 = await User.findOne({ email: 'doctor3@telemed.com' });
      if (!doctor3) {
        await new User({
          name: 'Dr. Elizabeth Blackwell',
          email: 'doctor3@telemed.com',
          password: 'Doctor@123',
          role: 'doctor',
          isApproved: true,
          approvalStatus: 'approved',
          specialization: 'General Medicine',
          licenseNumber: 'LIC73920',
          yearsOfExperience: 15,
          hospital: 'General Wellness Hospital',
          qualifications: 'MBBS, MD (General Medicine)',
          consultationFee: 400
        }).save();
        console.log('✅ Doctor 3 auto-created (doctor3@telemed.com / Doctor@123)');
      }

      // Seed Patients
      const patient1 = await User.findOne({ email: 'patient1@telemed.com' });
      if (!patient1) {
        await new User({
          name: 'Alice Smith',
          email: 'patient1@telemed.com',
          password: 'Patient@123',
          role: 'patient',
          phone: '+15550199',
          gender: 'female',
          dateOfBirth: new Date('1995-04-12')
        }).save();
        console.log('✅ Patient 1 auto-created (patient1@telemed.com / Patient@123)');
      }

      // Seed Pharmacy Vendors
      const vendor1 = await User.findOne({ email: 'vendor1@telemed.com' });
      if (!vendor1) {
        await new User({
          name: 'City Meds Pharmacist',
          email: 'vendor1@telemed.com',
          password: 'Vendor@123',
          role: 'vendor',
          isApproved: true,
          approvalStatus: 'approved',
          pharmacyName: 'City Meds Pharmacy',
          pharmacyAddress: '102 Main Street, City Center',
          pharmacyLicense: 'PHARM-88910'
        }).save();
        console.log('✅ Vendor 1 (City Meds Pharmacy) auto-created (vendor1@telemed.com / Vendor@123)');
      }

      const vendor2 = await User.findOne({ email: 'vendor2@telemed.com' });
      if (!vendor2) {
        await new User({
          name: 'Wellness Pharmacist',
          email: 'vendor2@telemed.com',
          password: 'Vendor@123',
          role: 'vendor',
          isApproved: true,
          approvalStatus: 'approved',
          pharmacyName: 'Wellness Pharma',
          pharmacyAddress: '404 Green Road, East District',
          pharmacyLicense: 'PHARM-10229'
        }).save();
        console.log('✅ Vendor 2 (Wellness Pharma) auto-created (vendor2@telemed.com / Vendor@123)');
      }

      // Seed AI Doctor
      const aiDoctor = await User.findOne({ email: 'ai.assistant@telemed.com' });
      if (!aiDoctor) {
        await new User({
          name: 'AI Health Assistant',
          email: 'ai.assistant@telemed.com',
          password: 'Assistant@123',
          role: 'doctor',
          isApproved: true,
          approvalStatus: 'approved',
          specialization: 'Artificial Intelligence',
          licenseNumber: 'LIC-AI-888',
          yearsOfExperience: 5,
          hospital: 'TeleMed Virtual Clinic',
          qualifications: 'LLM, MD (Virtual Triage)',
          consultationFee: 0
        }).save();
        console.log('✅ AI Doctor auto-created (ai.assistant@telemed.com)');
      }
    } catch (seedError) {
      console.error('⚠️ Failed to seed mock database:', seedError.message);
    }

    const PORT = process.env.PORT || 5000;
    httpServer.listen(PORT, () => {
      console.log(`🚀 Server + Socket.IO running on port ${PORT}`);
    });
  } catch (error) {
    console.error('❌ Critical MongoDB / Server startup error:', error.message);
    process.exit(1);
  }
};

connectDB();

