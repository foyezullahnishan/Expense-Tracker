/*
 * Financial Tracking Application Server
 * Main application server configuration and initialization for the expense management system.
 * Implements Express.js with MongoDB integration, security middleware, and API route handling.
 */

// Core application dependencies
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

// Import API route handlers
const authenticationRoutes = require("./routes/api/AuthenticationRoutes");
const classificationRoutes = require("./routes/api/ClassificationRoutes"); 
const financialRecordRoutes = require("./routes/api/FinancialRecordRoutes");

// Import middleware components
const { processApplicationError, handleNotFoundError } = require("./middlewares/utils/ApplicationErrorProcessor");

// Initialize Express application instance
const applicationServer = express();

/*
 * Database Connection Configuration
 * Establishes connection to MongoDB database with enhanced error handling
 */
const DATABASE_URL = "mongodb://localhost:27017/expense-tracker";
const DATABASE_OPTIONS = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000
};

mongoose
  .connect(DATABASE_URL, DATABASE_OPTIONS)
  .then(() => {
    console.log("✅ Database Connection Established Successfully");
    console.log(`📊 Connected to: ${DATABASE_URL}`);
  })
  .catch((connectionError) => {
    console.error("❌ Database Connection Failed:", connectionError.message);
    process.exit(1);
  });

// Database connection event handlers
mongoose.connection.on('error', (error) => {
  console.error('Database connection error:', error);
});

mongoose.connection.on('disconnected', () => {
  console.log('Database disconnected');
});

/*
 * Cross-Origin Resource Sharing (CORS) Configuration
 * Enables secure communication between frontend and backend applications
 */
const corsConfiguration = {
  origin: [
    'http://localhost:3000',      // React development
    'http://127.0.0.1:3000',      // Local development
    'http://192.168.0.109:3000',  // Network access
    'http://localhost:8080',      // Alternative frontend port
    'http://127.0.0.1:8080',      // Alternative localhost
    'http://192.168.0.109:8080',  // Network access alt
    'http://localhost:5500',      // Live Server
    'http://127.0.0.1:5500',      // Live Server localhost
    'http://192.168.0.109:5500'   // Live Server network
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'Accept',
    'Origin'
  ],
  exposedHeaders: ['X-Total-Count'],
  maxAge: 86400 // 24 hours
};

// Apply CORS middleware
applicationServer.use(cors(corsConfiguration));

/*
 * Global Middleware Configuration
 * Essential middleware for request processing and security
 */

// Request body parsing middleware
applicationServer.use(express.json({ 
  limit: '10mb',
  strict: true
}));

applicationServer.use(express.urlencoded({ 
  extended: true, 
  limit: '10mb' 
}));

// Request logging middleware (development)
if (process.env.NODE_ENV === 'development') {
  applicationServer.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
    next();
  });
}

// Security headers middleware
applicationServer.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

/*
 * API Route Configuration
 * Mounts all application routes with proper organization
 */

// Health check endpoint
applicationServer.get('/health', (req, res) => {
  res.json({
    status: 'operational',
    timestamp: new Date().toISOString(),
    service: 'Financial Tracking API',
    version: '2.0.0'
  });
});

// API version information
applicationServer.get('/api', (req, res) => {
  res.json({
    message: 'Financial Tracking API',
    version: '1.0.0',
    endpoints: {
      authentication: '/api/v1/users/*',
      classifications: '/api/categories/*', 
      transactions: '/api/transactions/*'
    },
    documentation: 'See individual route files for detailed endpoint documentation'
  });
});

// Mount API routes
applicationServer.use("/", authenticationRoutes);        // Authentication endpoints
applicationServer.use("/", classificationRoutes);       // Category management endpoints  
applicationServer.use("/", financialRecordRoutes);      // Transaction management endpoints

/*
 * Error Handling Middleware Configuration
 * Centralized error processing for the entire application
 */

// Handle 404 errors for undefined routes
applicationServer.use(handleNotFoundError);

// Global error processing middleware (must be last)
applicationServer.use(processApplicationError);

/*
 * Server Initialization and Startup
 * Configures and starts the HTTP server with environment-specific settings
 */

// Server configuration
const SERVER_PORT = process.env.PORT || 8000;
const SERVER_HOST = process.env.HOST || '0.0.0.0';

const os = require("os");

function getLocalIPv4s() {
  const ifaces = os.networkInterfaces();
  const addrs = [];
  for (const name of Object.keys(ifaces)) {
    for (const iface of ifaces[name] || []) {
      if (iface.family === "IPv4" && !iface.internal) addrs.push(iface.address);
    }
  }
  return addrs;
}


// Graceful server startup
const server = applicationServer.listen(SERVER_PORT, SERVER_HOST, () => {
  const local = `http://localhost:${SERVER_PORT}`;
  const ips = getLocalIPv4s().map(ip => `http://${ip}:${SERVER_PORT}`);
  console.log("✅ Server is ready:");
  console.log(`   • Local:   ${local}`);
  if (ips.length) {
    console.log("   • Network:");
    ips.forEach(url => console.log(`     - ${url}`));
  }
  console.log(`   • Bound on: http://${SERVER_HOST}:${SERVER_PORT}`);
});


// Quick shutdown handling
process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down...');
  process.exit(0);
});

// Export server instance for testing
module.exports = applicationServer;
